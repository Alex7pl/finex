import { parseAmountInput } from "@finex/shared/accounts/accounts.form.js";
import type { BudgetDto } from "@finex/shared/budgets/budgets.schema.js";
import { formatMoney } from "@finex/shared/money.js";
import {
  calendarAnchor,
  periodOptions,
  planningCopy,
  resetCopy,
  resetNote,
} from "@finex/shared/planning/planning.copy.js";
import type { PlanningDirection } from "@finex/shared/planning/planning.copy.js";
import { limitOutcome } from "@finex/shared/planning/planning.metrics.js";
import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import type { ActionData } from "@/libs/action-data.js";
import { notify } from "@/libs/notifications.js";
import { Actions, FormError, Outcome } from "../../accounts/components/AccountDialogs.js";
import { DashboardDialog } from "../../dashboard/components/DashboardDialog.js";

/* Cada diálogo envía a la acción de su página; al terminar bien, avisa y se cierra.
   La ruta revalida su loader sola, así que la estantería llega actualizada. */
function usePlanningFetcher(onDone: (id?: string) => void) {
  const fetcher = useFetcher<ActionData>();
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      notify.success(fetcher.data.message);
      onDone(fetcher.data.id);
    }
  }, [fetcher.state, fetcher.data, onDone]);
  const error =
    fetcher.state === "idle" && fetcher.data && !fetcher.data.ok
      ? fetcher.data.message
      : null;
  return { fetcher, pending: fetcher.state !== "idle", error };
}

export function PlanningFormDialog({
  direction,
  budget,
  today,
  onClose,
  onSaved,
}: {
  direction: PlanningDirection;
  /** El que se cambia; sin él, se crea uno. */
  budget?: BudgetDto;
  today: string;
  onClose: () => void;
  /** Recibe el id del guardado, para dejarlo elegido. */
  onSaved: (id?: string) => void;
}) {
  const copy = planningCopy[direction];
  const { fetcher, pending, error } = usePlanningFetcher(onSaved);
  const [limit, setLimit] = useState(
    budget ? formatMoney(budget.limit).replace(" €", "") : "",
  );
  const [period, setPeriod] = useState<string | null>(
    budget ? budget.period : periodOptions[0].value,
  );
  const [anchor, setAnchor] = useState(budget?.period_anchor ?? calendarAnchor(today));
  const parsed = budget ? parseAmountInput(limit) : null;
  // Con otro periodo o fecha cambia también lo gastado, y eso solo lo sabe la API.
  const samePeriod = 
    budget?.direction === "saving" ||
    (period === budget?.period && anchor === budget?.period_anchor);
  return (
    <DashboardDialog title={budget ? copy.edit : copy.create} onClose={onClose}>
      <fetcher.Form method="post" action={copy.path} className="flex flex-col gap-5">
        <input
          type="hidden"
          name="intent"
          value={budget ? "update-budget" : "create-budget"}
        />
        {budget ? <input type="hidden" name="budget_id" value={budget.id} /> : null}
        <label className="flex flex-col gap-2 text-sm font-medium">
          Nombre
          <input
            name="name"
            required
            maxLength={60}
            defaultValue={budget?.name ?? undefined}
            autoComplete="off"
            placeholder={copy.namePlaceholder}
            className="field px-3 font-normal"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium">
          {copy.amountLabel}
          <input
            name="limit"
            required
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00"
            value={limit}
            onChange={(event) => setLimit(event.target.value)}
            className="field min-h-14 px-3 font-serif text-[28px] font-normal tabular-nums"
          />
        </label>
        {direction === "spending" ? (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Se reinicia</legend>
            <div className="flex flex-wrap gap-2">
              {periodOptions.map((option) => (
                <label key={option.value} className="cursor-pointer">
                  <input
                    type="radio"
                    name="period"
                    value={option.value}
                    required
                    checked={period === option.value}
                    onChange={() => setPeriod(option.value)}
                    className="peer sr-only"
                  />
                  <span className="flex min-h-11 items-center rounded-control border border-stone-strong px-3.5 text-[13px] transition-colors duration-500 peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-gold-deep">
                    {option.label}
                  </span>
                </label>
              ))}
            </div>
            <label className="mt-5 flex flex-col gap-2 text-sm font-medium">
              Contando desde
              <input
                type="date"
                name="period_anchor"
                required
                min="1970-01-01"
                value={anchor}
                onChange={(event) => setAnchor(event.target.value)}
                aria-describedby="reset-note"
                className="field px-3 font-normal"
              />
            </label>
            <p id="reset-note" className="mt-2 text-[13px] text-ink-muted">
              {resetNote(period, anchor)}
            </p>
          </fieldset>
        ) : null}
        {budget && !samePeriod ? (
          <p role="status" className="text-[13px] text-ink-muted">
            Al guardar se contará lo gastado en el nuevo periodo.
          </p>
        ) : budget && parsed ? (
          <Outcome cells={[limitOutcome(budget, parsed)]} />
        ) : null}
        <FormError message={error} />
        <Actions
          onCancel={onClose}
          pending={pending}
          label={budget ? "Guardar cambios" : copy.submit}
          pendingLabel={budget ? "Guardando…" : copy.submitting}
        />
      </fetcher.Form>
    </DashboardDialog>
  );
}

/** Empieza hoy un periodo nuevo en un presupuesto o, sin él, en todos. */
export function ResetPlanningDialog({
  budget,
  onClose,
}: {
  budget?: BudgetDto;
  onClose: () => void;
}) {
  const copy = planningCopy.spending;
  const { fetcher, pending, error } = usePlanningFetcher(onClose);
  return (
    <DashboardDialog title={budget ? resetCopy.one : resetCopy.allTitle} onClose={onClose}>
      <fetcher.Form method="post" action={copy.path} className="flex flex-col gap-5">
        <input type="hidden" name="intent" value={budget ? "reset-budget" : "reset-budgets"} />
        {budget ? <input type="hidden" name="budget_id" value={budget.id} /> : null}
        <p className="text-sm leading-relaxed text-ink-soft">
          {resetCopy.body(budget ? (budget.name ?? copy.fallbackName) : undefined)}
        </p>
        <FormError message={error} />
        <Actions
          onCancel={onClose}
          pending={pending}
          label={resetCopy.submit}
          pendingLabel={resetCopy.submitting}
        />
      </fetcher.Form>
    </DashboardDialog>
  );
}

export function DeletePlanningDialog({
  budget,
  onClose,
}: {
  budget: BudgetDto;
  onClose: () => void;
}) {
  const copy = planningCopy[budget.direction];
  const name = budget.name ?? copy.fallbackName;
  const { fetcher, pending, error } = usePlanningFetcher(onClose);
  return (
    <DashboardDialog title={copy.deleteTitle} onClose={onClose}>
      <fetcher.Form method="post" action={copy.path} className="flex flex-col gap-5">
        <input type="hidden" name="intent" value="delete-budget" />
        <input type="hidden" name="budget_id" value={budget.id} />
        <input type="hidden" name="budget_name" value={name} />
        <p className="text-sm leading-relaxed text-ink-soft">
          «{name}» dejará de aparecer en tu resumen. Los movimientos que tenía
          vinculados se conservan, solo pierden el vínculo.
        </p>
        <FormError message={error} />
        <Actions
          onCancel={onClose}
          pending={pending}
          label="Eliminar"
          pendingLabel="Eliminando…"
          danger
        />
      </fetcher.Form>
    </DashboardDialog>
  );
}
