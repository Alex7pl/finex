import { madridDay } from "@finex/shared/dates.js";
import DateTimePicker from "@expo/ui/community/datetime-picker";
import { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { Button } from "./Button";
import { PickRow } from "./PickRow";
import { color } from "./theme";
import { Txt } from "./Txt";

interface DateFieldProps {
  label: string;
  /** `YYYY-MM-DD`, or empty when it is optional and has none. */
  value: string;
  onChange: (value: string) => void;
  /** Last day that can be chosen. */
  max?: string;
  optional?: boolean;
}

/** Noon in UTC is the same day in Madrid all year round. */
const noon = (day: string) => new Date(`${day}T12:00:00Z`);
const longDay = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** A day of Madrid, chosen with the picker of the system. */
export function DateField({ label, value, onChange, max, optional }: DateFieldProps) {
  const [asking, setAsking] = useState(false);
  const picker = {
    value: noon(value || madridDay(new Date())),
    maximumDate: max ? noon(max) : undefined,
    accentColor: color.petrol,
    onValueChange: (_: unknown, date: Date) => { setAsking(false); onChange(madridDay(date)); },
  };
  if (Platform.OS === "android") {
    return (
      <>
        <PickRow label={label} value={value ? longDay.format(noon(value)) : "Sin fecha"} onPress={() => setAsking(true)} />
        {optional && value ? <Button kind="quiet" label="Quitar la fecha" onPress={() => onChange("")} /> : null}
        {asking ? <DateTimePicker {...picker} onDismiss={() => setAsking(false)} /> : null}
      </>
    );
  }
  return (
    <View style={styles.row}>
      <Txt size={16} style={{ flex: 1 }}>{label}</Txt>
      {value ? <DateTimePicker {...picker} display="compact" locale="es_ES" timeZoneName="Europe/Madrid" /> : null}
      {value && !optional ? null : (
        <Button
          kind="quiet"
          icon={value ? "X" : undefined}
          label={value ? undefined : "Elegir fecha"}
          accessibilityLabel={value ? `Quitar ${label.toLowerCase()}` : undefined}
          onPress={() => onChange(value ? "" : madridDay(new Date()))}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 62, flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: 1, borderBottomColor: color.border },
});
