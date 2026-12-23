import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import type { BudgetDto } from "@finex/shared/budgets/budgets.schema.js";
import { madridDay } from "@finex/shared/dates.js";
import { SourceDto } from "@finex/shared/ledger/ledger.schema.js";
import { decimal, formatMoney } from "@finex/shared/money.js";
import { movementsCommands } from "@finex/shared/movements/movements.commands.js";
import {
  addLine,
  canAddLine,
  changeFrom,
  changeType,
  draftFrom,
  draftOutcome,
  draftProblem,
  lineAmounts,
  lineCopy,
  movementTypes,
  newDraft,
  type MovementDraft,
  type MovementLine,
  type MovementType,
} from "@finex/shared/movements/movements.form.js";
import { kindLabel } from "@finex/shared/movements/movements.format.js";
import { TransactionDetail } from "@finex/shared/transactions/transactions.schema.js";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useAccounts, useBudgets, useCategories } from "@/data/queries";
import { useApi, useCommand } from "@/data/query";
import { AccountPicker } from "@/features/accounts/AccountPicker";
import { CategoryPicker } from "@/features/categories/CategoryPicker";
import { BudgetPicker } from "@/features/planning/BudgetPicker";
import { AmountField } from "@/ui/AmountField";
import { Button } from "@/ui/Button";
import { DateField } from "@/ui/DateField";
import { Field } from "@/ui/Field";
import { Outcome } from "@/ui/Figures";
import { SectionTitle } from "@/ui/List";
import { Loading } from "@/ui/Loading";
import { FormError } from "@/ui/Notice";
import { PickRow, Toggle } from "@/ui/PickRow";
import { Segmented } from "@/ui/Segmented";
import { openSheet, Sheet, useSheet } from "@/ui/sheets";
import { color } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { kindLook } from "./kind";

const newTitle = "Nuevo movimiento";

export function NewMovementSheet(initial: { type?: MovementType; budget?: string }) {
  const accounts = useAccounts();
  const budgets = useBudgets();
  if (!accounts.data || !budgets.data) return <Sheet title={newTitle}><Loading of={[accounts, budgets]} /></Sheet>;
  return <MovementForm accounts={accounts.data} budgets={budgets.data.items} initial={newDraft(accounts.data, initial)} />;
}

export function EditMovementSheet({ id }: { id: string }) {
  const accounts = useAccounts();
  const budgets = useBudgets();
  const movement = useApi(`/transactions/${id}`, TransactionDetail);
  const debtId = movement.data?.debt_id;
  const debt = useApi(`/debts/${debtId}`, SourceDto, { enabled: !!debtId });
  if (!accounts.data || !budgets.data || !movement.data || (debtId && !debt.data)) {
    return <Sheet title="Editar movimiento"><Loading of={[accounts, budgets, movement, debt]} /></Sheet>;
  }
  return (
    <MovementForm
      accounts={accounts.data}
      budgets={budgets.data.items}
      initial={draftFrom(movement.data)}
      movement={movement.data}
      debt={debt.data}
    />
  );
}

interface MovementFormProps {
  accounts: readonly UpdatedAccount[];
  budgets: readonly BudgetDto[];
  initial: MovementDraft;
  /** The one being edited. */
  movement?: TransactionDetail;
  /** The debt it pays: it cannot pay more than what is left. */
  debt?: SourceDto;
}

