import { parseAmountInput } from "@finex/shared/accounts/accounts.form.js";
import { madridMonth } from "@finex/shared/dates.js";
import type { SourceDto } from "@finex/shared/ledger/ledger.schema.js";
import { cents } from "@finex/shared/money.js";
import { sourcesCommands } from "@finex/shared/sources/sources.commands.js";
import { sourcesCopy } from "@finex/shared/sources/sources.copy.js";
import { accrueHint, inputAmount, sourceCard, usualPayment } from "@finex/shared/sources/sources.metrics.js";
import { useState } from "react";
import { View } from "react-native";
import { useAccounts } from "@/data/queries";
import { useCommand } from "@/data/query";
import { AccountPicker } from "@/features/accounts/AccountPicker";
import { AmountField } from "@/ui/AmountField";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { PickRow } from "@/ui/PickRow";
import { Segmented } from "@/ui/Segmented";
import { openSheet, Sheet, useSheet } from "@/ui/sheets";
import { color } from "@/ui/theme";
import { Txt } from "@/ui/Txt";

/** Registers this month's income or payment. */
export function PaySheet({ item }: { item: SourceDto }) {
  const { close } = useSheet();
  const copy = sourcesCopy[item.kind];
  const month = madridMonth(new Date());
  const { atMaturity } = sourceCard(item, month);
  const { data: accounts = [] } = useAccounts();
  const pay = useCommand(sourcesCommands(item.kind).accrue, close);
  const [amount, setAmount] = useState(() => inputAmount(usualPayment(item)));
  const [state, setState] = useState("Completed");
  const [accountId, setAccountId] = useState(item.account_id);
  const [description, setDescription] = useState("");
  const parsed = parseAmountInput(amount);
  const hint = parsed ? accrueHint(item, Number(cents(parsed)), month) : null;
  const account = accounts.find(({ id }) => id === accountId);
  return (
    <Sheet
      title={`${atMaturity ? "Pagar" : copy.accrueTitle} ${item.name}`}
      error={pay.error}
      footer={
        <Button
          grow
          label={pay.pending ? "Registrando…" : atMaturity ? "Pagar" : copy.accrue}
          busy={pay.pending}
          disabled={hint?.alert}
          onPress={() => pay.run({ source_id: item.id, amount, state, account_id: accountId, description })}
        />
      }
    >
      <AmountField label={copy.accrueLabel} value={amount} onChange={setAmount} />
      <Segmented
        label="Estado"
        options={[{ value: "Completed", label: copy.settled }, { value: "Pending", label: "Pendiente" }]}
        value={state}
        onChange={setState}
        style={{ marginTop: 10 }}
      />
      <View style={{ height: 8 }} />
      <PickRow
        label={copy.accountAccrue}
        value={account?.name ?? "Elige una cuenta"}
        arch={account?.color ?? null}
        onPress={() => openSheet(<AccountPicker title={copy.accountAccrue} value={accountId} onPick={setAccountId} />)}
      />
      <Field label="Nota (opcional)" value={description} onChangeText={setDescription} maxLength={1000} />
      {hint ? (
        <Txt size={14} color={hint.alert ? color.danger : color.inkSoft} accessibilityLiveRegion="polite" style={{ marginTop: 16 }}>{hint.text}</Txt>
      ) : null}
    </Sheet>
  );
}
