Phase 1 is slice 1 (API). Phase 2 is slices 2–5 (web). Each slice is one reviewable unit that leaves API, shared schemas and web working. Line forecasts are changed lines including tests, against a 400-line budget.

## 1. History endpoint and period bounds (~350 lines)

- [x] 1.1 Extract the period window fragments and the signed-amount expression of `BudgetRepository.list` into module-level helpers; select `period_start` and `period_end` in the list query
- [x] 1.2 Add `period_start` / `period_end` to `BudgetSummary`, `budgetDto` and the shared `BudgetDto`; update the web fixtures that build a `BudgetDto`
- [x] 1.3 Add `history` to `BudgetRepository`: one statement returning bucketed points (day or month, Europe/Madrid) and the previous periods via `generate_series`
- [x] 1.4 Add the shared `BudgetHistory` schema and the query validation (`month`, `periods` 0–24, strict)
- [x] 1.5 Add the `budgetHistory` service (ownership → `BudgetNotFound`, sign shared with `budgetDto`) and mount `GET /budgets/:id/history`
- [x] 1.6 Tests for every scenario in `specs/planning-history/spec.md`, including "sum of points equals `current`" and the late-night Madrid date
- [x] 1.7 Verify: `pnpm --filter @finex/api test`, `pnpm typecheck`; request the history of a seeded cap and a seeded goal and compare the sum with the dashboard figure; note whether the seed shows exceeded, near-limit and completed states and add seed rows if it does not

## 2. Pages: routes, loader, summary and shelf (~400 lines)

- [x] 2.1 Move `GoalOrb` out of `GoalWidget.tsx` into a shared orb component with `size`, `tone` and `paceLevel`; add the `paint-ember` gradient to `PaintDefs`; keep the dashboard widget's look unchanged
- [x] 2.2 Add `modules/planning/planning.types.ts` and `planning.copy.ts` (per-direction copy)
- [x] 2.3 Add `planning.api.server.ts`: parse `selected` and `status`, load the user and `/budgets?direction=` for the current month
- [x] 2.4 Add `routes/goals.tsx` and `routes/budgets.tsx`, register them in `routes.ts`, add `goals` and `budgets` to `NavigationSection` and point both navigation entries (desktop and mobile) to them
- [x] 2.5 Add `PlanningPage`: header, summary band with segmented bar, status filters as links, and the shelf of cards with orb, status, amounts and pending line; empty state with the create cell (inert until slice 5)
- [x] 2.6 Tests: loader parses and falls back on `selected` and `status`; page renders goals-only and budgets-only, the exceeded and near-limit states, the pending line and the empty state
- [x] 2.7 Verify: `pnpm --filter @finex/web test`, `pnpm typecheck`; open `/goals` and `/budgets` with the seed user at desktop and phone width and compare with the design

## 3. Detail figures (~300 lines)

- [x] 3.1 Add `planning.metrics.ts`: from a budget, its history and today, derive cumulative points, status, and which blocks apply for each direction/period combination
- [x] 3.2 Goal figures: average monthly pace, best month, forecast, estimated arrival or completion month, the four milestones, monthly contributions
- [x] 3.3 Budget figures: ideal pace, difference for today, allowance per remaining day, end-of-period forecast and whether it exceeds, previous-period bars and the exceeded count
- [x] 3.4 Tests with the exact figures of the scenarios in `specs/planning-pages/spec.md` (goal evolution, budget evolution, outside the usual shape), plus no-history, single-point and last-day-of-period cases
- [x] 3.5 Verify: `pnpm --filter @finex/web test`, `pnpm typecheck`

## 4. Detail panel (~400 lines)

- [x] 4.1 Extend the loader to fetch, in parallel, the selected one's history and its five latest movements (`/transactions?budgetId=&limit=5`)
- [x] 4.2 Add `PlanningDetail`: heading, large orb with amounts and pending line, and the detail attached under the shelf with the selected card highlighted
- [x] 4.3 Add the evolution chart: area and line, forecast, limit line, ideal pace, today marker, keyboard-reachable points with a text tooltip, and the empty message
- [x] 4.4 Add the three key figures, the milestones (goals), the bars with the limit mark and note, and the latest movements with the link to `/movements?budgetId=`
- [x] 4.5 On narrow screens, bring the detail into view after selecting, respecting reduced motion
- [x] 4.6 Tests: selection from the URL, fallback when the selected card is filtered out, chart points expose date and amount, blocks omitted for a period-less cap, empty history
- [x] 4.7 Verify: web tests and typecheck; walk through every seeded goal and budget and compare the figures with the API responses by hand

## 5. Create, delete and linked movement (~300 lines)

- [x] 5.1 Add `planning.form.ts` (name, amount, period parsing and messages) and `planning.action.server.ts` with the `create-budget` and `delete-budget` intents; refuse a spending budget without a period
- [x] 5.2 Add the create dialog (goal: name and target; budget: name, limit and period with monthly chosen, no "never") and wire the header button and the shelf's create cell; select the new one after creating
- [x] 5.3 Add the delete confirmation dialog naming the goal or budget and explaining its movements are kept
- [x] 5.4 Add the optional `initial` prop to `MovementDialog`; load accounts, categories and budgets in the planning loader; wire "Aportar" (income) and "Registrar gasto" (expense) with the selected one prefilled
- [x] 5.5 Tests: form parsing and each refusal, both intents against a fake API, dialog prefill for each direction, cancel leaves everything unchanged
- [ ] 5.6 Verify: web tests and typecheck; with the seed user create a goal and a budget, add a linked movement to each and watch the orb, chart and summary move, then delete both and confirm their movements remain in Movimientos without the link
- [x] 5.7 Run `openspec validate budgets-goals-pages --strict`
