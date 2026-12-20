import { useEffect } from "react";
import { useFetcher } from "react-router";
import type { BudgetDto } from "@finex/shared/budgets/budgets.schema.js";
import { notify } from "@/libs/notifications.js";
import { Actions, FormError } from "../../accounts/components/AccountDialogs.js";
import { DashboardDialog } from "../../dashboard/components/DashboardDialog.js";
import { periodOptions, planningCopy } from "../planning.copy.js";
import type { PlanningActionData, PlanningDirection } from "../planning.types.js";

/* Cada diálogo envía a la acción de su página; al terminar bien, avisa y se cierra.
   La ruta revalida su loader sola, así que la estantería llega actualizada. */
function usePlanningFetcher(onDone: (id?: string) => void) {
  const fetcher = useFetcher<PlanningActionData>();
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

export function CreatePlanningDialog({
  direction,
  onClose,
  onCreated,
}: {
  direction: PlanningDirection;
  onClose: () => void;
  /** Recibe el id del recién creado, para dejarlo elegido. */
  onCreated: (id?: string) => void;
}) {
  const copy = planningCopy[direction];
  const { fetcher, pending, error } = usePlanningFetcher(onCreated);
  return (
    <DashboardDialog title={copy.create} onClose={onClose}>
      <fetcher.Form method="post" action={copy.path} className="flex flex-col gap-5">
        <input type="hidden" name="intent" value="create-budget" />
        <label className="flex flex-col gap-2 text-sm font-medium">
          Nombre
          <input
            name="name"
            required
            maxLength={60}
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
            className="field min-h-14 px-3 font-serif text-[28px] font-normal tabular-nums"
          />
        </label>
        {direction === "spending" ? (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Se reinicia</legend>
            <div className="flex flex-wrap gap-2">
              {periodOptions.map((option, index) => (
                <label key={option.value} className="cursor-pointer">
                  <input
                    type="radio"
                    name="period"
                    value={option.value}
                    defaultChecked={index === 0}
                    className="peer sr-only"
                  />
                  <span className="flex min-h-11 items-center rounded-control border border-stone-strong px-3.5 text-[13px] transition-colors duration-500 peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-gold-deep">
                    {option.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
        <FormError message={error} />
        <Actions
          onCancel={onClose}
          pending={pending}
          label={copy.submit}
          pendingLabel={copy.submitting}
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