function MovementForm({ accounts, budgets, initial, movement, debt }: MovementFormProps) {
  const { close } = useSheet();
  const { data: categories = [] } = useCategories();
  const save = useCommand(movementsCommands[movement ? "update-movement" : "create-movement"], close);
  const [draft, setDraft] = useState(initial);
  const update = (changes: Partial<MovementDraft>) => setDraft((current) => ({ ...current, ...changes }));
  const updateLine = (index: number, changes: Partial<MovementLine>) =>
    setDraft((current) => ({
      ...current,
      lines: current.lines.map((line, i) => (i === index ? { ...line, ...changes } : line)),
    }));

  const { type } = draft;
  const isTransfer = type === "transfer";
  const many = draft.lines.length > 1;
  const amounts = lineAmounts(draft);
  const problem = draftProblem(draft, movement, debt);
  const category = categories.find((item) => item.id === draft.category);
  const accountTitle = isTransfer ? "Llega a" : type === "income" ? "Entra en" : "Sale de";

  const accountRow = (title: string, id: string, onPick: (id: string) => void, except?: string) => {
    const account = accounts.find((item) => item.id === id);
    return (
      <PickRow
        label={title}
        value={account?.name ?? "Elige una cuenta"}
        arch={account?.color ?? null}
        onPress={() => openSheet(<AccountPicker title={title} value={id} except={except} onPick={onPick} />)}
      />
    );
  };

  const lineFields = (line: MovementLine, index: number) => {
    const last = index === draft.lines.length - 1;
    const amount = amounts[index] ?? null;
    return (
      // Lines have no identity of their own: they are only told apart by their place.
      <LineFrame
        key={index}
        title={many ? `${isTransfer ? "Destino" : "Línea"} ${index + 1}` : null}
        onRemove={() => update({ lines: draft.lines.filter((_, i) => i !== index) })}
      >
        {accountRow(accountTitle, line.account, (account) => updateLine(index, { account }), isTransfer ? draft.from : undefined)}
        {many ? (
          <Field
            label={last ? "Importe, el resto" : "Importe"}
            placeholder="0,00"
            keyboardType="decimal-pad"
            editable={!last}
            value={!last ? line.amount : amount === null ? "" : formatMoney(decimal(amount))}
            onChangeText={(text) => updateLine(index, { amount: text })}
          />
        ) : null}
        <PickRow
          label="Cuenta para"
          value={budgets.find((budget) => budget.id === line.budget)?.name ?? (line.budget ? "Presupuesto" : lineCopy[type].noBudget)}
          onPress={() =>
            openSheet(
              <BudgetPicker
                title="Cuenta para"
                type={type}
                value={line.budget}
                none={lineCopy[type].noBudget}
                onPick={(budget) => updateLine(index, { budget: budget ?? "" })}
              />,
            )
          }
        />
        {isTransfer ? null : (
          <Toggle
            label="Pendiente"
            hint="El saldo no cambia hasta que lo completes"
            value={line.pending}
            onChange={(pending) => updateLine(index, { pending })}
          />
        )}
      </LineFrame>
    );
  };

  return (
    <Sheet
      title={movement ? `Editar ${kindLabel(movement.kind).toLowerCase()}` : newTitle}
      footer={
        <Button
          grow
          label={save.pending ? "Guardando…" : movement ? "Guardar cambios" : "Guardar movimiento"}
          busy={save.pending}
          disabled={problem !== null}
          onPress={() => save.run({ movement_id: movement?.id ?? "", draft: JSON.stringify(draft) })}
        />
      }
    >
      {movement ? null : (
        <Segmented
          label="Tipo de movimiento"
          options={movementTypes}
          value={type}
          onChange={(next) => setDraft(changeType(draft, next, accounts, budgets))}
        />
      )}
      <AmountField
        label="Importe total"
        value={draft.total}
        onChange={(total) => update({ total })}
        color={isTransfer ? color.ink : kindLook[type].color}
      />
      <Field
        label="Concepto"
        value={draft.description}
        onChangeText={(description) => update({ description })}
        maxLength={200}
        placeholder="Compra, nómina, traspaso…"
      />
      <View style={{ height: 8 }} />
      {isTransfer ? accountRow("Sale de la cuenta", draft.from, (from) => setDraft((current) => changeFrom(current, from, accounts))) : null}
      {draft.lines.map(lineFields)}
      {isTransfer ? null : (
        <PickRow
          label="Categoría"
          value={category?.name ?? "Sin categoría"}
          arch={category ? category.color : undefined}
          onPress={() =>
            openSheet(
              <CategoryPicker title="Categoría" kind={type} value={draft.category} none="Sin categoría" onPick={(id) => update({ category: id })} />,
            )
          }
        />
      )}
      <DateField label="Fecha" value={draft.date} max={madridDay(new Date())} onChange={(date) => update({ date })} />
      <Button
        kind="secondary"
        icon="Plus"
        label="Dividir en otra línea"
        disabled={!canAddLine(draft, accounts)}
        onPress={() => setDraft(addLine(draft, accounts))}
        style={{ marginTop: 16 }}
      />
      <Txt size={13} color={problem ? color.inkMuted : color.petrol} style={{ marginTop: 10 }} accessibilityLiveRegion="polite">
        {problem ?? (many ? "Las líneas suman el total." : "Todo el importe va en una línea.")}
      </Txt>
      {movement ? <Outcome cells={draftOutcome(draft, accounts, movement, debt)} /> : null}
      <FormError>{save.error}</FormError>
    </Sheet>
  );
}

/** A line only needs a title, and a way out, when there are several. */
const LineFrame = ({ title, onRemove, children }: { title: string | null; onRemove: () => void; children: ReactNode }) => (
  <>
    {title ? <SectionTitle link={{ label: "Quitar", onPress: onRemove }} style={{ paddingTop: 24, paddingBottom: 2 }}>{title}</SectionTitle> : null}
    {children}
  </>
);
