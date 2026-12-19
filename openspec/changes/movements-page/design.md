## Context

See proposal.md for motivation and specs/ for the required behaviour. Facts about the current code that shape the approach:

- `budgets` has `monthly_limit`, `category_id`, `about_type`; its figures come from a query joining expenses by category and month (`budgets.repository.postgres.ts`). `savings` has `account_id`, `current_amount`, `target_amount` and a contribution endpoint.
- A movement is a `transactions` row plus `transactions_splits` lines. A transfer stores its origin in `transactions."from"` and its destination as one completed split. Account balance is the sum of completed lines, defined once in the `movements` CTE of `accounts.repository.postgres.ts`.
- `PUT /transactions/:id/splits` deletes and re-inserts every line of an income or expense, so the caller always sends the full set of lines.
- `GET /transactions` searches only `description`, takes a single `state`, and returns no totals or balances.
- The web has `/dashboard` and `/accounts` under `AuthLayout`. Each module follows `<module>.api.server.ts` + `<module>.action.server.ts` + form schema + components, dialogs sit on `DashboardDialog`, and mutations go through `fetcher.Form` with a hidden `intent`. `COMPONENT_COMPOSITION.md` forbids component libraries, portals and focus-trap infrastructure.
- `apps/web/app/components/ui/SearchSelect.tsx` (search + create dropdown) already exists, unused.
- Both apps have real test runners (`pnpm --filter @finex/api test`, `pnpm --filter @finex/web test`); the note in `openspec/config.yaml` saying otherwise is out of date.

## Goals / Non-Goals

**Goals:**

- One migration that reshapes the model without losing budget history.
- Reuse the existing balance definition, validation helpers, dialog shell and form pattern instead of adding parallel ones.
- Every slice leaves API, web and seed working together.

**Non-Goals:**

- Caching or materialising balances. The running balance is computed per request.
- Client-side state for filters or data. The address and the loader are the only source.
- A generic "lines editor" component. The lines box lives in the movement form until a second screen needs it.

## Decisions

### D1. Keep the `budgets` table and module; delete `savings`

Reshape `budgets` in place: add `direction` (`spending` | `saving`, default `spending`), rename `monthly_limit` to `limit_amount` (exposed as `limit`; `limit` is a reserved word in SQL), add nullable `period` (`monthly` | `quarterly` | `yearly`), drop `category_id` and `about_type`. Copy `savings` rows with a positive target in as `saving` budgets without period, then drop `savings`, its module, its shared schema and the `/savings` router.

Alternative: a new neutral table (`targets`) and module. Rejected: it renames a working module, its tests and the dashboard widget for no behaviour gain. The table name stays `budgets`; "goal" is a direction.

### D2. One signed formula for progress

Lines store positive amounts for income and transfer destinations; expense lines count negative, exactly as the `movements` CTE already treats them. For a budget, `net = sum(signed linked lines in the period window)`. `spending` reports `-net` as spent; `saving` reports `net` as reached. One query, filtered by `state` for completed and pending, with the window taken from `period` and the requested `month` (existing `month` parameter and Europe/Madrid boundaries are kept; no period means no window).

Alternative: separate queries per direction. Rejected: same joins twice.

### D3. `transactions_splits.budget_id`, nullable, `ON DELETE SET NULL`

Indexed. Validated in the existing `validateReferences` step: the budget belongs to the user, and income/transfer lines may only point to `saving` budgets. `splitInput` gains optional `budget_id`, so create, accrue and settle all accept it through the same schema. Because settle re-inserts all lines, the client sends each line's `budget_id` back; no merge logic on the server.

### D4. Backfill links in the migration

Before dropping `budgets.category_id`, set `budget_id` on existing expense lines whose transaction category equals a budget's category (same user). Budgets with no category and `about_type = 'expense'` (catch-all) are not backfilled, because a line can hold only one budget and the specific one wins. Old `savings.current_amount` is not converted into movements: inventing transactions would corrupt account balances.

### D5. Transfers reuse `splits`

`transferInput` drops `to_account_id` and takes `splits` (account, amount, optional budget; state forced to `Completed`), validated with the existing sum check plus "no line on the origin, no repeated account". Storage is unchanged (`"from"` + destination lines), so balances and the list already handle several destinations. The one existing caller, the transfer intent in `accounts.action.server.ts`, sends a single-line `splits`.

Alternative: keep `to_account_id` and add `splits` as a second shape. Rejected: two shapes for the same thing, and the only caller is ours.

### D6. Running balance: window function over a shared effects CTE

