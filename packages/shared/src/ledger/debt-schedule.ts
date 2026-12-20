/** Loan arithmetic in integer cents, shared by the API (figures, interest part, payment limit) and the web previews. */

export type DebtPaymentType = "installments" | "maturity";
/** `rate` is the annual nominal percentage; months are `YYYY-MM` in Europe/Madrid. */
export type DebtTerms = {
  payment_type: DebtPaymentType;
  capital: number | null;
  interests: number | null;
  rate: number | null;
  quota: number | null;
  created_month: string;
  due_month: string | null;
};
/** Sums over the movements registered on a debt; `principal` is their capital part, `interest` their interest part. */
export type DebtSums = { accrued: number; settled: number; principal: number; interest: number; monthAccrued: number };
export type DebtFigures = {
  total: number;
  remaining: number;
  interest_total: number;
  interest_paid: number | null;
  installments_left: number;
  end_month: string | null;
  next_interest: number | null;
  payoff: number;
};

const MAX_INSTALLMENTS = 1200;
export const monthIndex = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
export const monthAt = (index: number) => `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;

/** One month of interest on what is outstanding. */
export const monthlyInterest = (outstanding: number, rate: number | null) =>
  rate ? Math.round((outstanding * rate) / 1200) : 0;

/** Repeats the quota month by month until nothing is left; the last installment is whatever remains plus its interest. */
export function projectInstallments(outstanding: number, rate: number | null, quota: number) {
  const balances: number[] = [];
  let balance = outstanding, interest = 0, last = 0;
  while (balance > 0 && balances.length < MAX_INSTALLMENTS) {
    const due = monthlyInterest(balance, rate);
    const pay = Math.min(quota, balance + due);
    if (pay <= due) break; // a quota that does not cover the interest never ends; validation rejects it
    interest += due;
    balance += due - pay;
    last = pay;
    balances.push(balance);
  }
  return { count: balances.length, interest, last, balances };
}

/** Capital compounded yearly over a number of months. */
export const maturityTotal = (capital: number, rate: number, months: number) =>
  Math.round(capital * Math.pow(1 + rate / 100, months / 12));

/** What a debt with a capital adds up to in `month`; null for an open-ended one. */
export function debtFigures(terms: DebtTerms, sums: DebtSums, month: string): DebtFigures | null {
  const { capital, rate } = terms;
  if (capital === null) return null;
  if (terms.payment_type === "maturity") {
    const months = terms.due_month ? Math.max(0, monthIndex(terms.due_month) - monthIndex(terms.created_month)) : 0;
    const total = rate ? maturityTotal(capital, rate, months) : capital + (terms.interests ?? 0);
    const remaining = Math.max(0, total - sums.settled);
    return {
      total, remaining, interest_total: total - capital, interest_paid: null,
      installments_left: remaining > 0 ? 1 : 0, end_month: terms.due_month, next_interest: null,
      payoff: Math.max(0, total - sums.accrued),
    };
  }
  const quota = terms.quota ?? 0;
  // The projection starts this month unless a payment was already registered in it.
  const first = monthIndex(month) + (sums.monthAccrued > 0 ? 1 : 0);
  if (rate) {
    const remaining = Math.max(0, capital - sums.principal);
    const next = monthlyInterest(remaining, rate);
    const plan = projectInstallments(remaining, rate, quota);
    return {
      total: capital + sums.interest + plan.interest, remaining,
      interest_total: sums.interest + plan.interest, interest_paid: sums.interest,
      installments_left: plan.count, end_month: plan.count ? monthAt(first + plan.count - 1) : null,
      next_interest: next, payoff: remaining + (sums.monthAccrued > 0 ? 0 : next),
    };
  }
  const total = capital + (terms.interests ?? 0);
  const remaining = Math.max(0, total - sums.settled), payoff = Math.max(0, total - sums.accrued);
  const toRegister = quota > 0 ? Math.ceil(payoff / quota) : 0;
  return {
    total, remaining, interest_total: terms.interests ?? 0, interest_paid: null,
    installments_left: quota > 0 ? Math.ceil(remaining / quota) : 0,
    end_month: toRegister ? monthAt(first + toRegister - 1) : remaining > 0 ? month : null,
    next_interest: null, payoff,
  };
}
