import { StyleSheet, View } from "react-native";
import { Orb } from "@/ui/Orb";
import { color, gutter } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import type { PlanLook } from "./look";

/** The orb of an item, hanging from the thread, and what it says. */
export const Hero = ({ look, note }: { look: PlanLook; /** How to read the orb. */ note: string | null }) => (
  <View style={styles.root}>
    <View style={styles.thread} />
    <View style={styles.glow}><Orb size={172} {...look.orb} /></View>
    <Txt font="serif" size={54} color={look.bigColor} style={{ marginTop: 22 }}>{look.big}</Txt>
    <Txt size={14} color={color.inkSoft} style={[styles.text, { marginTop: 6 }]}>{look.sub}</Txt>
    <Txt size={14} font="medium" color={look.tint} style={[styles.text, { marginTop: 4 }]}>
      {look.pending ? `${look.line} · ${look.pending}` : look.line}
    </Txt>
    {note ? <Txt size={12} color={color.inkMuted} style={[styles.text, { marginTop: 8, maxWidth: 280 }]}>{note}</Txt> : null}
  </View>
);

const styles = StyleSheet.create({
  root: { paddingTop: 22, paddingHorizontal: gutter, alignItems: "center" },
  thread: { width: 1, height: 34, backgroundImage: "linear-gradient(180deg, rgba(179,138,78,0), #b38a4e)" },
  glow: { borderRadius: 86, boxShadow: "0 0 60px 12px rgba(221,191,138,0.45)" },
  text: { textAlign: "center" },
});
