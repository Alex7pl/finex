import { Button } from "./Button";
import { useSheet } from "./sheets";

interface DeleteActionsProps {
  label?: string;
  pending: boolean;
  onDelete: () => void;
}

/** Footer of the sheets that ask before deleting something. */
export function DeleteActions({ label = "Eliminar", pending, onDelete }: DeleteActionsProps) {
  const { close } = useSheet();
  return (
    <>
      <Button grow kind="secondary" label="Cancelar" onPress={close} />
      <Button grow kind="danger" label={pending ? "Eliminando…" : label} busy={pending} onPress={onDelete} />
    </>
  );
}
