## Context

See proposal.md for the motivation. The section pages already hold everything the widgets need: `planningSummary` / `planningCard` (Budgets, Goals), `sourcesSummary` / `sourceCard` (Fixed incomes, Debts), `LevelOrb`, `AccountMark`, the hand-drawn SVG chart of `PlanningChart`, and the row of `MovementList`. The dashboard loader already requests the month's balance history, the accounts, the budgets and the month's movements. The layout (order, sizes, removed widgets) lives in `localStorage` and the grid is a 12-column polyptych.

## Goals / Non-Goals

**Goals:**

- Widgets are thin: they call the page's metric functions and render a shared shell. No figure is computed twice in two places.
- Fewer moving parts than today: one chart language, no pagination, no dialog, one dependency less.

**Non-Goals:**

- Sharing page-level components between the section pages and the dashboard beyond what already exists.
- A generic charting layer. Two small charts are drawn directly.

## Decisions

### 1. Expenses by category travel with the balance history

`GET /accounts/balance-history` already returns the period's `expenses`, computed from completed ledger effects and scoped by account. `expenses_by_category` is added to the same response, grouped from the same rows, so the breakdown adds up to the total by construction and the dashboard needs no extra request.

Alternatives: a new `GET /transactions/by-category` endpoint (a route, validation, a repository method and their tests for a figure only the dashboard reads); a breakdown in the summary of `GET /transactions` (that summary counts pending movements by transaction amount, so it would not match the month's expense total shown next to it).

### 2. One shell, laid out with subgrid

`WidgetShell` renders the four zones (head, figure, stats, body) as four grid rows. The grid item (`WidgetFrame`) spans four rows of the polyptych and passes them down with `grid-template-rows: subgrid`, so the zones of the widgets in one row share their heights without fixed minimum heights. A widget without supporting figures lets its body span two rows. The title link is stretched over the widget; rows and controls sit above it, so the whole widget leads to its page and each row to its item.

Alternative: fixed heights per zone. Rejected: it breaks with long names, with the large figure of the dark panel and at narrow widths.

### 3. Widgets reuse the page metrics as they are

Budgets and Goals call `planningSummary` and `planningCard`; Fixed incomes and Debts call `sourcesSummary`, `sourceCard` and `matchesStatus`. The widget chooses which two of the summary's figures to show and words the status sentence from the third. Nothing in `planning.metrics` or `sources.metrics` changes. What is new and pure (month shifting, chart ticks, the category ranking, the legacy layout upgrade) lives in `dashboard.metrics.ts` and `dashboard-layout.ts`, with tests.

### 4. The loader

Added requests: `/incomes?month=` and `/debts?month=` (the same the Sources pages use) and a monthly balance history for the six months ending in the selected one. When the chart range is "year" that request already exists and is reused. Removed: `page`, `search` and `transactionId` handling and the single-movement request; the movements request asks for five. `accountId` keeps scoping the balance, budgets and movements as today; incomes and debts are not scoped, so the owed total and the net worth are hidden when an account is selected.

The six-month net is the balance change of each month. Across all accounts that equals income minus expenses, because transfers cancel out.

### 5. Charts without recharts

The balance chart follows `PlanningChart`: a stretched SVG path with `vector-effect: non-scaling-stroke`, HTML labels, and one focusable button per point that says its date and balance. In the month range the horizontal domain is the whole month, so a month in progress leaves the future empty. The six-month net is plain bars, like the period bars of the detail panels. `recharts`, `components/ui/chart.tsx` and `chart-utils.tsx` are deleted.

Trade-off: recharts' hover crosshair and animated tooltip are gone; hovering or focusing a point moves the highlighted value instead.

### 6. Layout upgrade

The registry gains `incomes`, `debts` and `categories`; `goal` keeps its id. `sanitizeWidgetOrder` treats a missing id as removed by the user, so a layout saved before this change would hide the new widgets forever. The storage key moves to `v3`; a layout read from `v2` or `v1` is sanitised as before and then gains the three new ids before `transactions` (or at the end). From then on a missing id means removed.

Alternative: appending unknown-to-the-layout ids on every load. Rejected: removing a new widget would not stick.

## Risks / Trade-offs

- Subgrid needs a recent browser (Chrome 117, Safari 16, Firefox 71) → without it the widgets still render, with their zones stacked and unaligned.
- Three more requests per dashboard load (two when the range is "year") → they run in parallel with the existing ones.
- `/dashboard?transactionId=…` links stop opening a dialog → the parameter is ignored and the dashboard renders normally; rows now link to `/movements?movement=…`.
- A row of Latest movements opens the Movements page with its default period (three months) → a movement of an older month is shown in the detail but may not be in the list behind it.
- With `accountId` in the address, the six-month net is that account's balance change and includes transfers → accepted; the parameter has no control in the page.
- The integration test of the balance history is opt-in (`TRANSACTIONS_TEST_DATABASE_URL`) → the grouping is verified there; without the variable only the service-level tests run.

## Migration Plan

No database migration. Deploy API first (the web requires the new field in the response), then web. Rollback as described in proposal.md.
