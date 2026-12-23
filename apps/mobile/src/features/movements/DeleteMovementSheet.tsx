import { movementsCommands } from "@finex/shared/movements/movements.commands.js";
import { longDate, movementTitle, transactionAmount } from "@finex/shared/movements/movements.format.js";
import type { TransactionDto } from "@finex/shared/transactions/transactions.schema.js";
import { useCommand } from "@/data/query";
import { Button } from "@/ui/Button";
import { Row } from "@/ui/List";
import { FormError, Note } from "@/ui/Notice";
import { Sheet, useSheet } from "@/ui/sheets";

export function DeleteMovementSheet({ movement }: { movement: TransactionDto }) {
  const { close } = useSheet();
  const remove = useCommand(movementsCommands["delete-movement"], close);
  const debt = movement.source?.kind === "debt" ? ` Lo que pagó volverá a contar como pendiente en ${movement.source.name}.` : "";
  return (
    <Sheet
      title="¿Eliminar este movimiento?"
      footer={
        <>
          <Button grow kind="secondary" label="Cancelar" onPress={close} />
          <Button
            grow
            kind="danger"
            label={remove.pending ? "Eliminando…" : "Eliminar"}
            busy={remove.pending}
            onPress={() => remove.run({ movement_id: movement.id })}
          />
        </>
      }
    >
      <Row title={movementTitle(movement)} line={longDate(movement.created_at)} value={transactionAmount(movement)} />
      <Note>{`No se puede deshacer. Los saldos, presupuestos y objetivos volverán a calcularse sin él.${debt}`}</Note>
      <FormError>{remove.error}</FormError>
    </Sheet>
  );
}
