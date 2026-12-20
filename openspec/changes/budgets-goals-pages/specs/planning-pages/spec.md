## Purpose

Gives the user a Goals page and a Budgets page in the web app where they can see every savings goal or spending budget at a glance, inspect how one evolved, create and delete them, and start a movement linked to one.

## ADDED Requirements

### Requirement: Two pages, one per direction
The web app SHALL serve a Goals page at `/goals` listing the user's `saving` budgets and a Budgets page at `/budgets` listing their `spending` budgets, both for the current month and both behind authentication. The navigation entries "Objetivos" and "Presupuestos" MUST lead to them and MUST be marked as current on their page.

#### Scenario: Goals page lists only goals
- **GIVEN** a user with two goals and three spending budgets
- **WHEN** they open `/goals`
- **THEN** two cards are shown and the "Objetivos" navigation entry is marked as current

#### Scenario: Signed-out visitor
- **WHEN** a signed-out visitor opens `/budgets`
- **THEN** they are sent to sign in, as on the other private pages

### Requirement: Shelf of orbs
Each goal or budget SHALL be shown as a card with its name, a status, an orb and its amounts. A goal's orb MUST fill in proportion to the amount reached. A budget's orb MUST drain: its level is the share of the limit still available, and it MUST show a mark at the level expected for today when the budget has a period. A budget at 80 % or more of its limit MUST be shown as near its limit and one above its limit as exceeded, and neither state may rely on colour alone. When a goal or budget has pending amounts, the card MUST say how much is pending; pending amounts MUST NOT move the orb.

#### Scenario: Goal card
- **GIVEN** a goal of `10000.00` with `4210.00` reached
- **WHEN** the Goals page is shown
- **THEN** its card shows `4210,00 €`, "de 10.000,00 € · 42,1 %", "Faltan 5790,00 €" and an orb filled to 42 %

#### Scenario: Budget card drains
- **GIVEN** a monthly cap of `420.00` with `314.72` spent
- **WHEN** the Budgets page is shown
- **THEN** its card shows `105,28 €` available and an orb at a quarter of its height

#### Scenario: Exceeded budget
- **GIVEN** a cap of `120.00` with `141.39` spent
- **WHEN** the Budgets page is shown
- **THEN** its card reads "Excedido", shows how much it is over, and its orb is empty

#### Scenario: Pending amount
- **GIVEN** a cap with `25.00` in pending linked lines
- **WHEN** the Budgets page is shown
- **THEN** its card includes "25,00 € pendientes" and the orb level is unchanged by it

### Requirement: Summary and status filters
Each page SHALL open with a summary of all its goals or budgets: on Goals, the total reached, the combined target and the overall progress; on Budgets, the total still available, the total budgeted and how many are at risk. Each page MUST offer status filters — Goals: all, in progress, completed; Budgets: all, under control, at risk — each showing how many match. Filters MUST NOT change the summary.

#### Scenario: Filtering completed goals
- **GIVEN** four goals, one of them completed
- **WHEN** the user picks "Completados"
- **THEN** one card is shown and the summary still totals the four goals

### Requirement: Detail of the selected one
Selecting a card SHALL show its detail on the same page without leaving it, and the selection MUST be part of the URL so that it survives a reload and can be shared. When nothing is selected, the first visible card MUST be selected. The detail MUST show the amounts and orb of the card, a chart of its evolution, its latest linked movements with a link to the full list in Movimientos filtered by it, and its pending amount when there is one. Each point of the chart MUST be reachable by keyboard and expose its date and amount as text.

#### Scenario: Selection survives a reload
- **GIVEN** the user selected the goal "Viaje a Japón"
- **WHEN** they reload the page
- **THEN** "Viaje a Japón" is still the selected card and its detail is shown

#### Scenario: Selected card hidden by a filter
- **GIVEN** an in-progress goal is selected
- **WHEN** the user picks "Completados"
- **THEN** the first completed goal becomes the selected one

#### Scenario: No movements yet
- **GIVEN** a goal with no linked lines
- **WHEN** it is selected
- **THEN** the chart area and the movements list each say there is nothing recorded yet

### Requirement: Goal evolution
For a goal without a period, the detail SHALL chart the accumulated amount month by month against the target, with a forecast drawn from the average monthly pace. It MUST show the average monthly pace, the best month, and the estimated month of arrival at that pace — or the month it was completed. It MUST show the 25, 50, 75 and 100 % milestones, each with the month it was reached or marked as pending, and the amount contributed in each of the latest months.

