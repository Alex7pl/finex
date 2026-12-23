import { movementsCommands } from "@finex/shared/movements/movements.commands.js";
import { longDate, movementTitle, transactionAmount } from "@finex/shared/movements/movements.format.js";
import type { TransactionDto } from "@finex/shared/transactions/transactions.schema.js";
import { useCommand } from "@/data/query";
import { DeleteActions } from "@/ui/DeleteActions";
import { Row } from "@/ui/List";
import { Note } from "@/ui/Notice";
import { Sheet, useSheet } from "@/ui/sheets";

export function DeleteMovementSheet({ movement }: { movement: TransactionDto }) {
  const { close } = useSheet();
  const remove = useCommand(movementsCommands["delete-movement"], close);
  const debt = movement.source?.kind === "debt" ? ` Lo que pagó volverá a contar como pendiente en ${movement.source.name}.` : "";
  return (
    <Sheet
      title="¿Eliminar este movimiento?"
      error={remove.error}
      footer={<DeleteActions pending={remove.pending} onDelete={() => remove.run({ movement_id: movement.id })} />}
    >
      <Row title={movementTitle(movement)} line={longDate(movement.created_at)} value={transactionAmount(movement)} />
      <Note>{`No se puede deshacer. Los saldos, presupuestos y objetivos volverán a calcularse sin él.${debt}`}</Note>
    </Sheet>
  );
}
