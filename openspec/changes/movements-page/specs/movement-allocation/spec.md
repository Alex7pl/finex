## Purpose

Lets a user record a movement split across several accounts, count each line towards a budget or goal, and confirm lines that were left pending.

## ADDED Requirements

### Requirement: Lines can be linked to a budget
Each line of a movement SHALL accept an optional budget. The budget MUST belong to the user. Expense lines MAY link to a `spending` or a `saving` budget; income lines and transfer destination lines MAY link only to a `saving` budget. A line without a budget MUST be valid. Each returned line MUST include its budget id and name when linked.

#### Scenario: Expense split across two budgets
- **GIVEN** a user with caps "Comida" and "Ocio"
- **WHEN** they create an expense of `100.00` with a line of `70.00` linked to "Comida" and a line of `30.00` linked to "Ocio"
- **THEN** the movement is created and each line is returned with its budget

#### Scenario: Income linked to a cap is rejected
- **GIVEN** a user with a cap "Comida"
- **WHEN** they create an income with a line linked to "Comida"
- **THEN** the request is rejected as invalid

#### Scenario: Budget of another user is rejected
- **WHEN** a user creates a movement with a line linked to a budget they do not own
- **THEN** the request is rejected as invalid

#### Scenario: Deleting a budget keeps the movement
- **GIVEN** a movement with a line linked to a budget
- **WHEN** the budget is deleted
- **THEN** the movement and its line remain, with no budget

### Requirement: Movements created without a source
Movements created through the general create endpoint MUST NOT carry a debt or income source.

#### Scenario: Source fields are rejected
- **WHEN** a user creates a movement sending a debt or income id
- **THEN** the request is rejected as invalid

### Requirement: Transfers with one origin and several destinations
A transfer SHALL have exactly one origin account and one or more destination lines whose amounts add up to the transfer amount. Destination accounts MUST belong to the user, MUST differ from the origin and MUST NOT repeat. Transfer lines MUST always be completed.

#### Scenario: Transfer to two accounts
- **GIVEN** accounts "Principal", "Ahorros" and "Viajes"
- **WHEN** the user transfers `500.00` from "Principal" with lines of `300.00` to "Ahorros" and `200.00` to "Viajes"
- **THEN** "Principal" decreases by `500.00`, "Ahorros" increases by `300.00` and "Viajes" increases by `200.00`

#### Scenario: Destination equals origin
- **WHEN** a transfer has a destination line on its origin account
- **THEN** the request is rejected as invalid

#### Scenario: Lines do not add up
- **WHEN** a transfer of `500.00` has destination lines adding up to `450.00`
- **THEN** the request is rejected as invalid

### Requirement: Settling keeps the budget link
Settling the lines of a movement SHALL accept the budget of each line, and a line that is only changing state MUST keep its budget.

#### Scenario: Accept a pending line
- **GIVEN** an expense with a pending line of `40.00` linked to "Ocio"
- **WHEN** the user settles the movement marking that line completed with the same budget
- **THEN** the line is completed, still linked to "Ocio", and "Ocio" shows `40.00` more spent
