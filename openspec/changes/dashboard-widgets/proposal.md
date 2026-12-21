## Why

The six dashboard widgets were built before the section pages and no longer match them: they open in three different ways, Budgets and Goals show other figures and other pieces than their pages, Fixed incomes and Debts have no widget at all, and Movements is a paginated page inside the dashboard. The approved plan ("Plan de widgets del resumen", https://claude.ai/artifact/Tufakbnjcr1joFyUpr8mpa) makes each widget the summary of its page, so the dashboard shows the whole picture in the app's own language before the beta.

## What Changes

- Every widget follows one anatomy: title that links to its page, one large figure with a status sentence, two supporting figures, and up to a few rows of the same shape. The zones of neighbouring widgets line up.
- The widget set grows from six to nine: Fixed incomes, Debts and Spending by category are new.
- Budgets, Goals, Fixed incomes and Debts show the same totals, labels and status wording as their pages.
- Available money gains what you owe and your net worth, and its chart is drawn like the charts of the section pages. Month balance gains the net of the last six months and the difference with the previous month.
- Accounts shows the split between accounts instead of repeating the total.
- Latest movements becomes five rows that open the movement in the Movements page.
- A month selector in the page header applies to every widget.
- The balance history reports completed expenses by category for the requested period.
- **BREAKING** (dashboard URL only): `page`, `search` and `transactionId` are no longer read by `/dashboard`; the movement dialog of the dashboard is removed.
- recharts is removed.

Non-goals:

- Actions inside widgets (registering a payment, creating a movement). Widgets only show and link.
- A filter by account or a search box in the dashboard. The existing `accountId` URL parameter keeps working and stays without a control.
- Changing the section pages, their figures or their copy.
- Charts with income and expenses split per month, and forecasts in the widgets.
- Storing the layout on the server; it stays in the browser.
- The mobile bottom bar.

Rollback: the API change adds one field to one response and can stay if the web is reverted. The web change is confined to `modules/dashboard` plus three exports from `MovementList`; reverting it restores the previous widgets, and re-adding `recharts` restores the old chart. A layout saved by the new version is ignored by the old one, which falls back to its own saved layout or the default.

Review workload: about 1,900 changed lines including tests and deletions, against a 400-line budget. The work is split into five slices (see tasks.md), each within budget and leaving API, shared schemas and web working.

## Capabilities

### New Capabilities

- `expense-breakdown`: completed expenses by category for a period, alongside the period's balance history.
- `dashboard-summary`: the dashboard widgets — their common anatomy, what each one shows, the month selector, where they link and how the layout is kept.

### Modified Capabilities

None. `openspec/specs/` is empty, so the dashboard's current behaviour is not archived as a spec.

## Impact

- API: `apps/api/src/modules/accounts` (balance history query and its tests).
- Shared: `packages/shared/src/accounts/accounts.schema.ts` (`HistoryBalance.expenses_by_category`).
- Web: `apps/web/app/modules/dashboard` (loader, types, layout, period helpers, page, every widget, fixtures and tests); `apps/web/app/modules/movements/components/MovementList.tsx` exports its row pieces.
- Removed: `recharts`, `apps/web/app/components/ui/chart.tsx`, `widgets/chart-utils.tsx`, `components/TransactionDialog.tsx`.
- No database migration. No new dependencies.
