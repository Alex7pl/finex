import { accountsCommands } from "@finex/shared/accounts/accounts.commands.js";
import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { useState } from "react";
import { useCommand } from "@/data/query";
import { Button } from "@/ui/Button";
import { ColorPicker, firstColor } from "@/ui/ColorPicker";
import { Field } from "@/ui/Field";
import { FormError } from "@/ui/Notice";
import { Sheet, useSheet } from "@/ui/sheets";
import { color } from "@/ui/theme";
import { Txt } from "@/ui/Txt";

/** Creates an account or changes the one it gets. */
export function AccountSheet({ account }: { account?: UpdatedAccount }) {
  const { close } = useSheet();
  const save = useCommand(accountsCommands[account ? "update-account" : "create-account"], close);
  const [name, setName] = useState(account?.name ?? "");
  const [chosen, setChosen] = useState(firstColor(account?.color));
  const labels = account ? ["Guardar cambios", "Guardando…"] : ["Crear cuenta", "Creando…"];
  return (
    <Sheet
      title={account ? "Editar cuenta" : "Nueva cuenta"}
      footer={
        <Button
          grow
          label={labels[save.pending ? 1 : 0]}
          busy={save.pending}
          onPress={() => save.run({ account_id: account?.id ?? "", name, color: chosen })}
        />
      }
    >
      <Field label="Nombre" value={name} onChangeText={setName} maxLength={60} placeholder="Por ejemplo, Cuenta de viajes" />
      <ColorPicker value={chosen} onChange={setChosen} current={account?.color} />
      {account ? (
        <Txt size={13} color={color.inkMuted} style={{ marginTop: 14 }}>
          El saldo no se edita aquí: sale de tus movimientos.
        </Txt>
      ) : null}
      <FormError>{save.error}</FormError>
    </Sheet>
  );
}
