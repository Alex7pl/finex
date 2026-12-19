## Purpose

Lets a user define spending caps and savings goals as a single kind of budget and see their progress, which is derived from the movement lines linked to them.

## ADDED Requirements

### Requirement: One budget resource for caps and goals
The system SHALL expose spending caps and savings goals through the same budget resource. Every budget MUST have a name, a `direction` of `spending` or `saving`, and a positive `limit`. The system MUST NOT expose a separate savings resource or accept a stored current amount.

#### Scenario: Create a savings goal
- **GIVEN** an authenticated user
- **WHEN** they create a budget with direction `saving`, limit `2500.00` and no period
- **THEN** the budget is stored and returned with direction `saving`, limit `2500.00`, an empty period and progress `0`

#### Scenario: Reject a stored amount
- **GIVEN** an authenticated user
- **WHEN** they create or update a budget sending a current amount, a category or an account
- **THEN** the request is rejected as invalid

#### Scenario: Filter by direction
- **GIVEN** a user with two caps and one goal
- **WHEN** they list budgets asking for direction `saving`
- **THEN** only the goal is returned

### Requirement: Optional period
A budget SHALL have an optional `period` of `monthly`, `quarterly` or `yearly`. A budget with a period MUST count only lines of movements dated inside the calendar period (Europe/Madrid) that contains the requested month. A budget without a period MUST count lines of every date.

#### Scenario: Monthly cap resets
- **GIVEN** a monthly cap with a linked completed expense line of `80.00` dated in March
- **WHEN** budgets are listed for April
- **THEN** the cap shows `0.00` spent

#### Scenario: Quarterly cap spans three months
- **GIVEN** a quarterly cap with a linked completed expense line of `80.00` dated in January
- **WHEN** budgets are listed for March
- **THEN** the cap shows `80.00` spent

#### Scenario: Goal without period never resets
- **GIVEN** a goal without a period and a linked completed income line of `300.00` dated last year
- **WHEN** budgets are listed for the current month
- **THEN** the goal shows `300.00` reached

### Requirement: Progress from linked lines
Budget progress MUST be computed only from movement lines linked to that budget, and MUST NOT depend on the movement's category. For a `spending` budget the amount used is the sum of linked expense lines. For a `saving` budget the amount reached is the sum of linked income and transfer-destination lines minus linked expense lines. Completed and pending lines MUST be reported separately, and only completed lines count towards progress.

#### Scenario: Category is ignored
- **GIVEN** a cap named "Comida" and a completed expense categorised as "Supermercado" with no line linked to the cap
- **WHEN** budgets are listed
- **THEN** the cap shows `0.00` spent

#### Scenario: Pending line does not count yet
- **GIVEN** a cap with one linked pending expense line of `40.00`
- **WHEN** budgets are listed
- **THEN** the cap shows `0.00` spent and `40.00` pending

#### Scenario: Spending from a goal
- **GIVEN** a goal with a linked completed transfer-destination line of `500.00` and a linked completed expense line of `120.00`
- **WHEN** budgets are listed
- **THEN** the goal shows `380.00` reached

### Requirement: Existing data is carried over
Migrating to the merged model MUST keep every existing budget as a monthly `spending` budget and every existing savings goal with a positive target as a `saving` budget without period. Existing expense lines whose movement category matched a budget's category MUST be linked to that budget so its figures do not drop to zero.

#### Scenario: Budget keeps its history
- **GIVEN** a budget tied to category "Ocio" and completed expenses of `60.00` in that category this month, before migrating
- **WHEN** the migration has run and budgets are listed for this month
- **THEN** the budget is monthly, direction `spending`, and shows `60.00` spent
