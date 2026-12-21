## Purpose

Lets a client show where the money of a period went: completed expenses grouped by category, consistent with the expense total of the same period.

## ADDED Requirements

### Requirement: Balance history reports expenses by category
The balance history of a period SHALL include the completed expenses of that period grouped by category. Each entry carries the category's id, name, colour and emoji, the amount spent and the number of movements. Expenses without a category, or whose category is not the user's, MUST be grouped in one entry with a null category. Entries are ordered by amount, largest first. The amounts MUST add up to the period's expense total. Pending lines, incomes and transfers MUST NOT count. When the history is requested for one account, only lines on that account count.

#### Scenario: Grouped and ordered
- **GIVEN** completed expenses in October of `60.00` in category Food and `25.00` and `15.00` in category Leisure
- **WHEN** the balance history of October is requested
- **THEN** the expenses by category are Food `60.00` with 1 movement and Leisure `40.00` with 2 movements, in that order
- **AND** they add up to the period's expenses, `100.00`

#### Scenario: Without category
- **GIVEN** a completed expense of `12.00` with no category
- **WHEN** the balance history of its period is requested
- **THEN** one entry has a null category id and name, and an amount of `12.00`

#### Scenario: Pending lines do not count
- **GIVEN** an expense in Food with a completed line of `60.00` and a pending line of `40.00`
- **WHEN** the balance history of its period is requested
- **THEN** Food amounts to `60.00`

#### Scenario: Outside the period
- **GIVEN** a completed expense dated before the start of the requested period
- **WHEN** the balance history is requested
- **THEN** that expense is in no entry

#### Scenario: One account
- **GIVEN** a completed expense in Food split as `30.00` on account A and `20.00` on account B
- **WHEN** the balance history is requested for account A
- **THEN** Food amounts to `30.00`

#### Scenario: No expenses
- **WHEN** the balance history is requested for a period without completed expenses
- **THEN** the expenses by category are an empty list
