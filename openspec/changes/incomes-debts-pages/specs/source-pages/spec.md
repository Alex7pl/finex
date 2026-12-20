## Purpose

Gives the web a page for fixed incomes and a page for debts where the user sees what comes in and what is owed each month, and manages them: create, edit, pause, delete, register a payment and settle a pending one.

## ADDED Requirements

### Requirement: Pages and navigation
The web SHALL offer a Fixed incomes page and a Debts page to a signed-in user, each listing only its own kind. The navigation SHALL have an entry for each, marked as current on its page. Both pages always describe the current month.

#### Scenario: Fixed incomes page
- **GIVEN** a user with two incomes and three debts
- **WHEN** they open the Fixed incomes page
- **THEN** they see the two incomes and none of the debts, and "Ingresos fijos" is the current navigation entry

#### Scenario: Debts page
- **WHEN** that user opens the Debts page
- **THEN** they see the three debts and "Deudas" is the current navigation entry

### Requirement: Summary of the page
Each page SHALL open with a summary of all its items, whatever filter is applied. Fixed incomes: the monthly sum of the active incomes, what has been settled this month, what is still to come this month, and what remains each month after the quotas of the active, unsettled debts. Debts: the sum still owed by debts with a capital, the monthly sum of quotas, what has been paid this month, the latest projected end month and the share of the fixed incomes that the quotas take. A paused item and a settled debt MUST NOT count in the monthly sums.

#### Scenario: Incomes summary
- **GIVEN** active incomes of `2140.00` and `650.00`, a paused one of `300.00`, and active debts with quotas adding up to `1936.30`
- **WHEN** the Fixed incomes page is shown
- **THEN** the monthly sum is `2790.00` and the amount left after quotas is `853.70`

#### Scenario: Debts summary
- **GIVEN** debts owing `6936.00` and `125.00`, an open-ended one and a settled one
- **WHEN** the Debts page is shown
- **THEN** the sum still owed is `7061.00`

### Requirement: Shelf of items
Each page SHALL show every item as a card with its name, a status in words, its amounts and an orb. An income's orb is full when this month's payment is settled and empty otherwise; an open-ended debt behaves the same with its quota. The orb of a debt with a capital shows the share still owed, so it drains as the debt is repaid. Status MUST be conveyed in words, not by colour alone: for an income, settled, pending or not yet registered this month, or paused; for a debt, up to date, quota to pay, quota pending, not yet due, settled, paused, and past its deadline when its projected end is later than its deadline. The user can filter the shelf by status, and the filter is kept in the address.

#### Scenario: Income not yet registered
- **GIVEN** an active income with nothing registered this month
- **WHEN** its card is shown
- **THEN** its status says it is not registered yet and its orb is empty

#### Scenario: Pending income
- **GIVEN** an active income whose movement of this month is pending
- **WHEN** its card is shown
- **THEN** its status says it is pending and its orb is not full

#### Scenario: Debt with a rate
- **GIVEN** an installment debt with a capital of `148000.00` and `123197.19` outstanding
- **WHEN** its card is shown
- **THEN** it shows the outstanding capital and the share already repaid, and its orb is about five sixths full

#### Scenario: Debt past its deadline
- **GIVEN** an installment debt whose projected end month is later than its deadline
- **WHEN** its card is shown
- **THEN** its status says it is past its deadline

#### Scenario: Filter
- **GIVEN** four debts, one of them settled
- **WHEN** the user filters by settled
- **THEN** only that debt has a card and the summary still counts all four

#### Scenario: Empty page
- **GIVEN** a user with no incomes
- **WHEN** they open the Fixed incomes page
- **THEN** they see a zero summary, a message inviting them to add the first one and the action to create it

### Requirement: Detail of the selected item
Selecting a card SHALL show its detail under the shelf, and the selection is kept in the address so it survives a reload. When nothing is selected, or the selected item is filtered out, the first visible item is selected. The detail shows the item's account, category and stored fields, its latest movements with their state, and a link to all of them in Movements. For an income or an open-ended debt it shows the amount moved in each of the last twelve months against the expected amount, the year's total, the monthly average, what is pending and its weight on the fixed incomes. For an installment debt it shows how the outstanding amount evolved and its projection to zero with the deadline marked, the quota, the installments left, the projected end against the deadline, and the capital and interest it adds up to. For a debt at maturity it shows what is due, when, and how much to set aside each month to reach it.

#### Scenario: Selection survives a reload
- **GIVEN** the Debts page with the second debt selected
- **WHEN** the page is reloaded
- **THEN** the second debt is still selected and its detail is shown

#### Scenario: Month above the expected amount
- **GIVEN** an income of `2140.00` whose July movement was `3980.00`
- **WHEN** its detail is shown
- **THEN** July reads `3980.00`, above the expected line, and the monthly average is above `2140.00`

#### Scenario: Installment debt with a rate
- **GIVEN** a debt at a rate of `2.9` with a quota of `742.30` whose next quota carries `297.73` of interest
- **WHEN** its detail is shown
- **THEN** it says how much of the next quota is interest and how much lowers the capital, the installments left and the projected end month

