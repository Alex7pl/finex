## Purpose

Lets a client show how a spending budget or savings goal evolved over time: the dated amounts inside its current period, how its previous periods closed, and where the current period starts and ends.

## ADDED Requirements

### Requirement: Budgets report the bounds of their period
Every returned budget SHALL include `period_start` and `period_end`: the first and last calendar day, in Europe/Madrid, of the period that contains the requested month. Both MUST be null for a budget without a period. The bounds MUST describe the same window used to compute the budget's progress.

#### Scenario: Monthly budget
- **GIVEN** a monthly budget
- **WHEN** it is requested for month `2026-12`
- **THEN** `period_start` is `2026-12-01` and `period_end` is `2026-12-31`

#### Scenario: Quarterly budget
- **GIVEN** a quarterly budget
- **WHEN** it is requested for month `2026-11`
- **THEN** `period_start` is `2026-10-01` and `period_end` is `2026-12-31`

#### Scenario: Budget that never resets
- **GIVEN** a goal without a period
- **WHEN** it is requested
- **THEN** `period_start` and `period_end` are null

### Requirement: History of a budget
The system SHALL return the history of one budget owned by the user, built only from completed lines linked to it. Amounts MUST use the same sign as the budget's `current`: what was spent for a `spending` budget, what was reached for a `saving` one. The history MUST be a list of points, each with a date and the net amount of that date, ordered oldest first, containing only dates that have linked lines. Dates MUST be bucketed in Europe/Madrid. The sum of the points MUST equal the budget's `current` for the same month.

#### Scenario: Points add up to the current amount
- **GIVEN** a monthly cap with completed linked expenses of `20.00` on 3 December and `30.00` on 10 December
- **WHEN** its history is requested for `2026-12`
- **THEN** it has two points, `2026-12-03` with `20.00` and `2026-12-10` with `30.00`, and the budget's `current` is `50.00`

#### Scenario: Pending lines are left out
- **GIVEN** a budget whose only linked line is pending
- **WHEN** its history is requested
- **THEN** it has no points

#### Scenario: Mixed lines on a goal
- **GIVEN** a goal with a linked income of `100.00` and a linked expense of `40.00` on the same date
- **WHEN** its history is requested
- **THEN** that date's point is `60.00`

#### Scenario: Late-night line lands on the Madrid date
- **GIVEN** a linked line created at `2026-12-31T23:30:00Z`
- **WHEN** the history is requested for `2027-01`
- **THEN** the line is counted on `2027-01-01`

### Requirement: History granularity follows the period
For a budget with a period, points SHALL be one per day and limited to the period that contains the requested month. For a budget without a period, points SHALL be one per month and cover every linked line from the first one. The response MUST state which granularity it uses.

#### Scenario: Periodic budget is daily and windowed
- **GIVEN** a monthly cap with linked expenses in November and December
- **WHEN** its history is requested for `2026-12`
- **THEN** the points are daily and only December dates appear

#### Scenario: Goal without period is monthly and complete
- **GIVEN** a goal without a period with linked income in March, April and December 2026
- **WHEN** its history is requested
- **THEN** it has three monthly points, `2026-03`, `2026-04` and `2026-12`

### Requirement: Previous periods
For a budget with a period, the history SHALL include the periods immediately before the current one, oldest first, each with its start, end and total amount. The number of periods MUST default to 6 and MUST be selectable from 0 to 24. A previous period without linked lines MUST be returned with a total of `0.00`. A budget without a period MUST return no previous periods.

#### Scenario: Six previous months
- **GIVEN** a monthly cap
- **WHEN** its history is requested for `2026-12` without choosing a count
- **THEN** it returns the six periods from June to November 2026 with their totals

#### Scenario: Empty previous period
- **GIVEN** a monthly cap with no linked lines in September
- **WHEN** its history is requested for `2026-12`
- **THEN** the September period is present with a total of `0.00`

#### Scenario: Count out of range
- **WHEN** a history is requested with 25 previous periods
- **THEN** the request is rejected as invalid

### Requirement: History is private and validated
The history MUST be returned only for a budget owned by the authenticated user. An unknown budget and a budget of another user MUST be indistinguishable. A malformed month or an unknown query parameter MUST be rejected as invalid.

#### Scenario: Budget of another user
- **WHEN** a user requests the history of a budget they do not own
- **THEN** the response is "budget not found"

#### Scenario: Malformed month
- **WHEN** a history is requested for month `2026-13`
- **THEN** the request is rejected as invalid
