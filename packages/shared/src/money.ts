export function cents(value: string): bigint {
  const negative = value.startsWith("-");
  const [whole, fraction = ""] = value.replace(/^[+-]/, "").split(".");
  const amount = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  return negative ? -amount : amount;
}
export function decimal(value: bigint) {
  const abs = value < 0n ? -value : value;
  return `${value < 0n ? "-" : ""}${abs / 100n}.${String(abs % 100n).padStart(2, "0")}`;
}
export function formatMoney(value: string) {
  const amount = cents(value);
  const abs = amount < 0n ? -amount : amount;
  // Grouped by hand because React Native ignores the locale on bigints. Spanish leaves four digits together.
  const digits = String(abs / 100n);
  const whole = digits.length > 4 ? digits.replace(/\B(?=(\d{3})+$)/g, ".") : digits;
  return `${amount < 0n ? "−" : ""}${whole},${String(abs % 100n).padStart(2, "0")} €`;
}
/** "+12,00 €" or "−12,00 €". */
export const signedMoney = (value: bigint) =>
  `${value < 0n ? "−" : "+"}${formatMoney(decimal(value < 0n ? -value : value))}`;

/** How something will be once a form is saved. */
export interface OutcomeCell {
  label: string;
  value: string;
  note?: string;
  alert?: boolean;
}
