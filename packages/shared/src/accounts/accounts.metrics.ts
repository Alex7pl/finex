import { cents, decimal, formatMoney, type OutcomeCell } from "../money.js";
import { parseAmountInput } from "./accounts.form.js";
import type { UpdatedAccount } from "./accounts.schema.js";

/* Cómo se reparte el dinero entre las cuentas. Una cuenta en negativo no tiene parte. */
export function accountsSplit(accounts: readonly UpdatedAccount[]) {
  const positive = accounts.filter((account) => cents(account.balance) > 0n);
  const sum = (items: readonly UpdatedAccount[]) =>
    items.reduce((total, account) => total + cents(account.balance), 0n);
  const held = Number(sum(positive));
  return {
    total: formatMoney(decimal(sum(accounts))),
    positive,
    /** Parte del total, en %, sin decimales. */
    share: ({ balance }: UpdatedAccount) =>
      cents(balance) > 0n ? Math.round((Number(cents(balance)) / held) * 100) : 0,
  };
}

const quickAmounts = ["50.00", "100.00", "250.00"];

/* Lo que el formulario de transferencia enseña antes de enviar. */
export function transferPreview(
  from: UpdatedAccount | undefined,
  to: UpdatedAccount | undefined,
  amount: string,
) {
  const same = from !== undefined && from.id === to?.id;
  const parsed = parseAmountInput(amount);
  const moved = parsed && !same ? cents(parsed) : 0n;
  const available = from ? cents(from.balance) : 0n;
  const all = formatMoney(decimal(available));
  const cell = (account: UpdatedAccount, change: bigint): OutcomeCell => {
    const balance = cents(account.balance) + change;
    return {
      label: `${account.name} quedará en`,
      value: formatMoney(decimal(balance)),
      alert: change < 0n && balance < 0n,
    };
  };
  return {
    error: same
      ? "El origen y el destino tienen que ser cuentas distintas."
      : from && moved > available
        ? `No hay saldo suficiente en ${from.name}.`
        : null,
    /** Importes a un toque; el último es todo lo que hay. */
    quick:
      available > 0n
        ? [
            ...quickAmounts
              .filter((value) => cents(value) < available)
              .map((value) => ({ label: formatMoney(value), amount: formatMoney(value) })),
            { label: `Todo · ${all}`, amount: all },
          ]
        : [],
    outcome: from && to && !same ? [cell(from, -moved), cell(to, moved)] : [],
  };
}
