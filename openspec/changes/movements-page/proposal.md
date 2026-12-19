## Why

FineX has no Movements page: the only view of transactions is a dashboard widget, and movements cannot be created with several lines, linked to a budget or goal, or settled line by line from the web. The approved design ("FineX · Movimientos v2", https://claude.ai/artifact/Uq6rRQ9R2ihkV9kjEBvRjv) also depends on a data model the API does not have yet: budgets and savings goals are two unrelated tables, goals keep a hand-edited `current_amount`, and budgets are computed from categories, which are now meant to be a filter-only label.

## What Changes

Phase 1 — API and data model:

- **BREAKING** Merge `savings` into `budgets`. A budget has a `direction` (`spending` cap or `saving` goal), a `limit` (replaces `monthly_limit` and `target_amount`) and an optional `period` (`monthly`, `quarterly`, `yearly`; empty means it never resets). `/savings` routes, the savings contribution endpoint, `savings.current_amount` and `savings.account_id` are removed.
- **BREAKING** Budget progress is computed only from movement lines linked to the budget. `budgets.category_id` and `budgets.about_type` are removed; categories no longer affect budgets.
- Movement lines (`transactions_splits`) gain an optional `budget_id`, accepted when creating a movement and when settling its lines, and returned with each line.
- **BREAKING** Transfers take one origin account and one or more destination lines (`splits`) instead of a single `to_account_id`.
- `GET /transactions` gains: totals for the whole filtered set, one running balance per movement for the accounts in the filter, search over account/category/budget/source names, `state` as a list, a `budgetId` filter, and the debt/income source embedded in each item.
- `GET /transactions/:id` gains the before/after balance of each affected account.

Phase 2 — web:

- New `/movements` route implementing the design: summary cards, URL-driven filters, list grouped by day, detail panel (settle a pending line, change category, filter by account) and a "Nuevo movimiento" dialog with lines, budget/goal per line and category search-or-create.
- The dashboard reads goals from the merged budgets endpoint; the navigation "Movimientos" entry points to `/movements`.

Non-goals:

- Debts and incomes pages, and their periodicity or settlement day. Movements created here never carry `debt_id`/`income_id`; accruals stay on the existing `accrue` endpoints.
- A Budgets/Goals management page. Budgets are only read and linked here.
- Editing or deleting an existing movement beyond settling lines and changing its category.
- Mobile app, bank imports, interest.

Rollback: phase 1 ships as one migration with no down script. Roll back by restoring a database dump taken before `db:migrate` and reverting the commits; phase 2 is additive (new route) and reverts cleanly.

Review workload: about 2,000 changed lines, far above the 400-line budget, so the work is split into seven slices (see tasks.md), each shippable and reviewable on its own.

## Capabilities

### New Capabilities

- `planning-targets`: spending caps and savings goals as one resource, with optional period and progress derived from linked movement lines.
- `movement-allocation`: creating movements and transfers with several lines, linking each line to a budget or goal, and settling pending lines.
- `movement-listing`: listing movements with filters, whole-set totals, scoped running balance and per-account balance detail.
- `movements-page`: the web Movements page.

### Modified Capabilities

None. `openspec/specs/` is empty, so no existing spec changes.

## Impact

- Database: one migration (`budgets` reshaped, `savings` dropped, `transactions_splits.budget_id`). Existing goals lose `current_amount`.
- API: `apps/api/src/modules/{budgets,savings,ledger,transactions}`, `apps/api/src/db/schema/{budgets,savings,transactions}.ts`, `apps/api/src/app.ts`, `apps/api/scripts/seed-demo.mjs`.
- Shared: `packages/shared/src/{budgets,savings,transactions,ledger}`.
- Web: new `apps/web/app/modules/movements`, `apps/web/app/routes/movements.tsx`, `routes.ts`, dashboard API/types/widgets that read budgets, goals and transfers, `DashboardNavigation`, and the existing `components/ui/SearchSelect.tsx`.
- No new dependencies.
