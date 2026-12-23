import { accountsCommands } from "@finex/shared/accounts/accounts.commands.js";
import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { cents, formatMoney } from "@finex/shared/money.js";
import { useCommand } from "@/data/query";
import { Arch } from "@/ui/Arch";
import { Button } from "@/ui/Button";
import { Row } from "@/ui/List";
import { FormError, Note } from "@/ui/Notice";
import { Sheet, useSheet } from "@/ui/sheets";
import { color } from "@/ui/theme";
import { Txt } from "@/ui/Txt";

export function DeleteAccountSheet({ account }: { account: UpdatedAccount }) {
  const { close } = useSheet();
  const remove = useCommand(accountsCommands["delete-account"], close);
  // An account with money has movements, and the API keeps every account with history.
  const hasMoney = cents(account.balance) !== 0n;
  return (
    <Sheet
      title={`¿Eliminar ${account.name}?`}
      footer={
        hasMoney ? (
          <Button grow kind="secondary" label="Entendido" onPress={close} />
        ) : (
          <>
            <Button grow kind="secondary" label="Cancelar" onPress={close} />
            <Button
              grow
              kind="danger"
              label={remove.pending ? "Eliminando…" : "Eliminar cuenta"}
              busy={remove.pending}
              onPress={() => remove.run({ account_id: account.id, account_name: account.name })}
            />
          </>
        )
      }
    >
      <Row title={account.name} mark={<Arch color={account.color} width={18} height={24} />} value={formatMoney(account.balance)} />
      {hasMoney ? (
        <Note>
          Esta cuenta tiene saldo y movimientos, así que no se puede eliminar. Solo se pueden eliminar cuentas sin movimientos ni deudas, ingresos u objetivos asociados.
        </Note>
      ) : (
        <Txt size={14} color={color.inkSoft} style={{ marginTop: 14 }}>
          La cuenta dejará de aparecer en FineX. No se puede deshacer. Si tiene movimientos u otros elementos asociados, no se eliminará.
        </Txt>
      )}
      <FormError>{remove.error}</FormError>
    </Sheet>
  );
}
