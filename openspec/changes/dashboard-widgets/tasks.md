Five slices, each one reviewable unit that leaves API, shared schemas and web working. Line forecasts are changed lines including tests and deletions, against a 400-line budget.

## 1. Expenses by category in the balance history (~150 lines)

- [x] 1.1 Add `expenses_by_category` to the shared `HistoryBalance` schema
- [x] 1.2 Group the period's completed expense effects by category in `getHistoryBalance` (null entry for no category, largest first, scoped by account)
- [x] 1.3 Update the service-level stub and extend the opt-in Postgres test with the scenarios of specs/expense-breakdown
- [x] 1.4 Verify: `pnpm --filter @finex/api test`, `pnpm typecheck`

## 2. Frame: data, layout, shell and month selector (~400 lines)

- [x] 2.1 Loader: request incomes, debts and the six-month history; drop `page`, `search`, `transactionId` and the single-movement request; ask for five movements; update `DashboardData`, `dashboardHref` and the fixtures
- [x] 2.2 Layout: add `incomes`, `debts` and `categories` with their size rules and defaults, move the storage key to `v3` and upgrade layouts read from older keys
- [x] 2.3 Add `dashboard.metrics.ts` (month shifting, chart ticks, category ranking, net worth) with tests
- [x] 2.4 Add `WidgetShell` and `WidgetRow`; make `WidgetFrame` span four subgrid rows
- [x] 2.5 Month selector in the dashboard header; remove the movement dialog from the page
- [x] 2.6 Verify: loader and layout tests, `pnpm typecheck`

## 3. Available money and Month balance (~400 lines)

- [x] 3.1 Rewrite `BalanceWidget` on the shell with the SVG chart, the keyboard-reachable points, and the owed total and net worth
- [x] 3.2 Rewrite `CashFlowWidget` on the shell with the difference with the previous month and the six-month bars
- [x] 3.3 Remove `recharts`, `components/ui/chart.tsx` and `widgets/chart-utils.tsx`, and update the lockfile
- [x] 3.4 Verify: page test, `pnpm --filter @finex/web build`

## 4. Budgets, Goals, Accounts and Latest movements (~350 lines)

- [x] 4.1 Rewrite `BudgetsWidget` and `GoalWidget` with `planningSummary`, `planningCard` and `WidgetRow`
- [x] 4.2 Rewrite `AccountsWidget` as the split between accounts
- [x] 4.3 Export the row pieces of `MovementList` and rewrite `TransactionsWidget` as five rows that open the movement; delete `TransactionDialog`
- [x] 4.4 Verify: page test with the figures of specs/dashboard-summary

## 5. Fixed incomes, Debts and Spending by category (~300 lines)

- [x] 5.1 Add `IncomesWidget` and `DebtsWidget` with `sourcesSummary`, `sourceCard` and `WidgetRow`
- [x] 5.2 Add `CategoriesWidget` with the ranking
- [x] 5.3 Register the three widgets with their titles, descriptions and icons
- [ ] 5.4 Verify: `pnpm --filter @finex/web test`, `pnpm typecheck`, `pnpm --filter @finex/web build`; open `/dashboard` against the demo data and check each widget against its page
