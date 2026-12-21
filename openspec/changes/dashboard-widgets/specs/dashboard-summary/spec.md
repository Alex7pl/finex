## Purpose

The dashboard is where the user sees the whole picture: one widget per section of the app, each a summary of its page with the same figures and wording, for a month the user chooses.

## ADDED Requirements

### Requirement: Common widget anatomy
Every widget SHALL present, in this order: a title, a large figure with its label and a status sentence, at most two supporting figures, and its rows. The title SHALL link to the widget's section page. A status that needs attention MUST be stated in words, not by colour alone.

#### Scenario: Title links to the page
- **WHEN** the dashboard is shown with the Budgets widget
- **THEN** the widget's title is a link to `/budgets`

#### Scenario: Attention in words
- **GIVEN** two of four budgets at or above 80 % of their limit
- **WHEN** the Budgets widget is shown
- **THEN** its status sentence reads "2 de 4 en riesgo"

### Requirement: Month selection
The dashboard SHALL show a month selector that applies to every widget. It moves one month back or forward and MUST NOT move past the current month in Europe/Madrid. The selected month is kept in the page address.

#### Scenario: Previous month
- **GIVEN** the dashboard for `2026-12`
- **WHEN** the user chooses the previous month
- **THEN** the address carries `month=2026-11` and every widget shows November

#### Scenario: Current month has no next
- **GIVEN** today is in December 2026 and the dashboard shows `2026-12`
- **THEN** the control for the next month is disabled

### Requirement: Budgets and Goals widgets match their pages
The Budgets widget SHALL show the total available now, the amount budgeted and the amount spent, and how many budgets are at risk. The Goals widget SHALL show the total saved, the global progress and the joint target, and how many goals are completed. Both SHALL list at most three items, most advanced first, each with its level orb, name, status and amount, and each row SHALL open that item selected in its page. When there are more, the widget says how many. Totals, labels and status wording MUST equal those of the Budgets and Goals pages for the same data.

#### Scenario: Budgets summary
- **GIVEN** a budget of `100.00` with `40.00` spent and `60.00` remaining
- **WHEN** the Budgets widget is shown
- **THEN** it shows "Disponible ahora" `60,00 €`, "Presupuestado" `100 €` and "Gastado" `40,00 €`
- **AND** the row shows `60,00 €`, "quedan de 100,00 €" and "Bajo control"

#### Scenario: More than three
- **GIVEN** five budgets
- **WHEN** the Budgets widget is shown
- **THEN** it lists the three with the highest progress and says "y 2 más"

#### Scenario: Row opens the item
- **WHEN** the user follows the row of a goal
- **THEN** the Goals page opens with that goal selected

#### Scenario: Nothing yet
- **GIVEN** no budgets
- **WHEN** the Budgets widget is shown
- **THEN** it says there are no budgets and shows no figures

### Requirement: Fixed incomes and Debts widgets
The dashboard SHALL offer a Fixed incomes widget and a Debts widget. Fixed incomes shows what comes in each month, what was collected in the selected month and what is left after the monthly quotas, and states what is still to collect. Debts shows the total owed, the quotas per month and their share of the fixed incomes, and states when the user is free of debt. Each lists at most three active items, those waiting for this month's payment first, and each row opens that item selected in its page. Figures and wording MUST equal those of the Fixed incomes and Debts pages for the same data and month.

#### Scenario: Incomes summary
- **GIVEN** incomes of `2300.00` collected this month and `350.00` not registered, and quotas of `1164.00` a month
- **WHEN** the Fixed incomes widget is shown
- **THEN** it shows "Entra cada mes" `2.650,00 €`, the amount collected `2.300,00 €` and "Tras tus cuotas" `1.486,00 €/mes`
- **AND** its status sentence says `350,00 €` is still to collect

#### Scenario: Debts summary
- **GIVEN** debts with `6270.00` and `495.00` outstanding, the last ending in October 2028
- **WHEN** the Debts widget is shown
- **THEN** it shows "Debes en total" `6.765,00 €` and its status sentence reads "Libre de deudas en oct 2028"

