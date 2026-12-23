import type { CategoryDto } from "@finex/shared/categories/categories.schema.js";
import { movementsCommands } from "@finex/shared/movements/movements.commands.js";
import { searchOptions } from "@finex/shared/search.js";
import { useState } from "react";
import { View } from "react-native";
import { useCategories } from "@/data/queries";
import { useCommand } from "@/data/query";
import { Arch } from "@/ui/Arch";
import { Icon } from "@/ui/Icon";
import { OptionRow } from "@/ui/List";
import { FormError } from "@/ui/Notice";
import { SearchField } from "@/ui/SearchField";
import { openSheet, Sheet, useSheet } from "@/ui/sheets";
import { color } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { CategorySheet } from "./CategorySheet";

interface CategoryPickerProps {
  title: string;
  /** Without one, it only looks among all of them: a new one needs a kind. */
  kind?: CategoryDto["kind"];
  value: string | null;
  /** What choosing none of them is called. */
  none: string;
  onPick: (id: string | null) => void;
}

export function CategoryPicker({ title, kind, value, none, onPick }: CategoryPickerProps) {
  const { close } = useSheet();
  const { data: categories = [] } = useCategories();
  const [query, setQuery] = useState("");
  const pick = (id: string | null) => { onPick(id); close(); };
  const create = useCommand(movementsCommands["create-category"], (result) => pick(result.category!.id));
  const name = query.trim();
  const { matches, canCreate } = searchOptions(
    categories.filter((category) => !kind || category.kind === kind).map((category) => ({ label: category.name, category })),
    query,
  );
  return (
    <Sheet title={title}>
      <SearchField
        label={`Buscar en ${title}`}
        placeholder={kind ? "Busca o escribe una nueva" : "Buscar"}
        value={query}
        onChange={setQuery}
      />
      <View style={{ height: 8 }} />
      {name ? null : <OptionRow label={none} selected={!value} onPress={() => pick(null)} />}
      {matches.map(({ label, category }) => (
        <OptionRow
          key={category.id}
          label={label}
          mark={<Arch color={category.color} width={15} height={20} />}
          selected={category.id === value}
          onPress={() => pick(category.id)}
          onEdit={kind ? () => openSheet(<CategorySheet category={category} />) : undefined}
        />
      ))}
      {kind && canCreate ? (
        <OptionRow
          label={`Crear «${name}»`}
          mark={<Icon name="Plus" size={18} color={color.goldInk} />}
          onPress={() => { if (!create.pending) create.run({ name, kind }); }}
        />
      ) : matches.length ? null : (
        <Txt size={13} color={color.inkMuted} style={{ marginTop: 12 }}>Sin coincidencias</Txt>
      )}
      <FormError>{create.error}</FormError>
    </Sheet>
  );
}