#### Scenario: Estimated arrival
- **GIVEN** a goal of `10000.00` with `4210.00` reached over ten months ending December 2026
- **WHEN** it is selected
- **THEN** the pace is `421 €/mes` and the estimated arrival is February 2028

#### Scenario: Completed goal
- **GIVEN** a goal whose target was reached in December 2026
- **WHEN** it is selected
- **THEN** no forecast is drawn, all four milestones show their month, and the detail states it was completed in December 2026

### Requirement: Budget evolution
For a budget with a period, the detail SHALL chart the accumulated spending day by day against the limit and against the ideal even pace, with a forecast to the end of the period at the current daily pace. It MUST show the amount available per remaining day, the difference from the ideal pace for today, and the forecast total at the end of the period, stating whether that forecast stays within the limit. It MUST show how the previous periods closed against the limit and how many of them exceeded it.

#### Scenario: Ahead of the ideal pace
- **GIVEN** a monthly cap of `420.00` with `314.72` spent on day 20 of 31
- **WHEN** it is selected
- **THEN** it shows `9,57 €` available per day, `+43,75 €` over the ideal pace and a forecast of `487,82 €` that would exceed the limit by `67,82 €`

#### Scenario: Previous periods
- **GIVEN** a monthly cap of `420.00` whose previous six months closed once above the limit
- **WHEN** it is selected
- **THEN** seven bars are shown with the limit marked, and the note says it was exceeded in 1 of the last 6 periods

### Requirement: Goals and budgets outside the usual shape
A spending budget without a period and a goal with a period SHALL still be listed and selectable. Their detail MUST show the chart and the latest movements, and MUST omit the figures that do not apply: no ideal pace, daily allowance or end-of-period forecast without a period; no milestones or estimated arrival with one.

#### Scenario: Cap that never resets
- **GIVEN** an existing spending budget without a period
- **WHEN** it is selected
- **THEN** its accumulated spending is charted against the limit and no pace, daily allowance or forecast is shown

### Requirement: Creating a goal or budget
Each page SHALL let the user create one from the header and from the last cell of the shelf. A goal MUST ask for a name and a target amount and MUST be created without a period. A budget MUST ask for a name, a limit and a period — monthly, quarterly or yearly — and MUST NOT offer "never". An empty name or an amount that is not greater than zero MUST be refused with a message next to the form. After creating, the new one MUST appear on the shelf and be selected.

#### Scenario: Creating a goal
- **WHEN** the user creates a goal "Coche" with target `8000`
- **THEN** a card "Coche" with `0,00 €` of `8000,00 €` appears and is selected

#### Scenario: Budget needs a period
- **WHEN** the user opens the new budget dialog
- **THEN** it offers monthly, quarterly and yearly, with monthly chosen, and no option to never reset

#### Scenario: Invalid amount
- **WHEN** the user submits a new goal with target `0`
- **THEN** nothing is created and the form explains the amount must be greater than zero

### Requirement: Deleting a goal or budget
The detail SHALL let the user delete the selected goal or budget after an explicit confirmation that names it and explains that its movements are kept without the link. After deleting, the card MUST disappear and another one, if any, MUST become selected.

#### Scenario: Confirmed deletion
- **GIVEN** a goal "Portátil nuevo" with linked movements
- **WHEN** the user deletes it and confirms
- **THEN** its card is gone and its movements remain in Movimientos without a goal

#### Scenario: Cancelled deletion
- **WHEN** the user opens the delete confirmation and cancels
- **THEN** nothing changes

### Requirement: Starting a linked movement
The detail SHALL offer "Aportar" on a goal and "Registrar gasto" on a budget. Either MUST open the same new-movement dialog used in Movimientos with the first line already linked to the selected goal or budget, as an income for a goal and as an expense for a budget; the user MUST remain free to change it. After the movement is saved, the card and the detail MUST reflect it without a manual reload.

#### Scenario: Contribution to a goal
- **GIVEN** the goal "Viaje a Japón" is selected
- **WHEN** the user presses "Aportar" and saves an income of `300.00`
- **THEN** the dialog opened with "Viaje a Japón" chosen on its line, and the card shows `300.00` more

### Requirement: Empty and narrow screens
With no goals or budgets, the page SHALL show the create cell and a sentence inviting to create the first one, and no detail. The pages MUST remain usable at phone width: cards reflow, the detail stacks below the shelf, and selecting a card brings the detail into view.

#### Scenario: First visit
- **GIVEN** a user without goals
- **WHEN** they open `/goals`
- **THEN** they see the create cell, a sentence inviting them to create one, and a summary of `0,00 €`
