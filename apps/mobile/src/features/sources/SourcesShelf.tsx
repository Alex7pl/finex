import { madridMonth } from "@finex/shared/dates.js";
import type { SourceKind } from "@finex/shared/ledger/ledger.schema.js";
import { sourcesCommands } from "@finex/shared/sources/sources.commands.js";
import { sourcesCopy } from "@finex/shared/sources/sources.copy.js";
import { matchesStatus, monthName, sourcesSummary } from "@finex/shared/sources/sources.metrics.js";
import { useAccounts, useSources } from "@/data/queries";
import { useAction } from "@/data/query";
import { missingAccount } from "@/features/accounts/missingAccount";
import { sourceLook } from "@/features/plan/look";
import { planView } from "@/features/plan/plan";
import { Shelf } from "@/features/plan/Shelf";
import { ShelfPage, Total } from "@/features/plan/ShelfPage";
import { Button } from "@/ui/Button";
import { Loading } from "@/ui/Loading";
import { openSheet } from "@/ui/sheets";
import { gutter } from "@/ui/theme";
import { SourceSheet } from "./SourceSheet";

/** Fixed incomes or debts. */
export function SourcesShelf({ kind }: { kind: SourceKind }) {
  const copy = sourcesCopy[kind];
  const month = madridMonth(new Date());
  const { status } = planView.use();
  const own = useSources(kind, month);
  // What comes in is compared with what goes out, and the other way round.
  const others = useSources(kind === "income" ? "debt" : "income", month);
  const accounts = useAccounts();
  const register = useAction(sourcesCommands(kind)["accrue-month"]);
  if (!own.data || !others.data) return <ShelfPage copy={copy}><Loading of={[own, others]} /></ShelfPage>;

  const { items } = own.data;
  const { eyebrow, todo, ...total } = sourcesSummary(kind, items, others.data.items, month);
  const b = items.filter(matchesStatus("b", month)).length;
  return (
    <ShelfPage copy={copy} eyebrow={eyebrow}>
      <Total label={copy.total} {...total} />
      {todo ? (
        <Button
          kind="secondary"
          icon="CalendarCheck"
          label={register.pending ? "Registrando…" : `Registrar ${monthName(month)} · ${todo}`}
          accessibilityHint={`Registra como ${copy.settled.toLowerCase()} lo de este mes que aún no está apuntado`}
          busy={register.pending}
          onPress={() => register.run({})}
          style={{ marginTop: 22, marginHorizontal: gutter }}
        />
      ) : null}
      <Shelf
        copy={copy}
        counts={{ all: items.length, a: items.length - b, b }}
        items={items.filter(matchesStatus(status, month)).map((item) => ({ id: item.id, look: sourceLook(item, month) }))}
        onAdd={() => { if (!missingAccount(accounts.data)) openSheet(<SourceSheet kind={kind} />); }}
      />
    </ShelfPage>
  );
}
