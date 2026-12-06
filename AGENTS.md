# AGENTS.md

Guidance for AI coding agents working in this repository.

## Project overview

Santiago Taxes CRM is an internal CRM for a tax preparation business. Staff use it to manage
clients (individuals), their businesses, contacts, relationships, stored portal logins, notes,
tasks, touchpoints/activities, services, appointments and payments. Appointments, payments,
customers and the service catalog are backed by **Square**.

The app was migrated from Turso, drizzle and better-auth to Supabase. Leftover references to
the old stack (or to a database-backed permissions table) are stale. Trust the code.

## Tech stack

- **Next.js 16** (App Router) + **React 19**, TypeScript (strict), path alias `@/*` → `src/*`
- **Supabase**: Postgres + Auth (`@supabase/ssr` cookie sessions, `@supabase/supabase-js`)
- **TanStack Query v5** for client-side data fetching
- **Tailwind CSS v4** + **shadcn/ui** (Radix primitives) in `src/components/ui`, `lucide-react` icons
- **Square SDK** (`square`) for appointments, payments, customers, catalog, webhooks
- `zod`, `date-fns`, `recharts`
- Package manager: **pnpm**. Deployed on **Vercel**.

## Commands

```bash
pnpm install
pnpm dev      # next dev on http://localhost:3000
pnpm build    # next build (also runs type checking)
pnpm lint     # eslint
```

There is no test suite. Verify changes with `pnpm lint` and `pnpm build`.

## Directory layout

```
src/
  app/
    (app)/          Authenticated pages: dashboard, clients, businesses, appointments,
                    payments, tasks, services, staff, reports, settings
    (auth)/login    Login page
    api/            Route handlers (REST-style), one folder per resource
      clients.ts    Shared Square client instance (`square`)
      webhooks/square  Square webhook receiver
  components/       Feature components (dialogs, lists, sidebar, etc.)
    ui/             shadcn/ui primitives — prefer reusing these
  hooks/            TanStack Query hooks per resource (use-tasks.ts, use-accounts.ts, ...)
  lib/
    auth-utils.ts   getSession / requireAuth / requirePermission / hasPermission + role matrix
    with-auth.ts    withAuth / withPermissions wrappers for route handlers (JSON 401/403)
    supabase/       client.ts (browser), server.ts (SSR), admin.ts (service role), middleware.ts
    types/          Frontend-facing domain types (account, business, task, appointment, ...)
    encrypt.ts      AES-256-CBC encrypt/decrypt for stored client login passwords
  db/db.types.ts    Generated Supabase `Database` types
  providers/        React Query + app providers
  proxy.ts          Next 16 middleware: refreshes Supabase session, redirects to /login
supabase/           Supabase CLI link metadata
```

## Architecture and conventions

### Request flow

Page (client component) → hook in `src/hooks/use-*.ts` (TanStack Query, `fetch('/api/...')`)
→ route handler in `src/app/api/**/route.ts` → `supabaseAdmin` and/or Square SDK.

When adding a feature, follow the same pattern: a route handler, a typed hook with a query-key
factory (see `taskKeys` in `use-tasks.ts`), types in `src/lib/types/`, and invalidate the
relevant query keys in mutations.

### Auth and permissions

- Auth is **Supabase Auth**. `src/proxy.ts` refreshes the session on every request and redirects
  unauthenticated page requests to `/login` (API routes are not redirected; they must check auth
  themselves).
- A user's role (`owner` | `admin` | `staff`) lives in Supabase `app_metadata.role`, set with the
  service role when staff are created. Unknown or missing roles fall back to `staff`.
- Permissions are the **in-code** `DEFAULT_PERMISSIONS` matrix in `src/lib/auth-utils.ts`
  (resources: client, appointment, payment, report, staff, task, business, note, service).
  There is no permissions table, and `POST /api/permissions` returns 501.
- Every API route must enforce authorization server-side:
  - `await requirePermission({ task: ['read'] })` returns `{ session, role }`, or redirects
    to `/login` or `/403`.
  - Or wrap with `withAuth` / `withPermissions` from `src/lib/with-auth.ts` to return JSON 401/403.
- Some routes also scope by role (for example, non-owners only see tasks assigned to their
  `Staff` record, matched by email).
