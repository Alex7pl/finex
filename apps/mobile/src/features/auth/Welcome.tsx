import { StatusBar } from "expo-status-bar";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, G, Path } from "react-native-svg";
import { FinexSymbol } from "@/ui/FinexSymbol";
import { sphere } from "@/ui/gradients";
import { openSheet } from "@/ui/sheets";
import { Tap } from "@/ui/Tap";
import { color } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { AuthSheet } from "./AuthSheet";

/** Size the scene is drawn at; it grows as a whole to cover any phone. */
const scene = { width: 390, height: 844 };

export function Welcome() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const scale = Math.max(width / scene.width, height / scene.height);
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.scene,
          { left: (width - scene.width) / 2, top: (height - scene.height) / 2, transform: [{ scale }] },
        ]}
      >
        <Svg width={scene.width} height={scene.height} viewBox="0 0 390 844">
          <Path d="M286 0V318" stroke={color.gold} />
          <G transform="translate(0 -66)">
            <Path d="M0 503L74 517V624L0 646Z" fill="#c9ae84" />
            <Path d="M18 640V560C18 532 48 536 48 566V631Z" fill="#1a120d" />
            <Path d="M74 517L92 512V617L74 624Z" fill="#8f7452" />
            <Path d="M74 624L390 668V700L0 646Z" fill="#2b140c" opacity={0.38} />
            <Path d="M150 676L262 690L264 685L154 673Z" fill="#2b140c" opacity={0.5} />
            <Circle cx={150} cy={650} r={4.4} fill="#1a120d" />
            <Path d="M145 656H155L157 676H143Z" fill="#1a120d" />
          </G>
          <Path d="M155 595C192 580 262 526 285 450" fill="none" stroke={color.gold} />
        </Svg>
        <View style={styles.sun} />
      </View>

      <View style={[styles.copy, { top: insets.top + 25 }]}>
        <View style={styles.brand}>
          <FinexSymbol size={26} onDark />
          <Txt size={19} font="semibold" color={color.ivory}>FineX</Txt>
        </View>
        <Txt font="serifLight" size={50} color="#f4eddf" accessibilityRole="header" style={styles.claim}>
          Sostén{"\n"}el hilo{"\n"}
          <Txt font="italicLight" size={50} color={color.gold}>de tu dinero.</Txt>
        </Txt>
      </View>

      <View style={[styles.actions, { bottom: Math.max(insets.bottom, 16) + 10 }]}>
        <Txt color={color.ivory}>Crea tu espacio privado en menos de un minuto. Sin tarjetas ni compromisos.</Txt>
        <Tap onPress={() => openSheet(<AuthSheet mode="register" />)} style={[styles.button, { marginTop: 16, backgroundColor: color.gold }]}>
          <Txt size={16} font="medium" color="#1a140c">Crear mi cuenta</Txt>
        </Tap>
        <Tap onPress={() => openSheet(<AuthSheet mode="login" />)} style={[styles.button, styles.outlined]}>
          <Txt size={16} color={color.ivory}>Iniciar sesión</Txt>
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: "hidden", backgroundColor: color.night },
  scene: {
    position: "absolute",
    ...scene,
    backgroundImage:
      "linear-gradient(180deg, #0a151b 0%, #15323b 26%, #2f5157 46%, #8c8269 58%, #c9a47a 66%, #b8683b 66%, #94482a 78%, #4a2216 100%)",
  },
  sun: {
    position: "absolute",
    left: 220,
    top: 318,
    width: 132,
    height: 132,
    borderRadius: 66,
    backgroundImage: sphere.gold,
    boxShadow: "0 0 90px 26px rgba(244,228,190,0.22)",
  },
  copy: { position: "absolute", left: 24, right: 24 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  claim: { marginTop: 36, letterSpacing: -1.2, lineHeight: 50 },
  actions: { position: "absolute", left: 24, right: 24 },
  button: { minHeight: 52, alignItems: "center", justifyContent: "center" },
  outlined: { marginTop: 10, borderWidth: 1, borderColor: "rgba(241,233,218,0.4)" },
});
