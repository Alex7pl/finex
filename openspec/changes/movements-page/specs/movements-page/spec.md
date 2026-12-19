## Purpose

Gives the user a Movements page in the web app to review, filter, create and settle their movements, following the "FineX · Movimientos v2" design.

## ADDED Requirements

### Requirement: Movements route
The web app SHALL serve a Movements page at `/movements` for authenticated users, reachable from the "Movimientos" entry of the navigation.

#### Scenario: Open from navigation
- **GIVEN** an authenticated user on the dashboard
- **WHEN** they choose "Movimientos" in the navigation
- **THEN** the Movements page opens

#### Scenario: Not signed in
- **WHEN** a visitor without a session opens `/movements`
- **THEN** they are sent to sign in, as on the other private pages

### Requirement: Summary and list
The page SHALL show the totals of the filtered movements (income, expense, net, moved between own accounts) and the movements grouped by day. Each row MUST show the concept, where the money came from and went to, the amount with its sign, and one balance. Income, expense and transfer amounts MUST be distinguishable by sign and by colour. The list header MUST say which balance is shown: all accounts, one named account, or the chosen accounts.

#### Scenario: Balance label without account filter
- **WHEN** the page is opened without an account filter
- **THEN** the list header reads "Saldo total de tus cuentas"

#### Scenario: Balance label with one account
- **WHEN** the page is filtered by the account "Ahorros"
- **THEN** the list header reads "Saldo de Ahorros"

#### Scenario: No movements match
- **WHEN** no movement matches the filters
- **THEN** the page says so and offers to clear the filters

### Requirement: Filters live in the address
Search, period, sort, kind, accounts, budget or goal, category, state and amount range SHALL be filters of the page, and the active filters MUST be reflected in the page address so that reloading or sharing the address shows the same list.

#### Scenario: Reload keeps filters
- **GIVEN** the list filtered by kind "Gasto" and account "Principal"
- **WHEN** the page is reloaded
- **THEN** the same filters and list are shown

#### Scenario: More results
- **GIVEN** more movements match than fit on one page
- **WHEN** the user asks for the next page
- **THEN** the next movements are shown and the summary does not change

### Requirement: Movement detail
Selecting a movement SHALL show its detail: origin and destination, how it is split into lines (account, amount, budget or goal, state), each affected account's balance before and after, its category and its state. From the detail the user MUST be able to mark a pending line as completed, change the category, and filter the list by one of its accounts.

#### Scenario: Accept a pending line
- **GIVEN** the detail of an expense with a pending line
- **WHEN** the user marks that line as paid
- **THEN** the line shows as completed and the balances and totals on the page are updated

#### Scenario: Change category
- **GIVEN** the detail of an expense
- **WHEN** the user picks another category
- **THEN** the movement shows the new category

### Requirement: New movement
The page SHALL let the user create an expense, an income or a transfer with a total amount, a concept and one or more lines. Each line has an account, an amount, an optional budget or goal and, except for transfers, a pending mark. The last line MUST take the remaining amount automatically. Transfers MUST ask for exactly one origin account. Saving MUST be unavailable until the lines add up to the total. The form MUST NOT ask for a debt or income source.

#### Scenario: Expense in two lines
- **WHEN** the user enters an expense of `100,00 €`, a first line of `70,00 €` and adds a second line
- **THEN** the second line shows `30,00 €` and the movement can be saved

#### Scenario: Budget choices depend on the type
- **WHEN** the user is creating an income
- **THEN** the line's budget choices list only goals

#### Scenario: Transfer to two accounts
- **WHEN** the user creates a transfer from one account with two destination lines
- **THEN** the transfer is saved and appears in the list with both destinations

#### Scenario: Server rejects the movement
- **WHEN** saving fails
- **THEN** the dialog stays open with what the user typed and shows the reason

### Requirement: Category search and create
Wherever a category is chosen on this page, the control SHALL be a single dropdown with a search box at its top. When the typed text matches no existing category exactly, the control MUST offer to create it, and the new category MUST be selected once created. Transfers MUST NOT ask for a category.

#### Scenario: Create while choosing
- **GIVEN** no category named "Mascotas"
- **WHEN** the user types "Mascotas" in the category dropdown and chooses to create it
- **THEN** the category is created and selected

#### Scenario: Search ignores accents
- **GIVEN** a category "Nómina"
- **WHEN** the user types "nomina"
- **THEN** "Nómina" is offered and creating a new one is not
