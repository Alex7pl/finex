import { longDate, movementTitle, transactionAmount } from "@finex/shared/movements/movements.format.js";
import type { TransactionDetail } from "@finex/shared/transactions/transactions.schema.js";
import { useEffect } from "react";
import { useFetcher } from "react-router";
import type { ActionData } from "@/libs/action-data.js";
import { notify } from "@/libs/notifications.js";
import { Actions, FormError } from "../../accounts/components/AccountDialogs.js";
import { DashboardDialog } from "../../dashboard/components/DashboardDialog.js";

export function DeleteMovementDialog({
  movement,
  onClose,
}: {
  movement: TransactionDetail;
  onClose: () => void;
}) {
  const fetcher = useFetcher<ActionData>();
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      notify.success(fetcher.data.message);
      onClose();
    }
  }, [fetcher.state, fetcher.data, onClose]);
  return (
    <DashboardDialog title="¿Eliminar este movimiento?" onClose={onClose}>
      <fetcher.Form method="post" action="/movements" className="flex flex-col gap-5">
        <input type="hidden" name="intent" value="delete-movement" />
        <input type="hidden" name="movement_id" value={movement.id} />
        <p className="flex items-baseline justify-between gap-3 text-sm">
          <span className="min-w-0">
            <span className="block font-medium [overflow-wrap:anywhere]">
              {movementTitle(movement)}
            </span>
            <span className="block text-xs text-ink-muted first-letter:uppercase">
              {longDate(movement.created_at)}
            </span>
          </span>
          <strong className="whitespace-nowrap tabular-nums">{transactionAmount(movement)}</strong>
        </p>
        <p className="border border-[#dcc9a4] bg-parchment p-4 text-sm leading-relaxed text-secondary-foreground">
          No se puede deshacer. Los saldos, presupuestos y objetivos volverán a calcularse sin él.
          {movement.source?.kind === "debt"
            ? ` Lo que pagó volverá a contar como pendiente en ${movement.source.name}.`
            : ""}
        </p>
        <FormError
          message={
            fetcher.state === "idle" && fetcher.data && !fetcher.data.ok
              ? fetcher.data.message
              : null
          }
        />
        <Actions
          onCancel={onClose}
          pending={fetcher.state !== "idle"}
          label="Eliminar"
          pendingLabel="Eliminando…"
          danger
        />
      </fetcher.Form>
    </DashboardDialog>
  );
}
