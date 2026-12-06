# Santiago Taxes CRM roadmap audit

Reviewed `main` from `a33b5f4` through `4a9efc2`. Phases 0–7 are substantially implemented, with gaps in authorization, workflow reliability, historical data migration, and reporting. The kickoff branch and [roadmap issue](https://github.com/jogarobi/crm-santiago-taxes/issues/3) exist. [Phase 8 (GoTo)](https://github.com/jogarobi/crm-santiago-taxes/issues/12) remains on hold.

## Bugs and code quality

| Priority | Finding |
| --- | --- |
| P1 | **History bypasses task visibility.** The task API limits non-owners to tasks they created or were assigned. History returns task titles and waiting-on text without applying that rule in task, client, business, and case timelines. [History route](../src/app/api/history/route.ts#L41) · [Task route](../src/app/api/tasks/%5Bid%5D/route.ts#L70) |
| P1 | **Legacy APIs lack login and MFA enforcement.** The Square customer, catalog, and team endpoints lack server-side authorization, while the proxy leaves authorization to API routes. The customer endpoint can return data to an unauthenticated request. This predates the roadmap and remains relevant to Phase 7. [Customer route](../src/app/api/customers/%5Bid%5D/route.ts#L10) · [Team route](../src/app/api/team/route.ts#L4) · [Middleware](../src/lib/supabase/middleware.ts#L55) |
| P2 | **Recurring tasks can be lost or duplicated.** Completion saves before the successor is inserted. A failed insert leaves the series stalled because a retry sees a completed task. Concurrent completions or reopening and completing again can duplicate the successor. [Task update](../src/app/api/tasks/%5Bid%5D/route.ts#L190) |
| P2 | **Case changes can save without their template tasks.** Opening a case or moving it to a new stage saves the case first. A retry can duplicate an opening or skip task creation on a stage move. Editing a stage’s terminal flag can leave existing cases with an inconsistent open or closed status. [Case creation](../src/app/api/cases/route.ts#L175) · [Case update](../src/app/api/cases/%5Bid%5D/route.ts#L143) · [Stage update](../src/app/api/services/%5Bid%5D/stages/%5BstageId%5D/route.ts#L33) |
| P2 | **Split payments inflate item sales.** The report adds order line items once per completed payment. Two payments against the same order can double the reported item revenue and quantity. [Sales report](../src/app/api/reports/sales/route.ts#L120) · [Square Orders documentation](https://developer.squareup.com/docs/orders-api/pay-for-orders) |
| P2 | **History can stay stale after successful writes.** Note, contact, case, and task mutations omit History query invalidation. The active timeline can miss a successful change until it refetches. [Notes hook](../src/hooks/use-notes.ts#L155) · [Touchpoints hook](../src/hooks/use-touchpoints.ts#L82) · [History hook](../src/hooks/use-history.ts#L38) |
| P2 | **Dashboard and task lists can misrepresent results.** Home can count declined or no-show appointments as served. The stalled-case query limits candidates before checking recent history. Recently Done sorts a page fetched by due date, which can omit the latest completions. [Day route](../src/app/api/dashboard/day/route.ts#L187) · [Cases route](../src/app/api/cases/route.ts#L58) · [Task list](../src/components/TasksList.tsx#L150) |
| P2 | **The encryption audit can miss rows and overwrite a concurrent edit.** The script reads one unpaginated result set. Its fix mode writes by row ID alone. The Phase 7 commit reports 90 of 90 production rows were readable at the time. [Audit script](../scripts/audit-login-encryption.mjs#L47) |

## Roadmap compliance

| Phase | Implementation and gaps |
| --- | --- |
| 0 · Foundations | Migrations, identity keys, permission helpers, `/403`, and staff lookup exist. Staff lookup is not memoized in route handlers. Several legacy routes still catch authorization redirects and return 500. [Staff lookup](../src/lib/auth-utils.ts#L238) · [Appointment sync](../src/app/api/appointments/%5Bid%5D/sync/route.ts#L9) |
| 1 · Quick lookup and History | Global search, the split profile, summary actions, open-case cards, and unified History exist. The summary scrolls away and search surfaces cases through client or business matches. Notes migration preserves dates and maps authors, with the legacy table retained pending sign-off. Bulk and single appointment sync, booking updates, and payments lack history entries. [Profile header](../src/components/client-profile/ClientSummaryHeader.tsx#L179) · [Search route](../src/app/api/search/route.ts#L115) · [History migration](../supabase/migrations/20261206181116_unified_history.sql#L56) · [Square webhook](../src/app/api/webhooks/square/route.ts#L267) |
| 2 · Cases | CRUD, stage ordering, templates, profile UI, and bookkeeping exist. The migration leaves `ProvidedServices` untouched, so legacy work does not appear as cases. [Cases migration](../supabase/migrations/20261206190019_cases.sql#L1) |
| 3 · Tasks and notes | Structured tasks, assigned-or-created visibility in the task API, recurrence, grouped lists, and a detail sheet exist. Notes moved to History. Task edits to due date, client or business, and recurrence omit history events. [Task update](../src/app/api/tasks/%5Bid%5D/route.ts#L161) |
| 4 · Home | Date navigation, agenda, owner staff picker, stalled-case settings, and quick actions exist. Day stats count closures in place of stage advances. The new-client metric derives from visits, so it can omit a client created that day without a visit. [Day route](../src/app/api/dashboard/day/route.ts#L212) |
| 5 · Sales | Square Payments and Orders, caching, charts, customer links, presets, and permission-gated CSV export exist. The report uses fixed daily buckets and has no `groupBy` parameter. Split payments can inflate item totals. [Sales route](../src/app/api/reports/sales/route.ts#L35) |
| 6 · Visual polish | Shared brand variables, service colors, and status badges exist. Reports do not use `ServiceBadge`. [Service badge](../src/components/ServiceBadge.tsx) · [Sales report](../src/components/reports/SalesReport.tsx) |
| 7 · Security | TOTP enrollment and challenge, owner-only factor reset, reveal authorization and auditing, and client-delete enforcement exist. AAL2 is required by default, with an environment override. Staff retain read-only access to the Logins tab. Legacy routes leave MFA coverage incomplete. [Auth utilities](../src/lib/auth-utils.ts#L64) · [Client delete](../src/app/api/accounts/%5Bid%5D/route.ts#L113) · [Reveal route](../src/app/api/accounts/%5Bid%5D/logins/%5BloginId%5D/reveal/route.ts#L74) |

Password reveals are audited and Home includes an April 15 countdown. The review found no recent or pinned clients, client-list last-touched column or assigned-to-me filter, case document checklist, deadline-grouped view, duplicate detection, sensitive-field view audit, or N/L shortcuts.

## Verification

- `pnpm build` passed after a rerun with network access for the configured Google Font.
- `pnpm exec tsc --noEmit` passed.
- `pnpm lint` failed with 11 errors and 5 warnings.
- Live checks remain unverified in this audit. These include the owner, admin, and staff walkthrough, the staged Notes backfill and author spot-checks, a fresh production encryption audit, and reconciliation of three sample days with the Square Dashboard.
