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
                    payments, work (redirected from /tasks), services, staff, reports, settings
    (auth)/login    Login page
    api/            Route handlers (REST-style), one folder per resource
      clients.ts    Shared Square client instance (`square`)
      webhooks/square  Square webhook receiver
  components/       Feature components (dialogs, lists, sidebar, etc.)
    client-profile/ Client profile: ClientSummaryHeader (identity + contact details), tabs
                    Overview (services, businesses, relationships) / History / Work / Logins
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
- **Two-step login (TOTP) is required.** `getSession()` returns null unless the session is
  AAL2, so API routes answer 401. The proxy sends AAL1 sessions to `/login?step=code` (has an
  authenticator) or `/setup-2fa` (doesn't). People manage their authenticator at
  `/settings/security`. Owners can reset someone's 2FA from the Staff page
  (`POST /api/staff/[id]/reset-2fa`). Emergency switch: `MFA_REQUIRED=false`.
- A user's role (`owner` | `staff`) lives in Supabase `app_metadata.role`, set with the
  service role when staff are created. Unknown or missing roles fall back to `staff`. The old
  `admin` role was merged into `staff`; `parseRole` still reads `admin` as `staff`.
- Permissions are the **in-code** `DEFAULT_PERMISSIONS` matrix in `src/lib/auth-utils.ts`
  (resources: client, appointment, payment, report, staff, task, business, note, service,
  case, login).
  There is no permissions table, and `POST /api/permissions` returns 501. `/settings` shows
  the matrix read-only. Service stages and task templates are edited from the Services page
  (the Stages action on each service).
- Every API route must enforce authorization server-side. In route handlers, prefer:
  - `const auth = await apiRequirePermission({ task: ['read'] }); if (!auth.ok) return auth.response;`
    It returns `{ ok: true, session, role }` or a JSON 401/403 response.
  - Or wrap with `withAuth` / `withPermissions` from `src/lib/with-auth.ts` to return JSON 401/403.
  - `requirePermission()` redirects to `/login` or `/403`. Use it in pages and server
    components, not API routes.
- `getCurrentStaff(session)` in `auth-utils.ts` returns the signed-in user's `Staff` row
  (matched by `userId`, then case-insensitive email). Pass the session you already have:
  React `cache()` does not memoize in route handlers. Use it for "mine" filters, such as
  `GET /api/tasks?scope=mine`.
- Roles are read only from `app_metadata.role`. Never fall back to `user_metadata`, which
  users can edit.
- `GET /api/permissions?role=<role>` returns a role's matrix entry. `POST /api/permissions`
  returns 501, and `PUT /api/permissions/initialize` is a no-op.
- The permission table in `README.md` mirrors `DEFAULT_PERMISSIONS`. Update both together.

Known permission issues:

- `redirect()` works by throwing. Most API routes still call `requirePermission` inside a
  `try/catch` that returns 500, so unauthorized calls to them get a 500 instead of a 403.
  Access is still denied. Migrate them to `apiRequirePermission` as you touch them.

### Data access

- Route handlers use `supabaseAdmin` (`src/lib/supabase/admin.ts`), which uses the
  **service-role key and bypasses RLS**. It is `server-only`. Never import it into client
  components. Authorization lives entirely in app code.
- All table primary keys are identity columns. Do not pass `id` on insert. New tables must
  use identity primary keys too.
- **History.** `Activities` is the single history table for clients and businesses
  (`category`: work, contact, note, appointment, payment, system). Write to it through
  `insertHistory()` (when the entry is the record, such as a note) or `logHistory()` (side
  effects; never throws) in `src/lib/history.ts`. Never put passwords, usernames or SSNs in
  `title` or `body`. Notes are history rows with `category = 'note'`. The legacy `Notes`
  table is read-only and kept until the copy is signed off; do not write to it.
  `GET /api/history` serves the History tab with keyset pagination on `(occurredAt, id)`;
  `category` takes a comma list, and `includeBusinesses=true` adds a client's businesses.
- **Work items.** Tasks and cases are one thing: a row in `Tasks`, shown as "Work". An item
  with a `stageId` is a *staged service item*: it sits in one of its service's ordered
  `ServiceStages` (`stageId`, `stageChangedAt`), and its `status` comes from the stage (a final
  `isTerminal` stage sets `done` and `completedAt`). Test for staged items with `stageId`, not
  `serviceId`. Start one with `POST /api/tasks` + `serviceId` (`start_service_item`); move it
  with `PUT /api/tasks/[id]` + `stageId` (`move_task_stage`, which also links a general item to
  a service). Entering a stage creates that stage's `ServiceTaskTemplates` as **sub-items**
  (`parentTaskId`). An item can also only *link* a service (`serviceId` set, `stageId` null):
  `POST` with `useStages: false` (automatic when the service has no stages), or
  `PUT` + `serviceId` (`null` unlinks). Linked and plain items use To do / In progress /
  Waiting (`waitingOn`) / Done. Every status or stage change is logged to `Activities` with
  `fromStatus`/`toStatus` (the status log; an optional `comment` on a stage move is the
  entry's `body`). Edits log `Field: old → new` lines in `body`, and a burst of edits by one
  person folds into one entry. Embed the stage as `ServiceStages!Tasks_stageId_fkey(...)`.
  The `Cases` table is **read-only legacy**, copied into Tasks by `work_items_cutover`; don't
  write to it. `case` in the permission matrix now means service work.
- **Tasks.** `title` (required, max 200) and `details` replace the free-text `content`. The
  API keeps `content` in sync (`contentFrom` in `src/lib/server/tasks.ts`), and the
  `tasks_fill_title` trigger fills `title` from `content` for any writer that only sends
  `content`. Visibility: everyone sees all tasks. `GET /api/tasks?scope=mine|assigned|created`
  narrows to tasks assigned to you (`staffId`) or created by you (`createdByStaffId`). The Work
  page offers Assigned to me (default) / Created by me / All (optionally one team member);
  Home's Work card uses `mine`. Completing a recurring task (`recurrenceFreq`/`recurrenceInterval`)
  creates the next one. Tasks has two FKs to Staff, so embed the assignee as
  `Staff!tasks_staffid_fkey(...)`.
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
- Postgres functions called with `supabaseAdmin.rpc()` (for example `search_crm`, used by
  `/api/search`) must `revoke all ... from public, anon, authenticated` and grant execute to
  `service_role` only. Otherwise they are callable through the public REST API, bypassing the
  app's permission checks.
- Schema changes go in `supabase/migrations/<version>_<name>.sql`. The file's version must
  match the version recorded in the database's migration history.
- After schema changes, regenerate `src/db/db.types.ts` with the Supabase CLI
  (`supabase gen types typescript --project-id cnsyalhmrnfoqepdzmho > src/db/db.types.ts`, or
  `--linked` once the repo is linked), then format it with Prettier (single quotes).

### Square

- Shared client: `import { square } from '@/app/api/clients'`. The environment is chosen by
  `SQUARE_ENVIRONMENT` (`production` or sandbox).
- Payments and sales read Square live through `src/lib/server/sales.ts` (`listPayments` pages
  through a whole date range, `loadOrderLines`, `resolveCustomers` matches `Clients.squareId`
  first). Results are cached in memory for a few minutes per server instance (`ttl-cache.ts`).
  Ranges are capped at 366 days. CSV exports need `report:export`.
- Appointments are synced from Square (`/api/appointments/sync`, `/api/appointments/[id]/sync`)
  and via the webhook at `/api/webhooks/square`, which logs activities.
- **Square customers.** A client links to at most one Square customer (`Clients.squareId`,
  unique index). Link, unlink and create only through `src/lib/server/square-customers.ts`
  (`linkClientToSquare`, `unlinkClientFromSquare`, `ensureSquareCustomer`): linking also
  attaches that customer's unlinked `Appointments` and logs history. `ensureSquareCustomer`
  reuses a single Square customer with the same phone or email before creating one.
- **Match job.** Owners link Square customers to clients by phone/email from Settings
  (`/api/square-customers/match`, `src/lib/server/square-match.ts`). Unique matches link in
  one call to the `apply_square_matches` function; others wait in `SquareCustomerMatches`
  for review. Rows a person linked, dismissed or undid are never changed by later runs.
- Businesses link to Square too (`Businesses.squareId`, unique; `linkBusinessToSquare`). A
  Square customer belongs to a client **or** a business, never both. Payments link business
  customers to the business; the match job also links unique exact business-name matches.
- The webhook adds new phones/emails from `customer.updated` to the linked client's contacts
  and unlinks the client or business on `customer.deleted` (also sent for merges).

### Sensitive data

- Client portal logins are encrypted with `src/lib/encrypt.ts` and only decrypted through the
  `/api/accounts/[id]/logins/[loginId]/reveal` endpoint. Revealing needs `login: reveal`
  (owner and staff), a fresh password check, and is logged to the client's history.
  `scripts/audit-login-encryption.mjs` checks every stored password is encrypted. Never return plaintext passwords from
  list endpoints, and never log them.
- Clients include SSNs and other PII. Do not log row payloads or add them to error messages.

### UI

- Pages under `(app)` are mostly `'use client'` components that use hooks.
- Read the signed-in user on the client with `useSessionUser()` (one shared store). Never
  call `supabase.auth.*` inside `onAuthStateChange`: it can deadlock the auth client.
- `src/providers`: `VersionGuard` notices a new deployment (`/api/version`) and makes links
  do full page loads; `PointerEventsGuard` clears a stuck `pointer-events: none` on body.
- Use shadcn/ui components from `src/components/ui` and Tailwind classes. Use `cn()` from
  `src/lib/utils.ts` to merge class names.
- **Brand and status styling.** Brand colors are CSS variables in `src/app/globals.css`
  (`--brand`, `--brand-hover`, `--brand-soft`). Default `Button` and `Badge` use them, and
  `variant='soft'` is the tinted version. Show any task, case, appointment, payment or visit
  status with `<StatusBadge kind=… />`, which gives one label, color and icon per state. Show
  services with `<ServiceBadge name=… />`, or get a service's color with `useServiceColor()`.
  Colors are stored in `Services.color` and edited from the Services page (Stages). Chart
  colors must pass the dataviz palette validator.
- Use the date helpers in `src/lib/dates.ts` (such as `fmtDate`) for display formatting.
  `Clients.dateOfBirth` is text `YYYY-MM-DD`: read it with `parseBirthDate`/`fmtBirthDate`
  and write picker dates with `toDateOnly`, never `new Date(dob)` or `toISOString()`.

## Environment variables

Copy `.env.example` to `.env` and set these:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and SSR Supabase client |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Server-only admin client |
| `SQUARE_ACCESS_TOKEN`, `SQUARE_ENVIRONMENT`, `SQUARE_LOCATION_ID` | Square API |
| `SQUARE_WEBHOOK_SIGNATURE_KEY` | Square webhook verification |
| `SQUARE_WEBHOOK_URL` | Exact webhook URL registered in Square (signatures are computed over it) |
| `CREDENTIAL_ENCRYPTION_KEY` | 64 hex characters (32 bytes) for login encryption |

Never commit `.env` or print secret values.

## Workflow notes

- Default branch: `main`. GitHub Actions run Claude Code Review on PRs (`.github/workflows`).
- Keep changes minimal and consistent with the surrounding code style (2-space indent, single
  quotes, named exports for hooks and utilities).

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues for `jogarobi/crm-santiago-taxes` via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one root `GLOSSARY.md` plus `docs/adr/`. See `docs/agents/domain.md`.
