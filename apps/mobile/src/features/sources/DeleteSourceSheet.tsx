import type { SourceDto } from "@finex/shared/ledger/ledger.schema.js";
import { sourcesCommands } from "@finex/shared/sources/sources.commands.js";
import { deleteWarning, sourcesCopy } from "@finex/shared/sources/sources.copy.js";
import { router } from "expo-router";
import { useCommand } from "@/data/query";
import { Button } from "@/ui/Button";
import { DeleteActions } from "@/ui/DeleteActions";
import { Sheet, useSheet } from "@/ui/sheets";
import { color } from "@/ui/theme";
import { Txt } from "@/ui/Txt";

interface DeleteSourceSheetProps {
  item: SourceDto;
  /** Active and not paid off: pausing it may be all that is needed. */
  canPause: boolean;
}

/** Opened from the page of the income or debt, which goes away with it. */
export function DeleteSourceSheet({ item, canPause }: DeleteSourceSheetProps) {
  const { close } = useSheet();
  const commands = sourcesCommands(item.kind);
  const pause = useCommand(commands["toggle-source"], close);
  const remove = useCommand(commands["delete-source"], () => {
    close();
    router.back();
  });
  return (
    <Sheet
      title={sourcesCopy[item.kind].deleteTitle}
      error={remove.error ?? pause.error}
      footer={<DeleteActions pending={remove.pending} onDelete={() => remove.run({ source_id: item.id, source_name: item.name })} />}
    >
      <Txt size={14} color={color.inkSoft}>{deleteWarning(item, canPause)}</Txt>
      {canPause ? (
        <Button
          kind="secondary"
          label="Pausar en su lugar"
          busy={pause.pending}
          onPress={() => pause.run({ source_id: item.id, active: "false" })}
          style={{ marginTop: 16, alignSelf: "flex-start" }}
        />
      ) : null}
    </Sheet>
  );
}
