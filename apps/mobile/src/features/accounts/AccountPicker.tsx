import { formatMoney } from "@finex/shared/money.js";
import { useAccounts } from "@/data/queries";
import { Arch } from "@/ui/Arch";
import { OptionRow } from "@/ui/List";
import { Sheet, useSheet } from "@/ui/sheets";

interface AccountPickerProps {
  title: string;
  value: string;
  /** An account that cannot be chosen. */
  except?: string;
  onPick: (id: string) => void;
}

export function AccountPicker({ title, value, except, onPick }: AccountPickerProps) {
  const { close } = useSheet();
  const { data: accounts = [] } = useAccounts();
  return (
    <Sheet title={title}>
      {accounts
        .filter((account) => account.id !== except)
        .map((account) => (
          <OptionRow
            key={account.id}
            label={account.name}
            sub={formatMoney(account.balance)}
            mark={<Arch color={account.color} width={15} height={20} />}
            selected={account.id === value}
            onPress={() => { onPick(account.id); close(); }}
          />
        ))}
    </Sheet>
  );
}
