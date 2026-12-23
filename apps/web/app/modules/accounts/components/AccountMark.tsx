import { fallbackAccountColor } from "@finex/shared/accounts/accounts.form.js";

/* El arco con el color de la cuenta: identifica cada cuenta en listas y formularios. */
export function AccountMark({
  color,
  size = "sm",
}: {
  color: string | null;
  size?: "sm" | "lg";
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 rounded-[999px_999px_0_0] ${size === "lg" ? "h-7 w-[22px]" : "h-2.5 w-2"}`}
      style={{ backgroundColor: color ?? fallbackAccountColor }}
    />
  );
}
