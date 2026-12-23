import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { formatMoney } from "@finex/shared/money.js";
import { openMovements } from "@/features/movements/filters";
import { MenuRow } from "@/ui/List";
import { Sheet, useSheet } from "@/ui/sheets";
import { AccountSheet } from "./AccountSheet";
import { DeleteAccountSheet } from "./DeleteAccountSheet";
import { TransferSheet } from "./TransferSheet";

export function AccountMenu({ account, canMove }: { account: UpdatedAccount; canMove: boolean }) {
  const { swap } = useSheet();
  return (
    <Sheet eyebrow={formatMoney(account.balance)} title={account.name}>
      {canMove ? <MenuRow icon="ArrowsLeftRight" label="Mover dinero" onPress={() => swap(<TransferSheet fromId={account.id} />)} /> : null}
      <MenuRow icon="Receipt" label="Ver sus movimientos" onPress={() => openMovements({ accounts: [account.id] })} />
      <MenuRow icon="PencilSimple" label="Editar cuenta" onPress={() => swap(<AccountSheet account={account} />)} />
      <MenuRow danger icon="Trash" label="Eliminar cuenta" onPress={() => swap(<DeleteAccountSheet account={account} />)} />
    </Sheet>
  );
}
