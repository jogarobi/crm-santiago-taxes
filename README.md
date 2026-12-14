# Santiago Taxes CRM

An internal CRM for a tax preparation business, built with Next.js and Supabase, with Square
integration for appointments and payments.

## Features

- **Clients**: client profiles, contacts, relationships, notes, touchpoints and encrypted portal logins
- **Businesses**: business entities linked to one or more clients
- **Appointments**: scheduling and availability search, synced with Square Appointments
- **Payments**: payment history from Square
- **Services**: service catalog (Square) and services provided to clients
- **Tasks**: task board with assignment to staff members
- **Staff**: team management and user accounts
- **Reports**: dashboard stats and charts
- **Role-based access**: `owner` and `staff` roles

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router), React 19, TypeScript
- [Supabase](https://supabase.com): Postgres database and Auth
- [TanStack Query](https://tanstack.com/query) for data fetching
- Tailwind CSS v4 and [shadcn/ui](https://ui.shadcn.com)
- [Square SDK](https://developer.squareup.com) for appointments, payments, customers and catalog
- Deployed on [Vercel](https://vercel.com)

## Getting started

### Prerequisites

- Node.js 20+
- [pnpm](https://pnpm.io)
- A Supabase project
- A Square developer account (sandbox or production)

### Environment variables

Copy `.env.example` to `.env` and fill in the values:

```bash
cp .env.example .env
```

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and SSR Supabase client |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Server-only admin client (bypasses RLS) |
| `SQUARE_ACCESS_TOKEN`, `SQUARE_ENVIRONMENT`, `SQUARE_LOCATION_ID` | Square API |
| `SQUARE_WEBHOOK_SIGNATURE_KEY` | Square webhook signature verification |
| `SQUARE_WEBHOOK_URL` | Exact webhook URL registered in Square |
| `CREDENTIAL_ENCRYPTION_KEY` | 64 hex characters (generate with `openssl rand -hex 32`) |

### Run locally

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). Unauthenticated users are redirected to `/login`.

### Other scripts

```bash
pnpm build   # production build (includes type checking)
pnpm start   # serve the production build
pnpm lint    # eslint
```

## Users and roles

Users sign in with Supabase Auth. Each user's role (`owner` or `staff`) is stored in
their Supabase `app_metadata.role` and is set when a staff member is created from the Staff page.
Users without a role, and the retired `admin` role, are treated as `staff`. Everyone sees all
tasks, history and the whole team's calendar; filters narrow the view to your own.

Permissions for each role are defined in code in `src/lib/auth-utils.ts` (`DEFAULT_PERMISSIONS`).
There is no permissions table, and permissions cannot be edited at runtime. To change what a role
can do, edit that matrix and deploy. (`case` covers service work items, which used to be cases.)

| Resource | owner | staff |
| --- | --- | --- |
| client | create, read, update, delete | create, read, update, delete |
| appointment | create, read, update, delete, cancel | create, read, update, delete, cancel |
| payment | create, read, refund | create, read |
| report | read, export | read, export |
| staff | create, read, update, delete | read |
| task | create, read, update, delete | create, read, update, delete |
| business | create, read, update, delete | create, read, update, delete |
| note | create, read, update, delete | create, read, update, delete |
| service | create, read, update, delete | create, read, update, delete |
| case | create, read, update, delete | create, read, update, delete |
| login | create, read, update, delete, reveal | create, read, update, delete, reveal |
| chat | create, read | create, read |

## Database

The schema lives in Supabase. TypeScript types are generated into `src/db/db.types.ts`. After a
schema change, regenerate them with the Supabase CLI:

```bash
supabase gen types typescript --linked > src/db/db.types.ts
```

## Square webhooks

Point a Square webhook subscription at `/api/webhooks/square` and set
`SQUARE_WEBHOOK_SIGNATURE_KEY` to the subscription's signature key. Set
`SQUARE_WEBHOOK_URL` to the exact notification URL entered in Square: the
signature is computed over that URL plus the body, and requests that fail
verification get a 401.

## Linking Square customers

Owners link Square customers to CRM clients from **Settings → Square customers**. "Check
matches" previews a run; "Link" links every Square customer whose phone or email matches
exactly one client (and no other customer claims that client). The rest wait under "Needs
review", where the owner picks the right client or dismisses the row. Any link can be undone,
and undone or dismissed rows are never relinked.

Payments from a business can be linked to it from the same menu ("Link to existing business"
or "Create new business"); the match job also links businesses whose name matches exactly.

New clients are created in Square too (a checkbox in the create dialog, on by default), and
the booking dialog creates the Square customer when a client isn't in Square yet. Unlinked
payments have a "Link client" menu.

## Contributing

See [AGENTS.md](./AGENTS.md) for architecture notes and coding conventions.
