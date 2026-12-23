/* Paleta de El hilo para distinguir cuentas. Los colores guardados fuera de ella
   se siguen mostrando tal cual. */
export const accountColors = [
  { value: "#24505a", label: "Petróleo" },
  { value: "#b38a4e", label: "Oro" },
  { value: "#a9502c", label: "Terracota" },
  { value: "#6b7a5e", label: "Salvia" },
  { value: "#3f3b35", label: "Tinta" },
  { value: "#8a6f9a", label: "Malva" },
] as const;

export const fallbackAccountColor = "#c9bda6";

export const isAccountColor = (value: string) =>
  accountColors.some((color) => color.value === value);

/* Acepta importes escritos en español ("1.250,50", "1250,5") o con punto decimal
   ("1250.50") y devuelve texto decimal con dos cifras, como espera la API. */
export function parseAmountInput(raw: string): string | null {
  const value = raw.replace(/[\s€]/g, "");
  let normalized: string;
  if (value.includes(",")) {
    if (!/^\d{1,3}(\.\d{3})*,\d{1,2}$|^\d+,\d{1,2}$/.test(value)) return null;
    normalized = value.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(value)) {
    normalized = value.replace(/\./g, "");
  } else {
    if (!/^\d+(\.\d{1,2})?$/.test(value)) return null;
    normalized = value;
  }
  const [whole, fraction = ""] = normalized.split(".");
  const digits = whole.replace(/^0+(?=\d)/, "");
  if (digits.length > 10) return null;
  const amount = `${digits}.${fraction.padEnd(2, "0")}`;
  return /^0\.00$/.test(amount) ? null : amount;
}
