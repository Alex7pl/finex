import type { CategoryDto } from "@finex/shared/categories/categories.schema.js";
import { movementsCommands } from "@finex/shared/movements/movements.commands.js";
import { useState } from "react";
import { useCommand } from "@/data/query";
import { Button } from "@/ui/Button";
import { ColorPicker, firstColor } from "@/ui/ColorPicker";
import { Field } from "@/ui/Field";
import { FormError } from "@/ui/Notice";
import { Sheet, useSheet } from "@/ui/sheets";
import { color } from "@/ui/theme";
import { Txt } from "@/ui/Txt";

export function CategorySheet({ category }: { category: CategoryDto }) {
  const { close } = useSheet();
  const save = useCommand(movementsCommands["update-category"], close);
  const [name, setName] = useState(category.name);
  const [chosen, setChosen] = useState(firstColor(category.color));
  return (
    <Sheet
      title="Editar categoría"
      footer={
        <Button
          grow
          label={save.pending ? "Guardando…" : "Guardar cambios"}
          busy={save.pending}
          onPress={() => save.run({ category_id: category.id, name, color: chosen })}
        />
      }
    >
      <Field label="Nombre" value={name} onChangeText={setName} maxLength={100} />
      <ColorPicker value={chosen} onChange={setChosen} current={category.color} />
      <Txt size={13} color={color.inkMuted} style={{ marginTop: 14 }}>Cambia en todos los movimientos que ya la usan.</Txt>
      <FormError>{save.error}</FormError>
    </Sheet>
  );
}
