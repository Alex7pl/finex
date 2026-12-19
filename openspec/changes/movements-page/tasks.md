Phase 1 is slices 1–4 (API and data model). Phase 2 is slices 5–7 (web). Each slice is one reviewable unit that leaves API, shared schemas, web and seed working. Line forecasts are changed lines including tests, against a 400-line budget.

## 1. Merge budgets and savings (~400 lines, net negative)

- [x] 1.1 Take a `pg_dump` of the local database before touching the schema
- [x] 1.2 Reshape `db/schema/budgets.ts` (direction, `limit_amount`, nullable period; no category or about_type), add `budget_id` to `transactions_splits`, delete `db/schema/savings.ts`
- [x] 1.3 Generate the migration and hand-edit it: copy savings rows in, backfill `budget_id` from category matches, enable `unaccent`, then drop the old columns and the `savings` table
- [x] 1.4 Update `packages/shared` budgets schema (`direction`, `limit`, `period`, progress fields) and delete the savings schema and errors
- [x] 1.5 Rewrite the budgets list query with the single signed formula and period window; add the `direction` filter; update validation, service and handlers
- [x] 1.6 Delete `modules/savings`, its router mount in `app.ts` and its layer in `runtime/app-layer.ts`
- [x] 1.7 Update the dashboard (`dashboard.api.server.ts`, types, fixtures, `BudgetsWidget` and the goals widget) to read goals from `/budgets?direction=saving`
- [x] 1.8 Update `scripts/seed-demo.mjs`: budgets with direction and period, goals as budgets, lines linked to them
- [x] 1.9 Update budgets tests (service, handlers, repository) for periods, directions, pending versus completed and ignored category; delete savings tests
- [x] 1.10 Verify: migrate a copy of the dump, re-run the seed, `pnpm --filter @finex/api test`, `pnpm --filter @finex/web test`, `pnpm typecheck`, and open the dashboard to compare budget figures before and after

## 2. Lines linked to budgets (~250 lines)

- [x] 2.1 Add optional `budget_id` to `splitInput` and to the shared split DTO (`budget: { id, name } | null`)
- [x] 2.2 Validate budget ownership and direction-by-type in `validateReferences`; write `budget_id` in `insertSplits` (create, accrue and settle share it)
- [x] 2.3 Return the budget of each line from the transactions list and detail queries
- [x] 2.4 Reject `debt_id`/`income_id` on `POST /transactions` explicitly in a test (the strict schema already refuses them)
- [x] 2.5 Tests: expense across two budgets, income linked to a cap rejected, foreign budget rejected, settle keeps the link, deleting a budget keeps the movement
- [x] 2.6 Verify: API tests and typecheck; create a linked expense with the seed user and see the budget figure move

## 3. Transfers with several destinations (~200 lines)

- [x] 3.1 Replace `to_account_id` with `splits` in `transferInput` and the shared ledger schema; validate sum, distinct accounts, none equal to origin, state forced to completed
- [x] 3.2 Update `insertTransfer` to insert every destination line
- [x] 3.3 Update the transfer intent in `accounts.action.server.ts` and its tests to send a one-line `splits`
- [x] 3.4 Update transfers in `seed-demo.mjs` if they call the API shape
- [x] 3.5 Tests: two destinations move three balances, destination equal to origin rejected, lines not adding up rejected
- [x] 3.6 Verify: API and web tests; make a transfer from the Accounts page

## 4. Movement list: summary, balance, filters (~400 lines)

- [x] 4.1 Export the `movements` effects CTE from the accounts repository and reuse it in the transactions repository
- [x] 4.2 Add `balance_after` per item (window over the accounts in scope, independent of other filters and sort)
- [x] 4.3 Add `summary` (income, expense, net, moved, counts by kind) using the list's own `WHERE`
- [x] 4.4 Widen search to account, category, budget and source names with `unaccent`; accept `state` as a list; add `budgetId`
- [x] 4.5 Embed `source: { kind, id, name } | null` in each item
- [x] 4.6 Add per-account `effects` (before, after, pending) to `GET /transactions/:id`
- [x] 4.7 Update shared `TransactionDto`, `TransactionList`, `TransactionFilters` and `parseTransactionFilters`; keep the dashboard widget compiling
- [x] 4.8 Tests for every scenario in `specs/movement-listing/spec.md`
- [x] 4.9 Verify: API tests and typecheck; request the list with and without an account filter against seeded data and check the newest balance equals the Accounts page total

## 5. Movements page: read-only (~400 lines)

- [x] 5.1 Add `routes/movements.tsx` and the route in `routes.ts`; point the navigation "Movimientos" entry to `/movements`
- [x] 5.2 Add `modules/movements/movements.api.server.ts`: parse search params into filters and load list, accounts, categories and budgets in parallel
- [x] 5.3 Move `transactionAmount`, `transferRoute` and `stateLabel` from `TransactionsWidget.tsx` into the movements module and import them back; support several destinations
- [x] 5.4 Build summary cards, the `GET` filter form (search, period, sort, kind, account chips, "Más filtros") and the day-grouped list with the scoped balance label
- [x] 5.5 Add previous/next pagination and the empty state with "clear filters"
- [ ] 5.6 Compare the rendered page with the canvas side by side (not done: checked through HTTP only). Decided: day headers do not show the day's net, because a day split across pages would show a partial sum
- [x] 5.7 Tests: filter parsing, balance label for none/one/several accounts, static markup of the list
- [x] 5.8 Verify: web tests, typecheck, and a manual pass in the browser (reload keeps filters)

## 6. Movement detail and settling (~300 lines)

- [x] 6.1 Load the detail when `?movement=<id>` is present and render the panel (origin and destination, lines, per-account before/after, category, state)
- [x] 6.2 Add `movements.action.server.ts` with intents `settle` (full line set, budget ids preserved) and `set-category`
- [x] 6.3 Add the per-line "Marcar como cobrado/pagado" button and the category control using `SearchSelect`
- [x] 6.4 Add intent `create-category` and wire `SearchSelect`'s `onCreate` to it, selecting the new category when it returns
- [x] 6.5 Add "Ver solo esta cuenta" as a link that sets the account filter
- [x] 6.6 Tests: action for each intent (including a settle that keeps `budget_id`), static markup of the panel
- [x] 6.7 Verify: in the browser, accept a pending line and see balances and totals change; create a category from the dropdown

## 7. New movement dialog (~400 lines)

- [x] 7.1 Add `movements.form.ts`: zod schema for the dialog (type, total, concept, origin for transfers, lines, category) and the conversion to the API payload
- [x] 7.2 Build the dialog on `DashboardDialog`: type selector, lines box with auto remainder on the last line, budget/goal choices filtered by type, pending mark except for transfers, category `SearchSelect`
- [x] 7.3 Add intent `create-movement`; on failure keep the dialog open with the typed values and the reason
- [x] 7.4 Tests: form schema (lines must add up, transfer needs one origin and distinct destinations), payload conversion, action success and failure
- [x] 7.5 Verify: create an expense in two lines with two budgets, an income with a pending line linked to a goal, and a transfer to two accounts; check list, balances and dashboard budgets
- [x] 7.6 Run `openspec validate movements-page --strict`, the full API and web test suites and `pnpm typecheck`
