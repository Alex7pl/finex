## Context

See proposal.md for motivation. What shapes the approach:

- Budgets and goals are one table (`budgets`, `direction` `spending` | `saving`, nullable `period`). Progress is never stored: `BudgetRepository.list` sums the signed amounts of `transactions_splits` linked through `budget_id`, inside a Europe/Madrid period window computed in SQL from the requested month.
- A line's date is its movement's `transactions.created_at`; there is no separate booking date.
- The API already covers list (with `direction` and `month`), create, delete, and `GET /transactions?budgetId=`. The ledger already accepts `budget_id` per line and enforces direction by movement type.
- Web pages follow one pattern (`accounts`, `movements`): a route module, `<module>.api.server.ts` for the loader, `<module>.action.server.ts` for intents, a page component, dialogs built on `DashboardDialog` that post with `useFetcher`. `scripts/check-web-architecture.mjs` enforces that fetches live in `.server.ts` files.
- The approved design is a single template rendered twice; the two pages differ in copy, in the orb direction and in which figures apply.

## Goals / Non-Goals

**Goals:**

- One history query per selected budget, cheap enough to run on every selection.
- One web module serving both routes, so the twins cannot drift apart.
- All derived figures (pace, forecast, arrival, milestones) in one pure function with tests, not spread across components.

**Non-Goals:**

- Caching or materialising history. The data is small and already indexed by `budget_id`.
- A general charting abstraction. The existing `components/ui/chart.tsx` is not extended; this chart is two paths and a few positioned points.
- Changing the dashboard widgets beyond sharing the orb.

## Decisions

### 1. A dedicated `GET /budgets/:id/history`, returning sparse buckets

Response: `{ id, granularity: "day" | "month", period_start, period_end, points: [{ date, amount }], previous: [{ start, end, amount }] }`, with query `month` (default current) and `periods` (0–24, default 6).

Points are net amounts per bucket, only for buckets that have lines; the client accumulates them. Sparse and un-accumulated keeps the payload small, makes "sum of points equals `current`" a direct invariant, and lets the web derive both the running curve and the per-month bars from the same list.

Alternatives considered:
- *Compose it in the web from existing endpoints* (six `GET /budgets/:id?month=` calls plus paging `/transactions?budgetId=`): no API work, but the list caps at 100 per page, so a multi-year goal cannot be charted, and it is seven round trips per selection.
- *Embed history in `GET /budgets`*: one call, but every list consumer (dashboard, movement dialog) would pay for series it never draws.

### 2. One query, reusing the list's window and sign

The history query reuses the `unit` / `start` / `length` SQL fragments and the signed-amount `CASE` of `BudgetRepository.list`, extracted into module-level helpers so the two cannot disagree. Buckets come from `date_trunc(<day|month>, t.created_at AT TIME ZONE 'Europe/Madrid')`. Previous periods use `generate_series(start - n * length, start - length, length)` left-joined to the lines, which is what yields the `0.00` rows for empty periods. Both parts run in one statement.

The service applies the same `sign` as `budgetDto` (extracted to a shared helper) so history and `current` always agree.

### 3. `period_start` / `period_end` come from the same SQL

The list query selects `start::date` and `(start + length - interval '1 day')::date` (null when `period` is null) and `budgetDto` passes them through. Computing them in TypeScript would duplicate the timezone and quarter logic.

`period_end` is the last day inclusive, as an ISO date, because the page only uses it to count and label days.

### 4. One `planning` web module, two routes

`apps/web/app/modules/planning` holds the loader, action, types, metrics and one `PlanningPage` that takes `direction`. `routes/goals.tsx` and `routes/budgets.tsx` are thin modules passing `"saving"` or `"spending"`. Per-direction copy lives in one `planning.copy.ts` map keyed by direction.

Alternative considered: two modules sharing components. Rejected: the pages are the same structure, and two loaders and two actions would be near-identical code to keep in sync.

### 5. Selection and filter live in the URL

`?selected=<id>&status=<all|a|b>`, as `/movements` does with its filters. The loader resolves the selected budget (falling back to the first visible one), then loads in parallel: its history, its five latest movements (`/transactions?budgetId=&limit=5`), and the accounts, categories and budgets the movement dialog needs. Selecting a card is a `<Link>` with `preventScrollReset`, so it works without JavaScript and the detail is server-rendered.

Alternative considered: client state plus a resource route for history. Rejected: it loses reload/share and adds a second loading path.

Chart hover is the only client state.

### 6. Derived figures in one pure function

`planning.metrics.ts` exports a function from `(BudgetDto, history, today)` to everything the detail shows: cumulative points, forecast, pace, daily allowance, arrival month, milestones, bar heights, status. It works in integer cents (the existing `cents` / `decimal` helpers) and takes `today` as an argument so tests are deterministic. Which block of figures applies is decided once, from `direction` and `period` — this is where the "outside the usual shape" requirement is implemented.

Rounding rules to fix in tests: percentages to one decimal as the API does; forecast and allowance rounded half-up to the cent; arrival uses the ceiling of remaining ÷ average monthly pace, where the average is over the months from the first point to the current month inclusive.

### 7. The orb becomes a shared component

`GoalOrb` moves from `GoalWidget.tsx` to `components/art/Orb.tsx`-style shared code with three optional props: `size`, `tone` (`gold` | `ember`) and `paceLevel`. The dashboard widget imports it back unchanged in appearance. The draining budget orb is the same component fed with the remaining share. One new gradient (`paint-ember`) is added to `PaintDefs`.

### 8. "Aportar" / "Registrar gasto" reuse `MovementDialog`

`MovementDialog` gains one optional prop, `initial?: { type, budget }`, used only to seed its first draft. It keeps posting to `/movements`; React Router revalidates the active loaders after any action, so the goals or budgets page refreshes by itself. No new endpoint and no second way to create movements.

### 9. Create and delete are two intents on the page's own action

`create-budget` and `delete-budget`, posted with `useFetcher` to the current route, following `accounts.action.server.ts`. The "spending needs a period" rule is validated in the action and the API stays permissive (see proposal non-goals): tightening the API would reject shapes that already exist and that other clients may send.

## Risks / Trade-offs

- [A goal with many years of lines returns one row per active month] → at most 12 rows a year; no cap needed. Daily granularity is always bounded by one period (≤ 366 rows).
- [History and `current` could disagree if the two queries drift] → shared SQL fragments and a repository test asserting the sum of points equals `current` for the same month.
- [Forecasts early in a period are noisy: one large expense on day 1 projects a huge total] → shown as "previsión", never as a status; status depends only on actual spending. No smoothing in this change.
- [Selecting a card is a navigation, so each selection reruns the whole loader] → five small parallel requests; acceptable, and the list response could be cached later if it shows.
- [`MovementDialog` prefilled as income for a goal, while the demo data contributes through transfers] → the type stays editable; the prefill only chooses the line's goal and a sensible default.
- [Day boundaries around DST changes] → bucketing is done by PostgreSQL with `AT TIME ZONE`, never by adding 24-hour offsets in JavaScript.

## Migration Plan

No database migration. Deploy slice 1 (API) first; it is additive and safe to ship alone. Slices 2–5 add routes and can ship one by one — the navigation links move in slice 2, when the pages first render something useful. Rollback is reverting the slice's commits.

## Open Questions

- Whether the demo seed's linked lines make every chart state visible (exceeded, near limit, completed). Checked in slice 1's verification; if not, a few seed rows are added there.
