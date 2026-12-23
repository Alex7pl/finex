import { accountsCommands } from "@finex/shared/accounts/accounts.commands.js";
import { parseAmountInput } from "@finex/shared/accounts/accounts.form.js";
import { transferPreview } from "@finex/shared/accounts/accounts.metrics.js";
import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { formatMoney } from "@finex/shared/money.js";
import { useState } from "react";
import { useAccounts } from "@/data/queries";
import { useCommand } from "@/data/query";
import { AmountField } from "@/ui/AmountField";
import { Button } from "@/ui/Button";
import { Chip, Chips } from "@/ui/Chip";
import { Field } from "@/ui/Field";
import { Outcome } from "@/ui/Figures";
import { FormError } from "@/ui/Notice";
import { PickRow } from "@/ui/PickRow";
import { openSheet, Sheet, useSheet } from "@/ui/sheets";
import { AccountPicker } from "./AccountPicker";

export function TransferSheet({ fromId }: { fromId: string }) {
  const { close } = useSheet();
  const { data: accounts = [] } = useAccounts();
  const transfer = useCommand(accountsCommands.transfer, close);
  const [route, setRoute] = useState(() => ({
    from: fromId,
    to: accounts.find((account) => account.id !== fromId)?.id ?? "",
  }));
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const from = accounts.find((account) => account.id === route.from);
  const to = accounts.find((account) => account.id === route.to);
  const preview = transferPreview(from, to, amount);

  const end = (title: string, account: UpdatedAccount | undefined, set: (id: string) => void) => (
    <PickRow
      label={title}
      value={account ? `${account.name} · ${formatMoney(account.balance)}` : "Elige una cuenta"}
      arch={account?.color ?? null}
      onPress={() => openSheet(<AccountPicker title={title} value={account?.id ?? ""} onPick={set} />)}
    />
  );
  return (
    <Sheet
      title="Transferir entre cuentas"
      footer={
        <Button
          grow
          label={transfer.pending ? "Transfiriendo…" : "Transferir"}
          busy={transfer.pending}
          disabled={preview.error !== null || !parseAmountInput(amount)}
          onPress={() => transfer.run({ from_account_id: route.from, to_account_id: route.to, amount, description })}
        />
      }
    >
      {end("Desde", from, (id) => setRoute((current) => ({ ...current, from: id })))}
      {end("Hacia", to, (id) => setRoute((current) => ({ ...current, to: id })))}
      <Button
        kind="quiet"
        icon="ArrowsDownUp"
        label="Intercambiar"
        accessibilityLabel="Intercambiar origen y destino"
        onPress={() => setRoute({ from: route.to, to: route.from })}
        style={{ marginTop: 2 }}
      />
      <AmountField label="Importe" value={amount} onChange={setAmount} />
      {preview.quick.length ? (
        <Chips style={{ marginTop: 10 }}>
          {preview.quick.map((option) => (
            <Chip key={option.label} label={option.label} onPress={() => setAmount(option.amount)} />
          ))}
        </Chips>
      ) : null}
      <Field
        label="Concepto, opcional"
        value={description}
        onChangeText={setDescription}
        maxLength={200}
        placeholder="Por ejemplo, ahorro de noviembre"
      />
      <Outcome cells={preview.outcome} />
      <FormError>{preview.error ?? transfer.error}</FormError>
    </Sheet>
  );
}
