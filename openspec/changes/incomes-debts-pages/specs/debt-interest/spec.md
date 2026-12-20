## Purpose

Lets a debt be described the way it is actually repaid: in installments or in one payment at maturity, with interest known as a rate, as a total amount or absent, and reports what is still owed and when it ends.

## ADDED Requirements

### Requirement: Payment form of a debt
A debt with a capital SHALL have a payment form, `installments` or `maturity`, defaulting to `installments`. An `installments` debt MUST have a positive monthly quota. A `maturity` debt MUST have a capital and a due date and MUST NOT have a quota; its `amount` is null. A debt without a capital is open-ended, MUST be `installments` and MUST NOT have a rate. Fixed incomes are unaffected.

#### Scenario: Debt created without a payment form
- **GIVEN** a debt created with a capital and a quota and no payment form
- **WHEN** it is read back
- **THEN** its payment form is `installments`

#### Scenario: Debt at maturity
- **GIVEN** a debt created as `maturity` with a capital of `6000.00` and a due date
- **WHEN** it is read back
- **THEN** its `amount` is null and its payment form is `maturity`

#### Scenario: Maturity without a due date
- **WHEN** a `maturity` debt is created without a due date
- **THEN** it is rejected as invalid and nothing is stored

#### Scenario: Maturity with a quota
- **WHEN** a `maturity` debt is created with a quota
- **THEN** it is rejected as invalid

### Requirement: Interest rate of a debt
A debt with a capital SHALL accept an optional annual nominal interest rate as a percentage greater than 0 and at most 100. A debt MUST NOT have both a rate and a total interest amount. An `installments` debt with a rate MUST be rejected when its quota does not exceed one month of interest on its capital, because it would never be repaid.

#### Scenario: Rate and interest amount together
- **WHEN** a debt is created with a rate of `6` and a total interest amount of `500.00`
- **THEN** it is rejected as invalid

#### Scenario: Quota that does not cover the interest
- **GIVEN** a capital of `10000.00` at a rate of `6`, whose first month of interest is `50.00`
- **WHEN** it is created with a quota of `50.00`
- **THEN** it is rejected as invalid

#### Scenario: Rate on an open-ended debt
- **WHEN** a debt without a capital is created with a rate
- **THEN** it is rejected as invalid

### Requirement: Interest part of each payment
When a payment is registered on an `installments` debt with a rate, the system SHALL record how much of it is interest: one month of interest on the outstanding capital at the current rate, rounded to the cent, for the first payment registered in a calendar month (Europe/Madrid), and zero for any further payment in that month. The interest part MUST NOT exceed the payment. The outstanding capital is the capital minus the capital part (payment minus interest part) of every registered payment, pending or settled. The movement MUST expose its interest part; it is null for every other movement.

#### Scenario: First payment
- **GIVEN** a debt with a capital of `10000.00`, a rate of `6` and a quota of `500.00`, with no payments
- **WHEN** its quota is registered
- **THEN** the movement's interest part is `50.00` and the outstanding capital is `9550.00`

#### Scenario: Payment in the following month
- **GIVEN** that debt after its first payment
- **WHEN** its quota is registered in the next calendar month
- **THEN** the interest part is `47.75` and the outstanding capital is `9097.75`

#### Scenario: Extra payment in the same month
- **GIVEN** that debt after its first payment, with `9550.00` outstanding
- **WHEN** a second payment of `1000.00` is registered in the same month
- **THEN** its interest part is `0.00` and the outstanding capital is `8550.00`

### Requirement: Changing the rate keeps past payments
Editing the rate of a debt MUST NOT change the interest part of payments already registered nor the outstanding capital. The new rate applies to payments registered afterwards and to every projected figure.

#### Scenario: Rate revised
- **GIVEN** a debt with `9097.75` outstanding after two payments at a rate of `6`
- **WHEN** its rate is changed to `3`
- **THEN** the outstanding capital is still `9097.75`
- **AND** the next payment registered in a new month has an interest part of `22.74`

