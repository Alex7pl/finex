## Why

Budgets and savings goals can only be seen in two dashboard widgets and cannot be created or deleted from the web at all; the navigation entries "Presupuestos" and "Objetivos" just scroll the dashboard. The approved design ("FineX · Presupuestos y objetivos", https://claude.ai/artifact/2P3FCpvbpfp4Hwwxqc6QyR) adds a page for each, and its detail panel needs one thing the API cannot answer today: how a budget or goal evolved over time.

## What Changes

Phase 1 — API:

- New `GET /budgets/:id/history`: the dated amounts behind a budget or goal (per day inside the current period, per month for one that never resets) plus the totals of its previous periods.
- `BudgetDto` gains `period_start` and `period_end`, so clients stop re-deriving the Europe/Madrid period window. Additive; existing fields are unchanged.

Phase 2 — web:

- New `/goals` and `/budgets` routes, twin pages built from one module: header, summary band, a shelf of orbs (goals fill, budgets drain) with status filters, and a detail panel for the selected one with its evolution chart, key figures, previous periods or monthly contributions, and latest linked movements.
- Create and delete from both pages. A spending budget must be created with a period; a goal is created without one.
- "Aportar" / "Registrar gasto" open the existing "Nuevo movimiento" dialog with the goal or budget already chosen on the line.
- Pending amounts are shown on the card and in the detail, as the dashboard widget does today.
- The navigation "Presupuestos" and "Objetivos" entries point to the new routes.

Non-goals:

- Editing a budget or goal (name, limit, period). `PATCH /budgets/:id` exists but no UI uses it here.
- Browsing past periods as a page state. The pages always show the current period; the past appears only as the previous-periods bars.
- A goal deadline, automatic contributions, alerts or notifications.
- Any change to how progress is computed or to which lines may link to a budget.
- Rejecting a period-less spending budget in the API. The rule lives in the page; existing ones keep working.
- Redesigning the dashboard widgets.

Rollback: nothing is migrated and nothing existing changes shape. Phase 1 is additive (one endpoint, two DTO fields) and phase 2 is two new routes plus two navigation links; reverting the commits of any slice restores the previous behaviour.

Review workload: about 1,750 changed lines including tests, against a 400-line budget. As agreed, the work is delivered as five chained slices (see tasks.md), each within budget and shippable on its own.

## Capabilities

### New Capabilities

- `planning-history`: the evolution of a budget or goal over time, and the bounds of its current period.
- `planning-pages`: the web Goals and Budgets pages — consult, create, delete, and start a linked movement.

### Modified Capabilities

None. `openspec/specs/` is empty: `planning-targets` from the movements-page change is not archived yet, so the period bounds are specified in `planning-history` rather than as a delta.

## Impact

- API: `apps/api/src/modules/budgets` (repository, service, handlers, validation, tests). No schema change, no migration.
- Shared: `packages/shared/src/budgets/budgets.schema.ts` (two DTO fields, history schema).
- Web: new `apps/web/app/modules/planning`, `apps/web/app/routes/{goals,budgets}.tsx`, `routes.ts`, `DashboardNavigation`, `GoalWidget` (its orb moves to a shared component), `MovementDialog` (optional initial line), dashboard fixtures that build a `BudgetDto`.
- Demo seed: `apps/api/scripts/seed-demo.mjs` only if its linked lines do not span enough months to show a history.
- No new dependencies.
