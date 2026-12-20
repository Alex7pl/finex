## Context

See proposal.md for motivation. What shapes the approach:

- Fixed incomes and debts are two tables (`incomes`, `debts`) served by one ledger module through `createSourceRouter(kind)` and returned as one `SourceDto` with `kind`. A debt stores `quota` (required, positive), `capital`, `interests` (a total amount) and `time_limit`.
- Nothing about a source's progress is stored. `LedgerRepository.list` sums the movements linked by `transactions.debt_id` / `income_id`: `accrued` (every registered movement), `settled` and `pending` (by line state). A movement's date is `transactions.created_at`.
- `POST /{kind}/:id/accrue` creates the movement (default amount = quota, default lines pending) and, for a debt with a capital, refuses to go past `capital + interests` counting everything registered. `PUT /transactions/:id/splits` settles a movement. Movements cannot be deleted through the API.
- The web has no source pages. Goals and Budgets (`modules/planning`) set the pattern: two thin routes over one module, `<module>.api.server.ts` loader, `<module>.action.server.ts` intents, a pure metrics file in integer cents, selection and filter in the URL, dialogs on `DashboardDialog` posting with `useFetcher`. `scripts/check-web-architecture.mjs` keeps fetches in `.server.ts` files.
- The approved design is one template rendered twice. Its figures were computed in the prototype with floating point; here they are computed in cents.

## Goals / Non-Goals

**Goals:**

- One definition of the loan arithmetic, shared by the API (figures, interest part, payment limit) and the web (form previews), so a preview can never disagree with what is stored afterwards.
- Past payments are facts: editing a debt never rewrites them.
- One web module serving both routes, so the twins cannot drift apart.

**Non-Goals:**

- A general loan engine (other amortisation systems, day-count conventions, fees).
- Materialising schedules or history. Everything is derived on read from the debt row and its movements.
- Sharing page components between `planning` and the new module (see decision 8).

## Decisions

### 1. Two columns on `debts`, one on `transactions`

- `debts.payment_type`: enum `installments | maturity`, not null, default `installments`.
- `debts.interest_rate`: `numeric(6,3)`, nullable, annual nominal percentage.
- `debts.quota` becomes nullable, with checks: `payment_type = 'maturity'` ⇔ `quota IS NULL`; maturity requires `capital` and `time_limit`; a rate requires `capital` and excludes `interests`; `interest_rate > 0 AND <= 100`.
- `transactions.interest_amount`: money, nullable, non-negative, not above `abs(amount)`; only set for movements of an installment debt with a rate.

`SourceDto` gains `payment_type` and `interest_rate` (null for incomes) and its `amount` becomes nullable. The transaction DTO gains `interest_amount`.

Alternative considered: a separate `debt_terms` table. Rejected: one-to-one with `debts`, never queried on its own, and it would double every read.

### 2. The interest part is fixed when the payment is registered

`accrue` computes, inside its existing transaction and row lock, `interest = round(outstanding × rate / 1200)` in cents if no movement of that debt exists in the current Europe/Madrid month, else `0`, capped at the payment, and stores it on the movement. Outstanding capital is `capital − Σ(abs(amount) − interest_amount)` over the debt's movements.

This is what the user chose over recomputing the whole history with the current rate: a rate revision leaves the outstanding capital where the bank has it, and only future payments change.

Outstanding counts every registered movement, pending or settled, the same basis the existing payment limit already uses. A debt without a rate keeps `remaining_amount = total − settled`, unchanged.

Alternative considered: a `debt_rate_changes` history table and replaying all payments on read. Rejected: more schema and more arithmetic on every read to arrive at the same numbers.

### 3. One pure schedule module in `packages/shared`

`packages/shared/src/ledger/debt-schedule.ts`, integer cents, no dependencies:

- `monthlyInterest(outstanding, rate)`.
- `projectInstallments(outstanding, rate, quota, firstMonthHasPayment)` → installments left, future interest, last installment, balance after each one.
- `maturityTotal(capital, rate, months)` → capital compounded yearly: `capital × (1 + rate/100)^(months/12)`, rounded to the cent.
- `debtFigures(debt, sums, month)` → the DTO figures of specs/debt-interest for the three shapes (installments with rate, installments without, maturity) and null for open-ended.

The API service calls `debtFigures` when mapping rows; the web calls the same functions for the create/edit preview, the early-repayment preview and the projected curve. The projection loop is capped (1,200 installments) and never runs for a quota that does not exceed the monthly interest, which validation already rejects.

Alternative considered: computing the projection in SQL. Rejected: a recursive CTE per listed debt, and the web would still need its own copy for previews.

### 4. Month figures on the list, history as its own endpoint

