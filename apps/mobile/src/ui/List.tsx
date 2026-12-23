import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import { Tap } from "./Tap";
import { color, gutter, target } from "./theme";
import { Heading, Txt } from "./Txt";

interface SectionTitleProps {
  children: string;
  /** Something about the section, on the right. */
  aside?: string;
  link?: { label: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
}

/** Opens a section; its link leads to everything the section is a part of. */
export const SectionTitle = ({ children, aside, link, style }: SectionTitleProps) => (
  <View style={[styles.title, style]}>
    <Heading style={{ flexShrink: 1 }}>{children}</Heading>
    {aside ? <Txt size={12} color={color.inkMuted}>{aside}</Txt> : null}
    {link ? <Door {...link} /> : null}
  </View>
);

/** A quiet link that goes somewhere else. */
export const Door = ({ label, tint = color.petrol, onPress }: { label: string; tint?: string; onPress: () => void }) => (
  <Tap onPress={onPress} accessibilityRole="link" style={styles.door}>
    <Txt size={13} color={tint}>{label}</Txt>
    <Icon name="CaretRight" size={13} color={tint} />
  </Tap>
);

export interface RowProps {
  title: string;
  /** Before the text: a date, an arch, an orb… */
  mark?: ReactNode;
  line?: string;
  lineColor?: string;
  value?: string;
  valueColor?: string;
  note?: string;
  onPress?: () => void;
  /** A button of its own at the end. */
  action?: { label: string; busy?: boolean; onPress: () => void };
}

/** One item: what it is, a line about it and its figure. */
export const Row = ({ title, mark, line, lineColor = color.inkMuted, value, valueColor, note, onPress, action }: RowProps) => (
  <View style={styles.row}>
    <Tap onPress={onPress} disabled={!onPress} accessible accessibilityRole={onPress ? "button" : "none"} style={styles.rowTap}>
      {mark}
      <View style={{ flex: 1 }}>
        <Txt font="medium" numberOfLines={1}>{title}</Txt>
        {line ? <Txt size={12} color={lineColor} numberOfLines={1} style={{ marginTop: 1 }}>{line}</Txt> : null}
      </View>
      {value || note ? (
        <View style={styles.figure}>
          {value ? <Txt font="serif" size={20} color={valueColor}>{value}</Txt> : null}
          {note ? <Txt size={12} color={color.inkMuted} style={{ marginTop: 2, textAlign: "right" }}>{note}</Txt> : null}
        </View>
      ) : null}
    </Tap>
    {action ? <Button kind="secondary" label={action.label} busy={action.busy} onPress={action.onPress} style={styles.rowAction} /> : null}
  </View>
);

/** Date at the start of a row. */
export const RowDate = ({ children }: { children: string }) => (
  <Txt size={12} color={color.inkMuted} style={{ width: 46 }}>{children}</Txt>
);

interface MenuRowProps {
  icon: IconName;
  label: string;
  hint?: string;
  /** At the end, what choosing it does. */
  end?: string;
  danger?: boolean;
  onPress: () => void;
}

/** One of the things that can be done, inside a sheet. */
export const MenuRow = ({ icon, label, hint, end, danger, onPress }: MenuRowProps) => (
  <Tap onPress={onPress} style={styles.menuRow}>
    <Icon name={icon} size={22} color={danger ? color.danger : color.ink} />
    <View style={{ flex: 1 }}>
      <Txt size={16} color={danger ? color.danger : color.ink}>{label}</Txt>
      {hint ? <Txt size={12} color={color.inkMuted} style={{ marginTop: 2 }}>{hint}</Txt> : null}
    </View>
    {end ? <Txt size={13} color={color.petrol}>{end}</Txt> : null}
  </Tap>
);

interface OptionRowProps {
  label: string;
  sub?: string;
  mark?: ReactNode;
  selected?: boolean;
  onPress: () => void;
  onEdit?: () => void;
}

/** One of the options of a picker, inside a sheet. */
export const OptionRow = ({ label, sub, mark, selected, onPress, onEdit }: OptionRowProps) => (
  <View style={[styles.option, selected && { backgroundColor: color.parchment }]}>
    <Tap onPress={onPress} accessibilityState={{ selected: !!selected }} style={styles.optionTap}>
      {mark}
      <View style={{ flex: 1 }}>
        <Txt size={16}>{label}</Txt>
        {sub ? <Txt size={12} color={color.inkMuted}>{sub}</Txt> : null}
      </View>
      {selected ? <Icon name="Check" color={color.petrol} /> : null}
    </Tap>
    {onEdit ? (
      <Tap onPress={onEdit} accessibilityLabel={`Editar ${label}`} style={styles.optionEdit}>
        <Icon name="PencilSimple" size={18} color={color.inkMuted} />
      </Tap>
    ) : null}
  </View>
);

interface EmptyProps {
  title?: string;
  children: string;
  action?: { label: string; onPress: () => void };
}

/** What a list says when it has nothing to show, and the way out. */
export const Empty = ({ title, children, action }: EmptyProps) => (
  <View style={styles.empty}>
    {title ? <Txt font="serifMedium" size={27} style={{ textAlign: "center" }} accessibilityRole="header">{title}</Txt> : null}
    <Txt size={14} color={color.inkMuted} style={{ textAlign: "center" }}>{children}</Txt>
    {action ? <Button label={action.label} onPress={action.onPress} style={{ marginTop: 8, alignSelf: "center" }} /> : null}
  </View>
);

const styles = StyleSheet.create({
  title: { paddingTop: 30, paddingBottom: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  door: { minHeight: target, marginVertical: -12, marginRight: -8, paddingHorizontal: 8, flexDirection: "row", alignItems: "center", gap: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: 1, borderBottomColor: color.stoneLine },
  rowTap: { flex: 1, minHeight: 64, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 12 },
  rowAction: { minHeight: target, paddingHorizontal: 10 },
  figure: { maxWidth: 160, alignItems: "flex-end" },
  menuRow: {
    minHeight: 58,
    marginHorizontal: -gutter,
    paddingHorizontal: gutter,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderBottomWidth: 1,
    borderBottomColor: color.stoneLine,
  },
  option: { marginHorizontal: -gutter, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: color.stoneLine },
  optionTap: { flex: 1, minHeight: 56, paddingLeft: gutter, paddingRight: 14, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 12 },
  optionEdit: { width: 52, height: 52, alignItems: "center", justifyContent: "center" },
  empty: { marginHorizontal: gutter, marginVertical: 28, paddingHorizontal: 20, paddingVertical: 26, gap: 8, borderWidth: 1, borderStyle: "dashed", borderColor: color.goldDeep },
});
