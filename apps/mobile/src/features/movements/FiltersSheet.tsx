import { kinds, states } from "@finex/shared/movements/movements.filters.js";
import { View } from "react-native";
import { useAccounts, useBudgets, useCategories } from "@/data/queries";
import { CategoryPicker } from "@/features/categories/CategoryPicker";
import { BudgetPicker } from "@/features/planning/BudgetPicker";
import { Button } from "@/ui/Button";
import { Chip, Chips } from "@/ui/Chip";
import { Field } from "@/ui/Field";
import { SectionTitle } from "@/ui/List";
import { PickRow } from "@/ui/PickRow";
import { Segmented } from "@/ui/Segmented";
import { openSheet, Sheet } from "@/ui/sheets";
import { changeFilters, clearFilters, movementFilters, openMovements } from "./filters";
import { useMovements } from "./useMovements";

const anyState = { value: "all", label: "Todos" } as const;
const orders = [
  { value: "date", label: "Más recientes" },
  { value: "amount", label: "Mayor importe" },
] as const;

/** What does not fit over the list. The list changes behind while choosing. */
export function FiltersSheet() {
  const filters = movementFilters.use();
  const { list } = useMovements();
  const { data: accounts = [] } = useAccounts();
  const { data: budgets } = useBudgets();
  const { data: categories = [] } = useCategories();
  const total = list.data?.pages[0]?.total;
  const budget = budgets?.items.find((item) => item.id === filters.budget);
  const category = categories.find((item) => item.id === filters.category);
  return (
    <Sheet
      title="Filtros"
      footer={
        <>
          <Button kind="secondary" label="Limpiar" onPress={clearFilters} />
          <Button
            grow
            label={total === undefined ? "Ver movimientos" : total === 1 ? "Ver 1 movimiento" : `Ver ${total} movimientos`}
            onPress={() => openMovements(filters)}
          />
        </>
      }
    >
      <SectionTitle style={{ paddingTop: 4 }}>Tipo</SectionTitle>
      <Chips>
        {kinds.map(({ label, value }) => (
          <Chip
            key={value}
            label={label}
            on={filters.kind === value}
            onPress={() => changeFilters({ kind: filters.kind === value ? null : value })}
          />
        ))}
      </Chips>
      {accounts.length ? (
        <>
          <SectionTitle style={{ paddingTop: 22 }}>Cuentas</SectionTitle>
          <Chips>
            {accounts.map((account) => {
              const on = filters.accounts.includes(account.id);
              return (
                <Chip
                  key={account.id}
                  label={account.name}
                  arch={account.color}
                  on={on}
                  onPress={() =>
                    changeFilters({ accounts: on ? filters.accounts.filter((id) => id !== account.id) : [...filters.accounts, account.id] })
                  }
                />
              );
            })}
          </Chips>
        </>
      ) : null}
      <View style={{ marginTop: 12 }}>
        <PickRow
          label="Presupuesto u objetivo"
          value={filters.budget ? (budget?.name ?? "Presupuesto") : "Cualquiera"}
          onPress={() =>
            openSheet(
              <BudgetPicker
                title="Presupuesto u objetivo"
                type="expense"
                value={filters.budget}
                none="Cualquiera"
                onPick={(id) => changeFilters({ budget: id })}
              />,
            )
          }
        />
        <PickRow
          label="Categoría"
          value={category?.name ?? "Cualquiera"}
          arch={category ? category.color : undefined}
          onPress={() =>
            openSheet(<CategoryPicker title="Categoría" value={filters.category} none="Cualquiera" onPick={(id) => changeFilters({ category: id })} />)
          }
        />
      </View>
      <SectionTitle style={{ paddingTop: 22 }}>Estado</SectionTitle>
      <Segmented
        label="Estado"
        options={[anyState, ...states]}
        value={filters.state ?? "all"}
        onChange={(state) => changeFilters({ state: state === "all" ? null : state })}
      />
      <SectionTitle style={{ paddingTop: 22, paddingBottom: 0 }}>Importe</SectionTitle>
      <Field label="Desde" value={filters.min} onChangeText={(min) => changeFilters({ min })} placeholder="0,00 €" keyboardType="decimal-pad" />
      <Field label="Hasta" value={filters.max} onChangeText={(max) => changeFilters({ max })} placeholder="0,00 €" keyboardType="decimal-pad" />
      <SectionTitle style={{ paddingTop: 22 }}>Ordenar</SectionTitle>
      <Segmented label="Ordenar" options={orders} value={filters.sort} onChange={(sort) => changeFilters({ sort })} />
    </Sheet>
  );
}