### Requirement: A payment cannot exceed what settles the debt
The system SHALL reject a payment greater than the amount that settles the debt at that moment. For an `installments` debt with a rate that amount is the outstanding capital plus the interest of the current month if no payment has been registered in it. For every other debt with a capital it is the total to repay minus what is already registered. A payment equal to that amount settles the debt.

#### Scenario: Last installment with a rate
- **GIVEN** a debt at a rate of `6` with `300.00` outstanding and no payment this month
- **WHEN** a payment of `400.00` is registered
- **THEN** it is rejected as invalid

#### Scenario: Settling payment
- **GIVEN** that same debt
- **WHEN** a payment of `301.50` is registered
- **THEN** it is accepted and the outstanding capital is `0.00`

#### Scenario: Default amount of the last installment
- **GIVEN** that same debt with a quota of `500.00`
- **WHEN** a payment is registered without an amount
- **THEN** the movement's amount is `301.50`

### Requirement: Figures of an installment debt
Every returned `installments` debt with a capital SHALL report: the outstanding amount, the total to repay, the total interest, the installments left, the month of the last projected installment and the amount that settles it today. With a rate it SHALL also report the interest already paid and the interest part of the next quota, and the projection MUST repeat the quota month by month, charging each month's interest on what remains, until nothing is left; the last installment is whatever remains plus its interest. The projection starts in the requested month when no payment was registered in it, otherwise in the following month. Without a rate the outstanding amount is the total minus what is settled, and the installments left are that amount divided by the quota, rounded up.

#### Scenario: Projection with a rate
- **GIVEN** a debt with a capital of `1200.00`, a rate of `12` and a quota of `400.00`, with no payments
- **WHEN** it is requested for `2026-12`
- **THEN** it has 4 installments left, a total interest of `24.56`, a total to repay of `1224.56` and its last installment in `2027-03`
- **AND** the interest part of its next quota is `12.00` and the amount that settles it today is `1212.00`

#### Scenario: Projection without a rate
- **GIVEN** a debt with a capital of `1000.00`, a total interest of `200.00` and a quota of `100.00`, with `300.00` settled and nothing registered in December
- **WHEN** it is requested for `2026-12`
- **THEN** its outstanding amount is `900.00`, it has 9 installments left and its last installment is in `2027-08`
- **AND** its interest paid and the interest part of its next quota are null

#### Scenario: Open-ended debt
- **GIVEN** a debt without a capital
- **WHEN** it is requested
- **THEN** every derived figure is null

#### Scenario: Settled debt
- **GIVEN** a debt whose outstanding amount is `0.00`
- **WHEN** it is requested
- **THEN** it has 0 installments left

### Requirement: Figures of a debt at maturity
A `maturity` debt with a rate SHALL owe, at its due date, its capital compounded yearly at that rate over the calendar months from the month it was created to the month of its due date, rounded to the cent. Without a rate it owes its capital plus its total interest amount, if any. Payments registered before the due date are subtracted from that total; there is no discount for paying early. It reports one installment left while something is owed, and its due month as its end month.

#### Scenario: Compound interest
- **GIVEN** a `maturity` debt with a capital of `6000.00` and a rate of `2`, created in July 2025 and due in July 2028
- **WHEN** it is requested
- **THEN** its total to repay is `6367.25`, its total interest is `367.25` and its end month is `2028-07`

#### Scenario: Paying part in advance
- **GIVEN** that same debt
- **WHEN** a payment of `1000.00` is registered and settled
- **THEN** its outstanding amount is `5367.25` and it still has 1 installment left

#### Scenario: Maturity without interest
- **GIVEN** a `maturity` debt with a capital of `2000.00` and no rate or interest amount
- **WHEN** it is requested
- **THEN** its total to repay is `2000.00`

### Requirement: Existing debts keep their behaviour
A debt created before this change, or created with a total interest amount and no rate, SHALL keep its total (capital plus interest amount), its outstanding amount and its payment limit exactly as before. Its movements have no interest part.

#### Scenario: Debt with a known interest amount
- **GIVEN** a debt with a capital of `14000.00`, a total interest of `1606.00` and a quota of `289.00`
- **WHEN** a quota is registered
- **THEN** its total to repay is `15606.00` and the movement's interest part is null
