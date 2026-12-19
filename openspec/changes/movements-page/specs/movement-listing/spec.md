## Purpose

Lets a user browse their movements with filters and see, for the same filtered set, the totals and the balance their accounts had after each movement.

## ADDED Requirements

### Requirement: Totals for the whole filtered set
The movement list SHALL return a summary computed over every movement matching the filters, not only the returned page: total income, total expense, their net, the amount moved between the user's own accounts, and the number of movements of each kind.

#### Scenario: Summary ignores pagination
- **GIVEN** 60 movements match the filters and the page size is 25
- **WHEN** the first page is requested
- **THEN** 25 items are returned and the summary covers the 60 movements

#### Scenario: Internal transfers are not income or expense
- **GIVEN** the only matching movement is a transfer of `300.00` between two of the user's accounts
- **WHEN** the list is requested
- **THEN** income and expense are `0.00` and the moved amount is `300.00`

### Requirement: Running balance for the accounts in scope
Each listed movement SHALL include one balance: the sum of the balances of the accounts in scope right after that movement. The scope is the accounts in the account filter, or all the user's accounts when no account filter is set. Only completed lines change the balance. The balance MUST be independent of the other filters and of the sort order.

#### Scenario: No account filter
- **GIVEN** accounts with balances `1000.00` and `500.00` and then a completed expense of `100.00`
- **WHEN** the list is requested without an account filter
- **THEN** that expense shows a balance of `1400.00`

#### Scenario: Internal transfer without filter
- **GIVEN** a transfer between two of the user's accounts
- **WHEN** the list is requested without an account filter
- **THEN** the transfer shows the same balance as the movement before it

#### Scenario: One account filtered
- **GIVEN** a transfer of `300.00` from "Principal" to "Ahorros", which held `500.00`
- **WHEN** the list is requested filtered by "Ahorros"
- **THEN** the transfer shows a balance of `800.00`

#### Scenario: Pending movement
- **GIVEN** a movement whose lines are all pending
- **WHEN** the list is requested
- **THEN** it shows the same balance as the movement before it

#### Scenario: Other filters do not change the balance
- **GIVEN** a list filtered by a search text
- **WHEN** the same movement is requested without the search text
- **THEN** its balance is the same

### Requirement: Wider filters
Search SHALL match the movement description and the names of its accounts, category, linked budgets and source, ignoring case and accents. The state filter SHALL accept several states. The list SHALL accept a budget filter that returns movements with at least one line linked to that budget.

#### Scenario: Search by account name
- **GIVEN** a movement with description "Bizum" on account "Ahorros"
- **WHEN** the list is searched for "ahorr"
- **THEN** the movement is returned

#### Scenario: Search without accents
- **GIVEN** a movement categorised as "Nómina"
- **WHEN** the list is searched for "nomina"
- **THEN** the movement is returned

#### Scenario: Several states
- **WHEN** the list is requested with states `Pending` and `Mixed`
- **THEN** movements in either state are returned and completed movements are not

#### Scenario: Filter by budget
- **GIVEN** an expense with one line linked to "Comida" and one line without budget
- **WHEN** the list is filtered by "Comida"
- **THEN** the expense is returned

### Requirement: Source embedded in each movement
Each movement that comes from a debt or an income SHALL include that source's kind, id and name. Movements without a source MUST return an empty source.

#### Scenario: Movement from an income
- **GIVEN** a movement accrued from the income "Nómina"
- **WHEN** the list is requested
- **THEN** the movement includes the source kind `income` and the name "Nómina"

### Requirement: Per-account balance in the detail
The detail of a movement SHALL include, for each account it affects (origin included), the balance before and after the movement and the amount still pending on that account.

#### Scenario: Transfer detail
- **GIVEN** a transfer of `300.00` from "Principal" (holding `1000.00`) to "Ahorros" (holding `500.00`)
- **WHEN** its detail is requested
- **THEN** "Principal" shows `1000.00` before and `700.00` after, and "Ahorros" shows `500.00` before and `800.00` after

#### Scenario: Partly pending expense
- **GIVEN** an expense with a completed line of `60.00` and a pending line of `40.00` on the same account holding `200.00`
- **WHEN** its detail is requested
- **THEN** the account shows `200.00` before, `140.00` after and `40.00` pending
