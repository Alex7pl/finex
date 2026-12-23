import { accountColors, fallbackAccountColor, isAccountColor } from "@finex/shared/accounts/accounts.form.js";

/* Paleta de El hilo en arcos. Al editar algo con un color de fuera de ella, o sin color,
   se ofrece dejarlo como está: esa opción envía el campo vacío. */
export function ColorField({ current }: { current?: string | null }) {
  const keep = current !== undefined && !isAccountColor(current ?? "");
  const options = [
    ...(keep ? [{ value: "", label: "Color actual" }] : []),
    ...accountColors,
  ];
  const selected = keep ? "" : (current ?? accountColors[0].value);
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-sm font-medium">Color</legend>
      <div className="flex flex-wrap gap-3">
        {options.map((color) => (
          <label key={color.value} className="cursor-pointer">
            <input
              type="radio"
              name="color"
              value={color.value}
              defaultChecked={color.value === selected}
              className="peer sr-only"
            />
            <span className="sr-only">{color.label}</span>
            <span
              aria-hidden="true"
              title={color.label}
              className="block h-10 w-8 rounded-[999px_999px_0_0] outline-offset-3 peer-checked:outline-2 peer-checked:outline-ink peer-focus-visible:outline-2 peer-focus-visible:outline-gold-deep"
              style={{ backgroundColor: color.value || (current ?? fallbackAccountColor) }}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