- `GET /api/permissions?role=<role>` returns a role's matrix entry. `POST /api/permissions`
  returns 501, and `PUT /api/permissions/initialize` is a no-op.
- The permission table in `README.md` mirrors `DEFAULT_PERMISSIONS`. Update both together.

Known permission issues:

- `redirect()` works by throwing, and most API routes call `requirePermission` inside a
  `try/catch` that returns 500. As a result, unauthorized API calls get a 500 instead of a 403.
  Access is still denied. Prefer `withPermissions` for new API routes.
- There is no `/403` page yet, so the `/403` redirect lands on a 404.
- `withPermissions` has its own narrower `PermissionCheck` type (only client, appointment,
  payment, report and staff). Widen it to the type exported from `auth-utils.ts` before using
  it for other resources.
- `/settings` still shows permission toggles and a Save button, but saving hits the 501 endpoint.

### Data access

- Route handlers use `supabaseAdmin` (`src/lib/supabase/admin.ts`), which uses the
  **service-role key and bypasses RLS**. It is `server-only`. Never import it into client
  components. Authorization lives entirely in app code.
- Many table primary keys are not identity columns. Inserts must pass an explicit
  `id: await nextId('Table')`. This is racy under concurrency and is a known issue to fix in the
  schema.
- **API contracts use legacy field names.** The Supabase schema was redesigned, but routes map
  rows back to the old shapes so the frontend and `src/lib/types` stay unchanged. Examples:
  - `Clients` ↔ "account" (`accountId`, `accountName`)
  - `Businesses.name` ↔ `registeredName`, `typeId` ↔ `entityId`, `establishedAt` ↔ `establishedDate`
  - `ClientBusiness` junction links clients to businesses
  - `Tasks.staffId` ↔ `assignedTo` (string)
  - `Logins.password` ↔ `encryptedPassword`
  - `Appointments.clientId` / `clientSquareId` ↔ `accountId` / `accountSquareId`
  - The activity types table is spelled `ActitityTypes` (sic). Keep the spelling.

  Keep mapping functions (such as `mapTask`) in sync when you change either side.
- Several columns are `NOT NULL` where older code expected nullable values (for example,
  `Clients` address fields and some `Appointments` fields). Routes default them to `''` or `0`.
- After schema changes, regenerate `src/db/db.types.ts` with the Supabase CLI
  (`supabase gen types typescript --linked > src/db/db.types.ts`).

### Square

- Shared client: `import { square } from '@/app/api/clients'`. The environment is chosen by
  `SQUARE_ENVIRONMENT` (`production` or sandbox).
- Appointments are synced from Square (`/api/appointments/sync`, `/api/appointments/[id]/sync`)
  and via the webhook at `/api/webhooks/square`, which logs activities.

### Sensitive data

- Client portal logins are encrypted with `src/lib/encrypt.ts` and only decrypted through the
  `/api/accounts/[id]/logins/[loginId]/reveal` endpoint. Never return plaintext passwords from
  list endpoints, and never log them.
- Clients include SSNs and other PII. Do not log row payloads or add them to error messages.

### UI

- Pages under `(app)` are mostly `'use client'` components that use hooks.
- Use shadcn/ui components from `src/components/ui` and Tailwind classes. Use `cn()` from
  `src/lib/utils.ts` to merge class names.
- Use the date helpers in `src/lib/dates.ts` (such as `fmtDate`) for display formatting.

## Environment variables

Copy `.env.example` to `.env` and set these:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and SSR Supabase client |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Server-only admin client |
| `SQUARE_ACCESS_TOKEN`, `SQUARE_ENVIRONMENT`, `SQUARE_LOCATION_ID` | Square API |
| `SQUARE_WEBHOOK_SIGNATURE_KEY` | Square webhook verification |
| `CREDENTIAL_ENCRYPTION_KEY` | 64 hex characters (32 bytes) for login encryption |

Never commit `.env` or print secret values.

## Workflow notes

- Default branch: `main`. GitHub Actions run Claude Code Review on PRs (`.github/workflows`).
- Keep changes minimal and consistent with the surrounding code style (2-space indent, single
  quotes, named exports for hooks and utilities).
