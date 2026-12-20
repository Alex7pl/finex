## Purpose

Lets a client tell whether a fixed income or a debt has already moved in a given month, and show how much it moved in each month of its life.

## ADDED Requirements

### Requirement: Sources report what they moved in a month
Every returned fixed income and debt SHALL include, for a requested month, the amount registered and the amount settled by movements dated in that month in Europe/Madrid. The month is given as `YYYY-MM` and defaults to the current month. A malformed month MUST be rejected as invalid. The lifetime figures (registered, settled, pending, movement count) are unchanged by the requested month.

#### Scenario: Settled this month
- **GIVEN** an income of `2140.00` with one settled movement of `2140.00` dated 28 December 2026
- **WHEN** the incomes are requested for `2026-12`
- **THEN** its registered and settled amounts for the month are both `2140.00`

#### Scenario: Registered but pending
- **GIVEN** an income whose only December movement is pending
- **WHEN** the incomes are requested for `2026-12`
- **THEN** its registered amount for the month equals the movement and its settled amount for the month is `0.00`

#### Scenario: Nothing this month
- **GIVEN** a debt whose last movement is dated in November
- **WHEN** the debts are requested for `2026-12`
- **THEN** both amounts for the month are `0.00` and its lifetime figures still count the November movement

#### Scenario: Late-night movement
- **GIVEN** a movement dated 31 December 2026 at 23:30 UTC, which is 1 January 2027 in Madrid
- **WHEN** the sources are requested for `2026-12`
- **THEN** that movement does not count for the month

#### Scenario: Malformed month
- **WHEN** the sources are requested for month `2026-13`
- **THEN** the request is rejected as invalid

### Requirement: Monthly history of a source
The system SHALL return the history of one fixed income or debt owned by the user: one point per calendar month (Europe/Madrid) in which it has movements, oldest first, each with the amount registered, the amount settled and the interest part of that month's movements (zero when they have none). Months without movements MUST be absent. The registered amounts MUST add up to the source's lifetime registered amount, and the settled amounts to its lifetime settled amount.

#### Scenario: Points add up
- **GIVEN** an income with settled movements of `2140.00` in October and `3980.00` in November, and a pending one of `2140.00` in December
- **WHEN** its history is requested
- **THEN** it has three points, for `2026-10`, `2026-11` and `2026-12`
- **AND** the December point has `2140.00` registered and `0.00` settled
- **AND** the registered amounts add up to `8260.00`, the source's lifetime registered amount

#### Scenario: Interest by month
- **GIVEN** a debt with a rate whose December movements are a quota with an interest part of `50.00` and an extra payment with an interest part of `0.00`
- **WHEN** its history is requested
- **THEN** the December point has an interest of `50.00`

#### Scenario: No movements
- **GIVEN** a source that has never moved
- **WHEN** its history is requested
- **THEN** it has no points

#### Scenario: Someone else's source
- **WHEN** the history of a source owned by another user is requested
- **THEN** it is reported as not found

#### Scenario: Wrong kind
- **WHEN** the history of an income is requested through the debts path
- **THEN** it is reported as not found
