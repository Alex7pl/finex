import { madridMonth } from "@finex/shared/dates.js";
import type { SourceDto, SourceKind } from "@finex/shared/ledger/ledger.schema.js";
import { sourcesCommands } from "@finex/shared/sources/sources.commands.js";
import { interestModes, paymentModes, sourcesCopy } from "@finex/shared/sources/sources.copy.js";
import { interestHelp, parseSourceForm, sourceFields } from "@finex/shared/sources/sources.form.js";
import { planPreview } from "@finex/shared/sources/sources.metrics.js";
import { useState } from "react";
import { View } from "react-native";
import { useAccounts, useCategories } from "@/data/queries";
import { useCommand } from "@/data/query";
import { AccountPicker } from "@/features/accounts/AccountPicker";
import { CategoryPicker } from "@/features/categories/CategoryPicker";
import { openPlanItem, showSection } from "@/features/plan/plan";
import { Button } from "@/ui/Button";
import { Chip, Chips } from "@/ui/Chip";
import { DateField } from "@/ui/DateField";
import { Field } from "@/ui/Field";
import { SectionTitle } from "@/ui/List";
import { Note } from "@/ui/Notice";
import { PickRow } from "@/ui/PickRow";
import { openSheet, Sheet, useSheet } from "@/ui/sheets";
import { color } from "@/ui/theme";
import { Txt } from "@/ui/Txt";

interface SourceSheetProps {
  kind: SourceKind;
  /** The one being edited; without it, a new one is created. */
  item?: SourceDto;
}

export function SourceSheet({ kind, item }: SourceSheetProps) {
  const { close } = useSheet();
  const copy = sourcesCopy[kind];
  const { data: accounts = [] } = useAccounts();
  const { data: categories = [] } = useCategories();
  const save = useCommand(sourcesCommands(kind)["save-source"], ({ id }) => {
    close();
    if (item || !id) return;
    showSection(copy.section);
    openPlanItem(copy.section, id);
  });
  const [fields, setFields] = useState(() => ({ ...sourceFields(item), account_id: item?.account_id ?? accounts[0]?.id ?? "" }));
  type Name = keyof typeof fields;
  const set = (name: Name) => (value: string) => setFields((current) => ({ ...current, [name]: value }));

  const atMaturity = kind === "debt" && fields.mode === "end";
  const withTotal = kind === "debt" && fields.mode !== "open";
  const month = madridMonth(new Date());
  // The same reading the command does: what is not valid yet shows no preview.
  const parsed = parseSourceForm(kind, new Map(Object.entries(fields)), month);
  const preview = parsed.ok && parsed.draft ? planPreview(parsed.draft, month, item) : null;
  const account = accounts.find(({ id }) => id === fields.account_id);
  const category = categories.find(({ id }) => id === fields.category_id);

  const written = (name: Name) => ({ value: fields[name], onChangeText: set(name) });
  const amount = (name: Name) => ({ ...written(name), keyboardType: "decimal-pad", placeholder: "0,00" }) as const;
  const choice = (title: string, name: Name, options: readonly { value: string; label: string }[]) => (
    <>
      <SectionTitle style={{ paddingTop: 20 }}>{title}</SectionTitle>
      <Chips>
        {options.map(({ value, label }) => (
          <Chip key={value} label={label} on={fields[name] === value} onPress={() => set(name)(value)} />
        ))}
      </Chips>
    </>
  );
  return (
    <Sheet
      title={item ? `${copy.edit} ${item.name}` : copy.create}
      error={save.error}
      footer={
        <Button
          grow
          label={save.pending ? "Guardando…" : item ? "Guardar cambios" : copy.submit}
          busy={save.pending}
          onPress={() => save.run({ ...fields, source_id: item?.id ?? "" })}
        />
      }
    >
      <Field label="Nombre" {...written("name")} maxLength={100} placeholder={copy.namePlaceholder} />
      {kind === "debt" ? choice("Cómo se paga", "mode", paymentModes) : null}
      {atMaturity ? null : <Field large label={copy.amountLabel} {...amount("amount")} />}
      {withTotal ? (
        <>
          <Field
            label="Capital que debes"
            {...amount("capital")}
            note={item?.transaction_count ? "Es lo que debías al apuntarla: cambiarlo no recalcula los pagos ya hechos." : undefined}
          />
          {choice("Intereses", "interest_mode", interestModes)}
          {fields.interest_mode === "rate" ? <Field label="Tipo de interés anual (%)" {...amount("rate")} placeholder="6,5" /> : null}
          {fields.interest_mode === "amount" ? <Field label="Intereses en total (€)" {...amount("interests")} /> : null}
          <Txt size={12} color={color.inkMuted} style={{ marginTop: 8 }}>{interestHelp(fields.interest_mode, atMaturity)}</Txt>
          <DateField
            label={atMaturity ? "Vencimiento" : "Fecha límite (opcional)"}
            value={fields.time_limit}
            onChange={set("time_limit")}
            optional
          />
        </>
      ) : null}
      <View style={{ height: 12 }} />
      <PickRow
        label={copy.accountForm}
        value={account?.name ?? "Elige una cuenta"}
        arch={account?.color ?? null}
        onPress={() => openSheet(<AccountPicker title={copy.accountForm} value={fields.account_id} onPick={set("account_id")} />)}
      />
      <PickRow
        label="Categoría (opcional)"
        value={category?.name ?? "Sin categoría"}
        arch={category ? category.color : undefined}
        onPress={() =>
          openSheet(
            <CategoryPicker
              title="Categoría"
              kind={kind === "income" ? "income" : "expense"}
              value={fields.category_id || null}
              none="Sin categoría"
              onPick={(id) => set("category_id")(id ?? "")}
            />,
          )
        }
      />
      {withTotal && preview ? <Note>{preview.text}</Note> : null}
    </Sheet>
  );
}