#### Scenario: Unpaid quota first
- **GIVEN** three debts, one of which has no payment registered this month
- **WHEN** the Debts widget is shown
- **THEN** that debt is the first row

### Requirement: Available money
The Available money widget SHALL show the total of the accounts, the change since the start of the period and the balance over the period as a chart, for a week, the month or a year. Each point of the chart MUST be reachable by keyboard and state its date and balance. When the dashboard is not limited to one account, the widget SHALL also show the total owed and the net worth, which is the total of the accounts minus the total owed.

#### Scenario: Net worth
- **GIVEN** accounts adding up to `14458.42` and debts with `6765.00` outstanding
- **WHEN** the widget is shown
- **THEN** it shows "Debes" `6.765,00 €` and "Patrimonio neto" `7.693,42 €`

#### Scenario: One account
- **GIVEN** the dashboard limited to one account
- **WHEN** the widget is shown
- **THEN** it shows neither the total owed nor the net worth

#### Scenario: Month in progress
- **GIVEN** the current month on its 21st day
- **WHEN** the chart is shown for the month
- **THEN** the line ends at day 21 and the rest of the month is left empty

### Requirement: Month balance
The Month balance widget SHALL show the net of the selected month, its income and its expenses, the share of income spent, and the net of each of the last six months up to the selected one. When there is a previous month, it SHALL state the difference with it.

#### Scenario: Better than last month
- **GIVEN** a net of `867.60` in December and `655.00` in November
- **WHEN** the widget is shown for December
- **THEN** its status sentence reads "212,60 € más que en noviembre"

#### Scenario: Nothing in the month
- **GIVEN** a month without completed income or expenses
- **WHEN** the widget is shown
- **THEN** it says there is no income or expense in the period

### Requirement: Accounts split
The Accounts widget SHALL show how the money is split between accounts: a bar with one segment per account with a positive balance, the account holding the largest share, and one row per account with its share and its balance.

#### Scenario: Largest share
- **GIVEN** accounts with `8900.00`, `3240.18`, `2132.74` and `185.50`
- **WHEN** the widget is shown
- **THEN** it states that 62 % is in the first account and each row shows its share of the total

### Requirement: Spending by category
The Spending by category widget SHALL show the completed expenses of the selected month, the daily average and the amount without a category, and list the four categories with the largest amounts with their share of the total. When there are more, it states how many and their joint amount.

#### Scenario: Ranking
- **GIVEN** December expenses of `780.00` in Vivienda, `285.00` in Préstamos, `214.30` in Supermercado, `131.20` in Ocio and three more entries adding up to `201.90`
- **WHEN** the widget is shown for December
- **THEN** it lists those four in that order with `48,4 %`, `17,7 %`, `13,3 %` and `8,1 %`
- **AND** it says "y 3 más · 201,90 €"

#### Scenario: No expenses
- **GIVEN** a month without completed expenses
- **WHEN** the widget is shown
- **THEN** it says there are no expenses in the month

### Requirement: Latest movements
The Latest movements widget SHALL show how many movements the selected month has, by kind, and its five most recent ones grouped by day. Each row opens that movement in the Movements page. The widget MUST NOT paginate, search or open a dialog.

#### Scenario: Five rows
- **GIVEN** a month with twenty movements
- **WHEN** the widget is shown
- **THEN** it shows "20 movimientos", the count of each kind and the five most recent

#### Scenario: Row opens the movement
- **WHEN** the user follows a row
- **THEN** the Movements page opens with that movement selected

### Requirement: Layout and its persistence
The dashboard SHALL keep the user's widget order, sizes and removed widgets in the browser. The default layout shows the nine widgets. A layout saved before the new widgets existed MUST gain them once, without changing the order or sizes the user had.

#### Scenario: Saved layout gains the new widgets
- **GIVEN** a layout saved with the previous six widgets in a custom order
- **WHEN** the dashboard is opened
- **THEN** the six keep their order and Fixed incomes, Debts and Spending by category are added

#### Scenario: Removed stays removed
- **GIVEN** the user removed the Debts widget with the new version
- **WHEN** the dashboard is opened again
- **THEN** the Debts widget is not shown
