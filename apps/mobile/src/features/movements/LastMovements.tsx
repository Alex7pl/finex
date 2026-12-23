import { shortDate } from "@finex/shared/dates.js";
import type { MovementFilters } from "@finex/shared/movements/movements.filters.js";
import { destinations, movementTitle, transactionAmount } from "@finex/shared/movements/movements.format.js";
import type { TransactionList, TransactionListItem } from "@finex/shared/transactions/transactions.schema.js";
import type { UseQueryResult } from "@tanstack/react-query";
import { StyleSheet, View } from "react-native";
import { Row, RowDate, SectionTitle, type RowProps } from "@/ui/List";
import { Loading } from "@/ui/Loading";
import { openSheet } from "@/ui/sheets";
import { color, gutter } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { openMovements } from "./filters";
import { kindLook } from "./kind";
import { MovementDetailSheet } from "./MovementDetailSheet";

interface LastMovementsProps {
  title: string;
  movements: UseQueryResult<typeof TransactionList.Type>;
  /** What the Movements tab shows when all of them are asked for. */
  filters: Partial<MovementFilters>;
  /** What changes in the row of each one. */
  row?: (movement: TransactionListItem) => Partial<RowProps>;
}

/** The latest movements of something, inside its own page. */
export const LastMovements = ({ title, movements, filters, row }: LastMovementsProps) => (
  <>
    <SectionTitle style={{ paddingHorizontal: gutter }} link={{ label: "Ver todos", onPress: () => openMovements(filters) }}>{title}</SectionTitle>
    {!movements.data ? (
      <Loading of={[movements]} />
    ) : movements.data.items.length ? (
      <View style={styles.rows}>
        {movements.data.items.map((movement) => (
          <Row
            key={movement.id}
            mark={<RowDate>{shortDate(movement.created_at)}</RowDate>}
            title={movementTitle(movement)}
            line={destinations(movement).map((account) => account.name).join(", ")}
            value={transactionAmount(movement)}
            valueColor={kindLook[movement.kind].color}
            onPress={() => openSheet(<MovementDetailSheet id={movement.id} />)}
            {...row?.(movement)}
          />
        ))}
      </View>
    ) : (
      <Txt size={14} color={color.inkMuted} style={{ paddingHorizontal: gutter }}>Nada registrado todavía.</Txt>
    )}
  </>
);

const styles = StyleSheet.create({
  rows: { paddingHorizontal: gutter, paddingVertical: 4, backgroundColor: color.surface },
});