Export the `movements` CTE from the accounts repository and reuse it in the transactions repository. The balance of a movement is `sum(effect) OVER (ORDER BY created_at, id)` across all the user's movements restricted to the accounts in scope, joined to the page of results afterwards. It is computed before the other filters apply, so search or kind filters never change it, and it follows chronological order whatever the sort.

The detail endpoint computes before/after per affected account with the same CTE filtered to dates up to the movement.

Alternative: store a balance on each line. Rejected: every back-dated movement or settlement would require rewriting later rows. A personal ledger has thousands of rows, not millions; a full scan per request is fine. Upgrade path if it stops being fine: materialise per-account daily balances.

### D7. Summary in the same request

`GET /transactions` returns `summary` computed with the same `WHERE` as the list, without `LIMIT`. One extra aggregate query in the same repository call. No separate endpoint: the page always needs both and they must agree.

### D8. Accent-insensitive search with `unaccent`

The migration runs `CREATE EXTENSION IF NOT EXISTS unaccent` (bundled with the `postgres:18` image used here). Search compares `unaccent(lower(field))` against the folded term over description, account names, category name, budget names and source name, via `EXISTS` subqueries so rows are not duplicated.

Alternative: `translate()` with a hand-written character map. Rejected: more code, fewer characters covered. Risk: a managed Postgres without the extension; see Risks.

### D9. Filters in the address, read by the loader

The filter bar is a `GET` form; chips and selects submit it. The loader parses the search params once, calls `GET /transactions`, `/accounts`, `/categories` and `/budgets` in parallel, and the selected movement is `?movement=<id>` (the loader then also calls `GET /transactions/:id`). Pagination is previous/next links that change `page`. No `useState` for data.

Alternative: client state with fetchers. Rejected: loses reload and share, and duplicates what React Router already does.

### D10. One action with intents, existing endpoints

`movements.action.server.ts` handles `create-movement` (`POST /transactions`), `settle` (`PUT /transactions/:id/splits` with the full line set), `set-category` (`PATCH /transactions/:id/category`) and `create-category` (`POST /categories`). Category creation runs through its own fetcher so the dialog keeps its state, and the returned id is selected in `SearchSelect`.

### D11. Web reuse

- Dialog: `DashboardDialog`. Fields: `.field` class and native controls.
- Category control: `SearchSelect` with `onCreate`. Budget/goal and account pickers are native `<select>`; they have few options and never create.
- Row formatting: move `transactionAmount`, `transferRoute` and `stateLabel` out of `TransactionsWidget.tsx` into the movements module and import them from the widget, updating `transferRoute` for several destinations.
- Colours: existing tokens only (petrol for income, terracotta-deep for expense, ink-muted for transfers).
- Lines editing needs client state (rows, auto remainder). It is local `useState` in the form component, serialised to one hidden JSON field that the action parses with a zod schema mirroring `createMovementInput`.

## Risks / Trade-offs

- [Goals lose their current amount] → Call it out before migrating; the user re-links movements or records an opening income linked to the goal. Seed data is rebuilt with linked lines.
- [Catch-all budgets show zero after migrating] → Documented in D4; expected to be none outside seed data.
- [`unaccent` unavailable on a future host] → `CREATE EXTENSION` fails loudly at migrate time, not at runtime. Fallback is D8's `translate()` alternative.
- [Running balance cost grows with history] → Acceptable now (D6); the list query is the single place to optimise.
- [Breaking transfer and budget contracts] → Only first-party callers exist; each slice updates API, shared schema, web caller and seed together.
- [Settle re-inserts lines, so a client that omits `budget_id` drops the link] → The web action always sends the full lines read from the detail; covered by a test.
- [Design never checked rendered] → First web slice ends with a side-by-side check against the canvas before building the dialog.

## Migration Plan

1. Take a dump of the database (`pg_dump`) — there is no down migration.
2. Deploy slice 1 (schema + budgets API + dashboard + seed) and run `pnpm --filter @finex/api db:migrate`.
3. Slices 2–4 are code only. Slices 5–7 add the web route.
4. Rollback: restore the dump and revert the commits of slice 1 onwards.

## Resolved during implementation

- Day headers do not show the day's net. The list is paginated, so a day that falls across two pages would show a partial figure.
- `GET /transactions/:id` always returns `effects`; the list item adds `balance_after`. They are separate shared schemas (`TransactionDetail`, `TransactionListItem`) over the same base DTO.
- Settling is offered only for income and expense lines, which is what `PUT /transactions/:id/splits` accepts. Pending transfer lines (present in old seed data) are shown but cannot be completed from the page.
- The list defaults to the last 90 days and 30 rows per page.