#### Scenario: Debt at maturity
- **GIVEN** a debt at maturity owing `6367.25` and due in 19 months
- **WHEN** its detail is shown
- **THEN** it shows `6367.25`, its due month, and `335.12` to set aside each month

#### Scenario: No movements yet
- **GIVEN** an item with no movements
- **WHEN** its detail is shown
- **THEN** it says nothing has been registered yet instead of an empty chart or list

### Requirement: Create and edit
The user SHALL be able to create and edit an item from its page. An income asks for a name, a monthly amount, an account and an optional category. A debt also asks how it is paid — installments, one payment at maturity, or open-ended — and, unless open-ended, its capital, how its interest is known (a rate, a known total amount, or none) and a deadline, which is mandatory and in the future for a debt at maturity. Before saving, the form MUST preview the total to repay, the interest it includes, the number of installments and the end month, and warn when that end is later than the deadline. Invalid input MUST be explained next to the form and leave everything unchanged. After creating, the new item is selected.

#### Scenario: Preview of a loan
- **GIVEN** the new debt form with a capital of `9000.00`, a rate of `6.5`, a quota of `310.00` and a deadline in June 2029, in December 2026
- **WHEN** the user has filled it in
- **THEN** the form says it repays `9818.52`, of which `818.52` is interest, in 32 installments ending in July 2029, after the deadline

#### Scenario: Quota too low
- **GIVEN** the new debt form with a capital of `10000.00` and a rate of `6`
- **WHEN** the user submits a quota of `50.00`
- **THEN** the form explains the quota does not cover the first month's interest and nothing is created

#### Scenario: Debt at maturity needs a date
- **WHEN** the user submits a debt at maturity without a due date
- **THEN** the form asks for a future date and nothing is created

#### Scenario: Editing the rate
- **GIVEN** an installment debt with a rate
- **WHEN** the user changes the rate and saves
- **THEN** the outstanding capital is unchanged and the installments left and the end month are recalculated

#### Scenario: Cancel
- **WHEN** the user closes the form without saving
- **THEN** nothing changes

### Requirement: Pause, resume and delete
The user SHALL be able to pause and resume an item; a paused item stays on the page, marked as paused, does not count in the monthly sums and cannot register payments. The user SHALL be able to delete an item after a confirmation that names it, says its movements are kept in Movements without the link, and offers pausing instead.

#### Scenario: Pause
- **GIVEN** an active income of `650.00`
- **WHEN** the user pauses it
- **THEN** it is shown as paused, the monthly sum drops by `650.00` and the action to register a payment is gone

#### Scenario: Delete keeps the movements
- **GIVEN** a debt with twelve movements
- **WHEN** the user deletes it and confirms
- **THEN** it disappears from the page and its twelve movements remain in Movements without a link to it

#### Scenario: Pause instead
- **GIVEN** the delete confirmation of an active item
- **WHEN** the user chooses to pause instead
- **THEN** the item is paused and not deleted

### Requirement: Register and settle payments
From the detail of an active item the user SHALL be able to register this month's payment: the amount is prefilled with the amount or quota (or with what is left when that is less) and can be changed, and the user chooses whether it is settled or pending, the account and an optional note. A pending payment can be settled from the detail's main action or from its row. A payment above what settles the debt MUST be refused with an explanation. For an installment debt with a rate, typing more than the quota MUST preview the interest saved and the months cut. Each page SHALL offer one action that registers, as settled, the usual payment of every active item with nothing registered this month, and tells the user if any of them failed.

#### Scenario: Register a pending income
- **GIVEN** an income of `2140.00` not registered this month
- **WHEN** the user registers it as pending
- **THEN** its status says it is pending and a movement of `2140.00` appears in its list with the action to settle it

#### Scenario: Settle from the row
- **GIVEN** a pending movement in an item's list
- **WHEN** the user settles it
- **THEN** it is shown as settled and the orb and the summary update

#### Scenario: Last installment
- **GIVEN** a debt with a quota of `125.00` and `80.00` left to register
- **WHEN** the user opens the payment form
- **THEN** the amount is prefilled with `80.00`

#### Scenario: Above what is owed
- **GIVEN** a debt that `301.50` settles
- **WHEN** the user submits a payment of `400.00`
- **THEN** the form explains it exceeds what is left and nothing is registered

#### Scenario: Early repayment preview
- **GIVEN** an installment debt with a rate whose quota of this month is already paid
- **WHEN** the user types an extra payment of `2000.00`
- **THEN** the form says how much interest it saves and how many months it cuts

#### Scenario: Register the whole month
- **GIVEN** two active incomes not registered this month and one already settled
- **WHEN** the user registers the whole month
- **THEN** the two get a settled movement of their amount and the third is left as it was

#### Scenario: One of them fails
- **GIVEN** the whole-month action over two items, one of which the API refuses
- **WHEN** it finishes
- **THEN** the other one is registered and the user is told which one could not be
