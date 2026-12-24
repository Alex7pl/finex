import type { SourceDto, SourceHistory } from "../ledger/ledger.schema.js";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Hoy en todas las pruebas. */
export const today = "2026-12-20";
export const month = "2026-12";
export const account = id(900);

export function source(
  n: number,
  kind: SourceDto["kind"],
  name: string,
  amount: string | null,
  extra: Partial<SourceDto> = {},
): SourceDto {
  return {
    id: id(n), kind, name, account_id: account, category_id: null, amount, is_active: true,
    payment_type: kind === "debt" ? "installments" : null, interest_rate: null, capital: null,
    interests: null, time_limit: null, accrued_amount: "0.00", settled_amount: "0.00",
    pending_amount: "0.00", total_amount: null, remaining_amount: null, interest_total: null,
    interest_paid: null, installments_left: null, end_month: null, next_interest: null,
    payoff_amount: null, month_accrued_amount: "0.00", month_settled_amount: "0.00",
    transaction_count: 0, plan: null, created_at: "2026-01-10T10:00:00.000Z",
    updated_at: "2026-01-10T10:00:00.000Z", ...extra,
  };
}

/* Ingresos: cobrado, pendiente, sin registrar y en pausa. */
export const salary = source(1, "income", "Nómina", "2140.00", {
  accrued_amount: "27520.00", settled_amount: "27520.00", month_accrued_amount: "2140.00",
  month_settled_amount: "2140.00", transaction_count: 12,
});
export const rental = source(2, "income", "Alquiler del garaje", "650.00", {
  accrued_amount: "650.00", pending_amount: "650.00", month_accrued_amount: "650.00", transaction_count: 1,
});
export const dividends = source(3, "income", "Dividendos", "95.00");
export const classes = source(4, "income", "Clases particulares", "300.00", { is_active: false });

/* Deudas: sin fin, con tipo, con intereses conocidos, al vencimiento y saldada. */
export const rent = source(10, "debt", "Alquiler", "850.00", {
  accrued_amount: "10200.00", settled_amount: "10200.00", month_accrued_amount: "850.00",
  month_settled_amount: "850.00", transaction_count: 12,
});
export const mortgage = source(11, "debt", "Hipoteca", "742.30", {
  capital: "148000.00", interest_rate: "2.90", time_limit: "2046-06-30T10:00:00.000Z",
  accrued_amount: "44538.00", settled_amount: "44538.00", total_amount: "190000.00",
  remaining_amount: "123197.19", interest_total: "42000.00", interest_paid: "19735.19",
  installments_left: 212, end_month: "2044-08", next_interest: "297.73",
  payoff_amount: "123494.92", transaction_count: 60, created_at: "2021-12-10T10:00:00.000Z",
});
export const car = source(12, "debt", "Préstamo del coche", "289.00", {
  capital: "6500.00", interests: "436.00", time_limit: "2028-06-30T10:00:00.000Z",
  accrued_amount: "289.00", settled_amount: "0.00", pending_amount: "289.00",
  total_amount: "6936.00", remaining_amount: "6936.00", interest_total: "436.00",
  installments_left: 24, end_month: "2028-11", payoff_amount: "6647.00",
  month_accrued_amount: "289.00", transaction_count: 1,
});
export const family = source(13, "debt", "Préstamo familiar", null, {
  payment_type: "maturity", capital: "6000.00", interest_rate: "2.00",
  time_limit: "2028-07-15T10:00:00.000Z", total_amount: "6367.25", remaining_amount: "6367.25",
  interest_total: "367.25", installments_left: 1, end_month: "2028-07", payoff_amount: "6367.25",
  created_at: "2025-07-15T10:00:00.000Z",
});
export const sofa = source(14, "debt", "Sofá a plazos", "125.00", {
  capital: "1500.00", accrued_amount: "1500.00", settled_amount: "1500.00", total_amount: "1500.00",
  remaining_amount: "0.00", interest_total: "0.00", installments_left: 0, payoff_amount: "0.00",
  transaction_count: 12,
});
export const phone = source(15, "debt", "Móvil", "125.00", {
  capital: "500.00", accrued_amount: "420.00", settled_amount: "375.00", pending_amount: "45.00",
  total_amount: "500.00", remaining_amount: "125.00", interest_total: "0.00",
  installments_left: 1, end_month: "2026-12", payoff_amount: "80.00", transaction_count: 4,
});

export const incomes = [salary, rental, dividends, classes];
export const debts = [rent, mortgage, car, family, sofa];

const points = (list: [string, string, string?, string?][]) =>
  list.map(([month, accrued, settled = accrued, interest = "0.00"]) => ({ month, accrued, settled, interest }));
export const salaryHistory: SourceHistory = {
  id: salary.id,
  points: points([
    ["2026-01", "2140.00"], ["2026-02", "2140.00"], ["2026-03", "2140.00"], ["2026-04", "2140.00"],
    ["2026-05", "2140.00"], ["2026-06", "2140.00"], ["2026-07", "3980.00"], ["2026-08", "2140.00"],
    ["2026-09", "2140.00"], ["2026-10", "2140.00"], ["2026-11", "2140.00"], ["2026-12", "2140.00"],
  ]),
};
export const rentalHistory: SourceHistory = { id: rental.id, points: points([["2026-12", "650.00", "0.00"]]) };
export const mortgageHistory: SourceHistory = {
  id: mortgage.id,
  points: points([["2026-10", "742.30", "742.30", "299.87"], ["2026-11", "742.30", "742.30", "298.80"]]),
};
export const empty = (item: SourceDto): SourceHistory => ({ id: item.id, points: [] });
