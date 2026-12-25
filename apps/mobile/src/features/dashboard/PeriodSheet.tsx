import {
  datesPeriod,
  monthDays,
  periodPresets,
  periodRange,
  pickDay,
  rangeError,
  rangeLabel,
  weekdays,
  type Picked,
} from "@finex/shared/dashboard/dashboard.range.js";
import type { DashboardFilters } from "@finex/shared/dashboard/dashboard.types.js";
import { madridDay, monthLabel, shiftMonth } from "@finex/shared/dates.js";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/ui/Button";
import { Chip, Chips } from "@/ui/Chip";
import { Icon } from "@/ui/Icon";
import { Sheet, useSheet } from "@/ui/sheets";
import { Tap } from "@/ui/Tap";
import { color, target } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { showPeriod } from "./useDashboard";

const longDay = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** The period of the summary: a shortcut, applied at once, or days marked in the calendar. */
export function PeriodSheet({ filters }: { filters: DashboardFilters }) {
  const { close } = useSheet();
  const today = madridDay(new Date());
  const thisMonth = today.slice(0, 7);
  const [picked, setPicked] = useState<Picked>(() => periodRange(filters, today));
  const [month, setMonth] = useState((picked.to ?? picked.from).slice(0, 7));
  const range = { from: picked.from, to: picked.to ?? picked.from };
  const error = rangeError(range, today);
  const current = filters.period ?? (!filters.custom && filters.month === thisMonth ? "month" : null);
  const last = month >= thisMonth;
  const show = (period: string) => {
    showPeriod({ period });
    close();
  };
  const showMonth = () => {
    showPeriod({ month: last ? null : month });
    close();
  };
  return (
    <Sheet
      title="¿Qué fechas quieres ver?"
      error={error}
      footer={<Button grow disabled={!!error} label={`Ver ${rangeLabel(range)}`} onPress={() => show(datesPeriod(range))} />}
    >
      <Chips style={{ marginTop: 8 }}>
        {periodPresets.map(({ value, label }) => (
          <Chip key={value} label={label} on={value === current} onPress={() => show(value)} />
        ))}
      </Chips>
      <View style={styles.header}>
        <Tap onPress={() => setMonth(shiftMonth(month, -1))} accessibilityLabel="Mes anterior" style={styles.arrow}>
          <Icon name="CaretLeft" size={18} />
        </Tap>
        <Tap onPress={showMonth} style={styles.month}>
          <Txt font="semibold" size={14} color={color.petrol} accessibilityLiveRegion="polite" style={{ textDecorationLine: "underline" }}>
            Ver {monthLabel(month)}
          </Txt>
        </Tap>
        <Tap
          onPress={() => setMonth(shiftMonth(month, 1))}
          disabled={last}
          accessibilityLabel="Mes siguiente"
          accessibilityState={{ disabled: last }}
          style={[styles.arrow, last && { opacity: 0.3 }]}
        >
          <Icon name="CaretRight" size={18} />
        </Tap>
      </View>
      <View style={styles.grid}>
        {weekdays.map((day) => (
          <View key={day} style={styles.weekday} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Txt size={12} color={color.inkMuted}>{day}</Txt>
          </View>
        ))}
        {monthDays(month).map((day, index) => {
          if (!day) return <View key={index} style={styles.day} />;
          const end = day === range.from || day === range.to;
          const inside = day > range.from && day < range.to;
          const future = day > today;
          return (
            <Tap
              key={day}
              disabled={future}
              accessibilityLabel={longDay.format(new Date(`${day}T00:00:00Z`))}
              accessibilityState={{ selected: end || inside, disabled: future }}
              onPress={() => setPicked(pickDay(picked, day))}
              style={[styles.day, inside && { backgroundColor: color.parchment }, end && { backgroundColor: color.primary }, future && { opacity: 0.3 }]}
            >
              <Txt
                font={end || day === today ? "semibold" : "sans"}
                color={end ? color.ivory : day === today ? color.goldInk : color.ink}
                maxFontSizeMultiplier={1.2}
              >
                {Number(day.slice(8))}
              </Txt>
            </Tap>
          );
        })}
      </View>
      <Txt size={13} color={color.inkMuted} accessibilityLiveRegion="polite" style={{ marginTop: 10 }}>
        {picked.to === null ? "Ahora marca el último día, o déjalo en uno solo." : "Marca el primer día y el último."}
      </Txt>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { marginTop: 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  month: { flexShrink: 1, minHeight: target, justifyContent: "center" },
  arrow: { width: target, height: target, alignItems: "center", justifyContent: "center" },
  // Six weeks tall whatever the month: the sheet does not jump when it changes.
  grid: { flexDirection: "row", flexWrap: "wrap", alignContent: "flex-start", minHeight: 28 + target * 6 },
  weekday: { width: `${100 / 7}%`, height: 28, alignItems: "center", justifyContent: "center" },
  day: { width: `${100 / 7}%`, height: target, alignItems: "center", justifyContent: "center" },
});
