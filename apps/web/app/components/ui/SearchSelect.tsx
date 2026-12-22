import {
  CaretDownIcon,
  MagnifyingGlassIcon,
  PencilSimpleIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { useId, useRef, useState } from "react";

export type SearchSelectOption = { value: string; label: string };

const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/* Filtra sin distinguir mayúsculas ni acentos. Se puede crear cuando lo escrito
   no coincide exactamente con ninguna opción. */
export function searchOptions(
  options: readonly SearchSelectOption[],
  query: string,
) {
  const needle = fold(query);
  return {
    matches: needle
      ? options.filter((option) => fold(option.label).includes(needle))
      : [...options],
    canCreate:
      needle !== "" && !options.some((option) => fold(option.label) === needle),
  };
}

const optionClass =
  "flex min-h-10 w-full items-center gap-2 px-3 text-left hover:bg-parchment aria-pressed:bg-parchment aria-pressed:font-medium";

/* Desplegable con buscador. El valor lo guarda quien lo usa; con `onCreate`
   ofrece crear una opción nueva, y es quien lo usa quien la crea y la selecciona.
   Con `onEdit`, cada opción lleva un lápiz. */
export function SearchSelect({
  label,
  name,
  options,
  value,
  onChange,
  onCreate,
  onEdit,
  emptyLabel = "Ninguna",
  up = false,
}: {
  label: string;
  name?: string;
  options: readonly SearchSelectOption[];
  value: string | null;
  onChange: (value: string | null) => void;
  onCreate?: (label: string) => void;
  onEdit?: (value: string) => void;
  emptyLabel?: string;
  /** Abre el panel hacia arriba, para cuando queda al final de un diálogo. */
  up?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const { matches, canCreate } = searchOptions(options, query);
  const create = onCreate && canCreate ? onCreate : null;

  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const done = (action: () => void) => {
    action();
    close();
    trigger.current?.focus();
  };

  return (
    <div
      className="relative flex flex-col gap-2 text-sm font-medium"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
      onKeyDown={(event) => {
        if (!open || event.key !== "Escape") return;
        // Que Escape cierre solo el desplegable, no el diálogo que lo contiene.
        event.preventDefault();
        event.stopPropagation();
        done(() => {});
      }}
    >
      <span id={`${id}-label`}>{label}</span>
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => (open ? close() : setOpen(true))}
        className="field flex items-center justify-between gap-2 px-3 text-left font-normal"
      >
        <span id={`${id}-value`} className="truncate">
          {options.find((option) => option.value === value)?.label ?? emptyLabel}
        </span>
        <CaretDownIcon aria-hidden="true" size={14} />
      </button>
      {open ? (
        <div
          id={`${id}-panel`}
          className={`absolute inset-x-0 z-20 ${up ? "bottom-full mb-1" : "top-full mt-1"} border border-stone-strong bg-ivory-soft font-normal shadow-xl`}
        >
          <label className="flex items-center gap-2 border-b border-stone-line px-3">
            <MagnifyingGlassIcon
              aria-hidden="true"
              size={16}
              className="text-ink-muted"
            />
            <span className="sr-only">Buscar en {label}</span>
            <input
              autoFocus
              type="search"
              value={query}
              placeholder={onCreate ? "Busca o escribe una nueva" : "Buscar"}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                // Enter elige el primer resultado en vez de enviar el formulario.
                event.preventDefault();
                const first = matches[0];
                if (first) done(() => onChange(first.value));
                else if (create) done(() => create(query.trim()));
              }}
              className="min-h-11 w-full min-w-0 bg-transparent"
            />
          </label>
          {/* Sin esto, Safari cierra el panel al pulsar una opción antes de registrar el clic. */}
          <ul
            className="max-h-56 overflow-y-auto py-1"
            onMouseDown={(event) => event.preventDefault()}
          >
            {query.trim() ? null : (
              <li>
                <button
                  type="button"
                  aria-pressed={value === null}
                  onClick={() => done(() => onChange(null))}
                  className={optionClass}
                >
                  {emptyLabel}
                </button>
              </li>
            )}
            {matches.map((option) => (
              <li key={option.value} className="flex">
                <button
                  type="button"
                  aria-pressed={option.value === value}
                  onClick={() => done(() => onChange(option.value))}
                  className={optionClass}
                >
                  {option.label}
                </button>
                {onEdit ? (
                  <button
                    type="button"
                    aria-label={`Editar ${option.label}`}
                    title="Editar"
                    onClick={() => done(() => onEdit(option.value))}
                    className="grid size-10 shrink-0 place-items-center text-ink-soft hover:bg-parchment"
                  >
                    <PencilSimpleIcon aria-hidden="true" size={16} />
                  </button>
                ) : null}
              </li>
            ))}
            {create ? (
              <li>
                <button
                  type="button"
                  onClick={() => done(() => create(query.trim()))}
                  className={`${optionClass} font-medium text-petrol`}
                >
                  <PlusIcon aria-hidden="true" size={16} />
                  Crear «{query.trim()}»
                </button>
              </li>
            ) : matches.length === 0 ? (
              <li className="px-3 py-2 text-ink-muted">Sin coincidencias</li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
