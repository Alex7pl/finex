import { useEffect } from "react";
import { useFetcher } from "react-router";
import type { CategoryDto } from "@finex/shared/categories/categories.schema.js";
import { notify } from "@/libs/notifications.js";
import { Actions, FormError } from "../../accounts/components/AccountDialogs.js";
import { ColorField } from "../../accounts/components/ColorField.js";
import { DashboardDialog } from "../../dashboard/components/DashboardDialog.js";
import type { MovementsActionData } from "../movements.types.js";

export function CategoryDialog({
  category,
  onClose,
}: {
  category: CategoryDto;
  onClose: () => void;
}) {
  const fetcher = useFetcher<MovementsActionData>();
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      notify.success(fetcher.data.message);
      onClose();
    }
  }, [fetcher.state, fetcher.data, onClose]);
  return (
    <DashboardDialog title="Editar categoría" onClose={onClose}>
      <fetcher.Form method="post" action="/movements" className="flex flex-col gap-5">
        <input type="hidden" name="intent" value="update-category" />
        <input type="hidden" name="category_id" value={category.id} />
        <label className="flex flex-col gap-2 text-sm font-medium">
          Nombre
          <input
            name="name"
            required
            maxLength={100}
            autoComplete="off"
            defaultValue={category.name}
            className="field px-3 font-normal"
          />
        </label>
        <ColorField current={category.color} />
        <p className="text-[13px] text-ink-muted">
          Cambia en todos los movimientos que ya la usan.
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
          label="Guardar cambios"
          pendingLabel="Guardando…"
        />
      </fetcher.Form>
    </DashboardDialog>
  );
}
