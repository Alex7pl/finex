## Why

Fixed incomes and debts exist in the API (`/incomes`, `/debts`, accrual, settlement) but the web has no page for either, and they are not in the navigation: the only way to register a salary or a loan quota is to create a loose movement. The approved design ("FineX · Ingresos fijos y deudas", https://claude.ai/artifact/Te7gQDDG4DGCn2Yv414zNL) adds a page for each. Reviewing it showed the debt model only fits debts whose total cost is known in advance: it stores interest as a total amount, has no interest rate and requires a monthly quota, so a fixed- or variable-rate loan, an early repayment or a debt paid in one go at its due date cannot be represented.

## What Changes

Phase 1 — API:

- Debts gain an optional annual interest rate and a payment form: in installments (today's behaviour) or in one payment at maturity.
- **BREAKING** (type only): a debt paid at maturity has no quota, so `SourceDto.amount` becomes nullable. No existing row is affected.
- For an installment debt with a rate, each registered payment records how much of it was interest. The outstanding capital is the capital minus the capital part of every payment, so changing the rate later only affects future payments.
- Debts report derived figures: outstanding amount, total to repay, total and paid interest, installments left, projected end month, the interest part of the next quota and the amount that settles the debt today.
- A debt at maturity with a rate grows by yearly compound interest until its due date.
- Incomes and debts report what was registered and settled in a requested month, and a new `GET /incomes/:id/history` and `GET /debts/:id/history` return their monthly history.

Phase 2 — web:

- New `/incomes` and `/debts` routes, twin pages built from one module and in the same structure as Goals and Budgets: header, summary band, a shelf of orbs with status filters, and a detail panel for the selected one.
- The orb of an income fills when the month's payment is settled; the orb of a debt drains as it is repaid.
- Create, edit, pause/resume and delete from both pages. Creating a debt asks how it is paid (installments, at maturity, open-ended) and how its interest is known (a rate, a known amount, none), and previews the total, the number of installments and the end month.
- Register a payment (prefilled, editable amount, settled or pending, account, note), settle a pending one, and register everything the month still lacks in one action.
- For a debt with a rate, paying more than the quota previews the interest saved and the months cut.
- Navigation gains "Ingresos fijos" and "Deudas".

Non-goals:

- Revolving credit, decreasing quotas (constant capital), grace periods, and interest that capitalises when a month is skipped. A month without a payment adds no interest.
- Periodicities other than monthly.
- Fees, APR (TAE) or a full amortisation table screen.
- Recomputing the interest of past payments when the rate or the capital is edited.
- Automatic accrual on a schedule, reminders or notifications.
- Money owed to the user.
- Refactoring the Goals and Budgets pages to share page components with the new ones.
- The mobile bottom bar: both pages are reachable from the side menu only.

Rollback: phase 1 adds two columns to `debts`, one to `transactions` and relaxes one check; reverting requires dropping them after converting or deleting any debt created as "at maturity" (it has no quota). Rate and interest-part data would be lost. Phase 2 is two new routes and two navigation links; reverting any web slice restores the previous behaviour.

Review workload: about 2,900 changed lines including tests, against a 400-line budget. As agreed, the work is delivered as eight chained slices (see tasks.md), each within budget and shippable on its own.

## Capabilities

### New Capabilities

- `debt-interest`: debts with an interest rate, debts paid at maturity, the interest part of each payment and the figures derived from them.
- `source-history`: what a fixed income or debt moved in a given month and its monthly history.
- `source-pages`: the web Fixed incomes and Debts pages — consult, create, edit, pause, delete, register and settle payments.

### Modified Capabilities

None. `openspec/specs/` is empty; the ledger's existing source behaviour is not archived as a spec, so the new debt rules are specified in `debt-interest` rather than as a delta.

## Impact

- Database: migration adding `debts.interest_rate`, `debts.payment_type`, `transactions.interest_amount`; `debts.quota` becomes nullable with a check tying it to the payment form.
- API: `apps/api/src/modules/ledger` (repository, service, validation, handlers, tests), `apps/api/src/db/schema/{debts,transactions}.ts`, the transactions DTO mapping (`interest_amount`).
- Shared: `packages/shared/src/ledger` (DTO fields, history schema, a pure debt-schedule module used by API and web), `packages/shared/src/transactions` (`interest_amount`).
- Web: new `apps/web/app/modules/sources`, `apps/web/app/routes/{incomes,debts}.tsx`, `routes.ts`, `DashboardNavigation`, `components/art/Paint.tsx` (one more orb tone), and any consumer or fixture that reads `SourceDto.amount`.
- Demo seed: `apps/api/scripts/seed-demo.mjs` gains a debt with a rate and one at maturity.
- No new dependencies.
