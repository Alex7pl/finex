Phase 1 is slices 1–3 (API and shared). Phase 2 is slices 4–8 (web). Each slice is one reviewable unit that leaves API, shared schemas and web working. Line forecasts are changed lines including tests, against a 400-line budget.

## 1. Debt terms: payment form and interest rate (~300 lines)

- [x] 1.1 Add `payment_type` (enum) and `interest_rate` to the `debts` schema, make `quota` nullable with the checks of design decision 1, add `transactions.interest_amount`, and generate migration `0008`
- [x] 1.2 Extend `debtInput` / `debtPatch`: payment form, rate, nullable quota, and the cross-field rules (maturity needs capital and a due date and no quota; rate excludes `interests` and needs capital; open-ended takes neither)
- [x] 1.3 Carry the new fields through `LedgerRepository.save` and `list`, `SourceWrite` and `SourceDto` (`amount` nullable); expose `interest_amount` on the transaction DTO
- [x] 1.4 Fix every consumer and fixture of `SourceDto.amount` that the typecheck reports
- [x] 1.5 Tests for the "Payment form of a debt" and "Interest rate of a debt" scenarios, except the quota-versus-interest rule (slice 2)
- [x] 1.6 Verify: apply the migration to a scratch database and confirm existing debts read back unchanged; `pnpm --filter @finex/api test`, `pnpm typecheck`

## 2. Schedule, interest part and figures (~400 lines)

- [x] 2.1 Add `packages/shared/src/ledger/debt-schedule.ts` (monthly interest, installment projection, maturity total, `debtFigures`) in integer cents, with tests for the exact figures of specs/debt-interest
- [x] 2.2 Reject an installment debt whose quota does not exceed one month of interest
- [x] 2.3 In `accrue`, compute and store the interest part for rate debts, default the amount to what settles the debt when that is less than the quota, and replace the payment limit with the settling amount for each debt shape
- [x] 2.4 Return the principal and interest sums from the list query and map the derived figures onto `SourceDto` with `debtFigures`
- [x] 2.5 Tests: first payment, next month, extra payment in the same month, rate change, last installment, settling payment, maturity totals and advance payment, existing debts unchanged
- [x] 2.6 Verify: API tests and typecheck; against a scratch database register three quotas on a rate debt and compare outstanding capital and interest with a spreadsheet

## 3. Month figures and history (~300 lines)

- [x] 3.1 Accept `month` on the source lists and add `month_accrued_amount` / `month_settled_amount` to the list query and `SourceDto`
- [x] 3.2 Add `history` to `LedgerRepository` (monthly buckets, Europe/Madrid, registered, settled, interest) and the shared `SourceHistory` schema
- [x] 3.3 Add the `sourceHistory` service (ownership and kind → `SourceNotFound`) and mount `GET /:id/history` on the source router
- [x] 3.4 Tests for every scenario in specs/source-history, including the sums and the late-night Madrid date
- [x] 3.5 Extend the demo seed with a debt with a rate, a debt at maturity and a pending income movement (do not run it against a database with real data without asking)
- [x] 3.6 Verify: API tests and typecheck; request the list and a history for the current month and check the sums against the lifetime figures

## 4. Web figures (~400 lines)

- [x] 4.1 Add `modules/sources/sources.types.ts`, `sources.copy.ts` (per-kind copy) and test fixtures covering every shape: income, paused income, open-ended debt, rate debt, known-interest debt, maturity debt, settled debt
- [x] 4.2 Add `sources.metrics.ts`: status and its wording, orb level and tone, card amounts, and the page summary with the cross figures
- [x] 4.3 Detail figures: twelve-month bars against the expected amount, year total, average, pending and weight; the outstanding curve with projection and deadline; stats for each debt shape; the capital/interest split
- [x] 4.4 Add the `tide` tone to `LevelOrb` without changing the existing tones
- [x] 4.5 Tests with the exact figures of the scenarios in specs/source-pages (summary, shelf, detail), plus no-history and settled cases
- [x] 4.6 Verify: `pnpm --filter @finex/web test`, `pnpm typecheck`

## 5. Pages: routes, loader, summary and shelf (~400 lines)

- [x] 5.1 Add `sources.api.server.ts`: parse `selected` and `status`, load the user and both source lists for the current month
- [x] 5.2 Add `routes/incomes.tsx` and `routes/debts.tsx`, register them in `routes.ts`, add `incomes` and `debts` to `NavigationSection` and the two entries under the "Cada mes" label
- [x] 5.3 Add `SourcesPage`: header, summary band with the segmented bar, status filters as links and the shelf of cards with orb, status and amounts; empty states
- [x] 5.4 Tests: loader parsing and fallbacks; each page lists only its kind and marks its navigation entry; every card status; the filter keeps the summary; empty page
- [x] 5.5 Verify: web tests and typecheck; open `/incomes` and `/debts` with the seed user at desktop and phone width and compare with the design

## 6. Detail panel (~400 lines)

- [x] 6.1 Extend the loader to fetch, in parallel, the selected item's history and its six latest movements
- [x] 6.2 Add `SourcesDetail`: heading, large orb with amounts, the stored fields, and the latest movements with their state and the link to Movements filtered by the item
- [x] 6.3 Add the bars for incomes and open-ended debts and the outstanding curve for debts with a capital (line, projection, today, deadline, text alternative), with the empty message
- [x] 6.4 Add the four stats and the capital/interest split; on narrow screens bring the detail into view after selecting, respecting reduced motion
- [x] 6.5 Tests: selection from the URL and fallback when filtered out; blocks shown for each shape; a month above the expected amount; maturity detail; no movements
- [x] 6.6 Verify: web tests and typecheck; walk through every seeded income and debt and compare the figures with the API responses by hand

## 7. Create, edit, pause and delete (~400 lines)

- [x] 7.1 Add `sources.form.ts`: parse the income and debt forms (payment form, interest mode, amounts with Spanish separators, due date) and return the messages for each refusal, using the shared schedule for the quota-versus-interest rule
- [x] 7.2 Add `sources.action.server.ts` with `save-source`, `toggle-source` and `delete-source`, and load accounts and categories in the loader
- [x] 7.3 Add the create/edit dialog with the live preview (total, interest, installments, end month, deadline warning) and wire the header button, the shelf's create cell and "Editar"; select the new item after creating
- [x] 7.4 Add pause/resume and the delete confirmation naming the item, with the pause-instead option
- [x] 7.5 Tests: form parsing and each refusal, the preview figures of the spec, the three intents against a fake API, cancel leaves everything unchanged
- [x] 7.6 Verify: web tests and typecheck; with the seed user create one debt of each shape and an income, edit a rate, pause, resume and delete, and confirm the movements remain in Movimientos

## 8. Register and settle payments (~300 lines)

- [x] 8.1 Add the `accrue`, `settle` and `accrue-month` intents; `settle` reuses the movements module's call that completes a pending line
- [x] 8.2 Add the payment dialog: prefilled amount, settled or pending, account, note, the refusal above the settling amount and the early-repayment preview for rate debts
- [x] 8.3 Wire the detail's main action (register, or settle when something is pending), the settle action on each pending row and the header's whole-month action with its failure message
- [x] 8.4 Tests: prefill including the last installment, the preview figures, each intent against a fake API, whole-month with one failure
- [x] 8.5 Verify: web tests and typecheck; with the seed user register a pending income and settle it, pay a quota with an extra amount and check the outstanding capital against the preview, and register the whole month
- [x] 8.6 Run `openspec validate incomes-debts-pages --strict`