`GET /incomes` and `GET /debts` accept `month=YYYY-MM` (default current, validated with the budgets' `monthSchema`) and add `month_accrued_amount` and `month_settled_amount`, computed in the same lateral subquery with a `FILTER` on `t.created_at AT TIME ZONE 'Europe/Madrid'`. The same subquery also returns the principal and interest sums that decision 2 needs, so the list stays one statement.

`GET /{kind}/:id/history` returns `{ id, points: [{ month, accrued, settled, interest }] }`, sparse, oldest first, whole life. Monthly buckets keep it small (a 25-year mortgage is 300 rows) so there is no paging or range parameter. The web derives from it the twelve-month bars and the outstanding curve (`capital − cumulative (accrued − interest)` with a rate, `total − cumulative accrued` without).

Alternative considered: paging `/transactions?debtId=` from the web. Rejected for the reason given in the budgets change: 100 per page and several round trips per selection.

### 5. Maturity debts

Months run from the month of `created_at` to the month of `time_limit` (Europe/Madrid). With a rate the total is `maturityTotal`; without, `capital + interests`. Payments are subtracted from that total, the limit is `total − registered`, and there is no early-payment discount. The prototype's "Si la pagaras hoy" figure is therefore dropped; the detail shows what has been paid in advance instead.

`accrue` on a maturity debt defaults the amount to what is left.

### 6. One `sources` web module, two routes

`apps/web/app/modules/sources` holds the loader, action, types, copy, metrics and one `SourcesPage` taking `kind`. `routes/incomes.tsx` and `routes/debts.tsx` are thin. State lives in the URL as in planning: `?selected=<id>&status=<all|a|b>`.

The loader fetches, in parallel: both source lists (the page's own and the other kind, for the cross figures "left after quotas" and "share of fixed incomes"), accounts and categories for the forms, and for the selected item its history and its six latest movements (`/transactions?debtId=|incomeId=&limit=6`).

All derived values (status, orb level, summary, stats, bars, curve, previews) live in `sources.metrics.ts`, pure and in cents, built on the shared schedule module.

### 7. Intents

`sources.action.server.ts` handles `save-source` (create or edit), `toggle-source` (PATCH `is_active`), `delete-source`, `accrue`, `settle` and `accrue-month`. `settle` reuses the movements module's existing call that completes a pending line. `accrue-month` calls `accrue` once per active item with nothing registered this month, sequentially, with settled lines, and reports the names that failed; it is not atomic by design (each payment is its own movement).

The forms validate with the shared schedule module first so the user sees the preview and the refusal without a round trip; the API validates again.

### 8. Reuse without refactoring planning

Reused as they are: `LevelOrb` (plus one tone for debts), `PaintDefs`, `DashboardDialog`, the exported `FormError` / `Actions`, the navigation component.

The page and detail markup of `planning` is inline in `PlanningPage` / `PlanningDetail`, bound to budget types. The new module gets its own `SourcesPage`, `SourcesDetail`, a small curve component and its dialogs rather than lifting shared pieces out of planning in the same change.

Alternative considered: extracting a shared shelf/summary/stat-grid first. Rejected for now: it would touch a page that just shipped and whose tests pin its markup, to serve a second consumer whose needs are not yet proven identical. If the duplication holds after both exist, extracting it is a follow-up with two real consumers to design against.

### 9. Navigation

`NavigationSection` gains `incomes` and `debts`; the side menu shows them after a small "Cada mes" label. The mobile bottom bar is unchanged.

## Risks / Trade-offs

- Stored interest can differ by cents from the bank's own table → the user registers the real amount paid; only the capital/interest split is ours. Overriding the interest part by hand is left as an open question.
- Editing the capital of a rate debt after payments does not recompute their interest parts → acceptable: the capital is "what you owed when you added it"; the edit form says so.
- A skipped month adds no interest → stated non-goal; the outstanding capital simply stays.
- `accrue-month` can register some and fail others → it reports which; re-running it only touches the ones still missing.
- `SourceDto.amount` nullable → every consumer must handle null; the typecheck finds them, and no existing row is null.
- Two page implementations that look alike (planning, sources) → decision 8.
- Yearly compounding prorated by months is one convention among several → it is stated in the form's help text.

## Migration Plan

1. Migration `0008`: create the enum, add the three columns, drop `NOT NULL` on `debts.quota`, add the checks. Existing rows get `installments`, null rate and null interest parts and satisfy every check.
2. Deploy API and web together per slice; slices 1–3 are additive for the current web.
3. Rollback: delete or convert debts with `payment_type = 'maturity'` (set a quota), then drop the checks, the columns and the enum and restore `NOT NULL`. Rates and interest parts are lost.

## Open Questions

- Should the user be able to correct the interest part of a registered payment to match the bank's statement? Not needed for the pages; it would be an edit on the movement detail.
- Whether the dashboard should surface "left after quotas". Out of scope here.
