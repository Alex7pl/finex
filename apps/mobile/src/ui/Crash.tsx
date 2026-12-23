import type { ErrorBoundaryProps } from "expo-router";
import { View } from "react-native";
import { Button } from "./Button";
import { color, gutter } from "./theme";
import { Txt } from "./Txt";

/** What is left when a screen breaks: nothing is lost, and there is a way back. */
export const Crash = ({ retry }: ErrorBoundaryProps) => (
  <View style={{ flex: 1, padding: gutter, justifyContent: "center", gap: 12, backgroundColor: color.canvas }}>
    <Txt font="serif" size={36} accessibilityRole="header">Algo se ha roto</Txt>
    <Txt color={color.inkSoft}>No hemos podido enseñarte esta pantalla. Tus datos están a salvo.</Txt>
    <Button label="Volver a intentarlo" onPress={() => void retry()} style={{ marginTop: 8, alignSelf: "flex-start" }} />
  </View>
);
