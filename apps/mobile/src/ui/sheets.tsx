import { createContext, Fragment, useContext, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type HostInstance,
  type ScrollViewInstance,
} from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { createStore } from "@/store";
import { Icon } from "./Icon";
import { FormError } from "./Notice";
import { Tap } from "./Tap";
import { cinema, color, fluid, gutter, target } from "./theme";
import { Txt } from "./Txt";

/* The web's dialogs, as sheets that come up from the bottom and can be stacked. Any code opens one
   with `openSheet(<TransferSheet />)`; the content is a component that renders a `Sheet`. */

interface OpenSheet {
  key: number;
  content: ReactElement;
  /** Grows when the content is swapped, so the new one starts clean. */
  version: number;
  closing: boolean;
}

const sheets = createStore<readonly OpenSheet[]>([]);
let lastKey = 0;

const change = (key: number, next: (sheet: OpenSheet) => OpenSheet) =>
  sheets.set(sheets.get().map((sheet) => (sheet.key === key ? next(sheet) : sheet)));
const remove = (key: number) => sheets.set(sheets.get().filter((sheet) => sheet.key !== key));
const close = (key: number) => {
  Keyboard.dismiss();
  change(key, (sheet) => ({ ...sheet, closing: true }));
};

export function openSheet(content: ReactElement) {
  Keyboard.dismiss();
  sheets.set([...sheets.get(), { key: ++lastKey, content, version: 0, closing: false }]);
}
export function closeSheets() {
  Keyboard.dismiss();
  sheets.set(sheets.get().map((sheet) => ({ ...sheet, closing: true })));
}

interface SheetControl {
  close: () => void;
  /** Changes what this sheet shows without closing it. */
  swap: (content: ReactElement) => void;
  drag: ReturnType<typeof usePanGesture>;
}
const SheetContext = createContext<SheetControl | null>(null);

/** The sheet a component is inside of. */
export function useSheet() {
  const sheet = useContext(SheetContext);
  if (!sheet) throw new Error("useSheet needs a sheet around it");
  return sheet;
}

/** Wraps every screen of the app and puts the sheets over them. */
export function SheetHost({ children }: { children: ReactNode }) {
  const open = sheets.use();
  const top = open.findLast((sheet) => !sheet.closing);

  useEffect(() => {
    if (!top) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      close(top.key);
      return true;
    });
    return () => back.remove();
  }, [top]);

  return (
    <>
      <View style={{ flex: 1 }} {...reachable(!top)}>{children}</View>
      {open.map((sheet, depth) => (
        <Frame key={sheet.key} id={sheet.key} closing={sheet.closing} depth={depth} hidden={!!top && sheet !== top}>
          <Fragment key={sheet.version}>{sheet.content}</Fragment>
        </Frame>
      ))}
    </>
  );
}

/** A screen reader must not reach what a sheet covers. */
const reachable = (yes: boolean) =>
  ({ accessibilityElementsHidden: !yes, importantForAccessibility: yes ? "auto" : "no-hide-descendants" }) as const;

function Frame({ id, closing, depth, hidden, children }: {
  id: number;
  closing: boolean;
  depth: number;
  hidden: boolean;
  children: ReactNode;
}) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  /** How far below its place the sheet is. */
  const below = useSharedValue(height);

  useEffect(() => {
    below.set(
      closing
        ? withTiming(height, { duration: 240, easing: fluid }, () => scheduleOnRN(remove, id))
        : withTiming(0, { duration: 420, easing: cinema }),
    );
  }, [below, closing, height, id]);

  const drag = usePanGesture({
    onUpdate: ({ translationY }) => below.set(Math.max(0, translationY)),
    onDeactivate: ({ translationY, velocityY }) => {
      if (translationY > 100 || (translationY > 20 && velocityY > 900)) scheduleOnRN(close, id);
      else below.set(withTiming(0, { duration: 260, easing: fluid }));
    },
  });
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: below.get() }] }));
  const backdrop = useAnimatedStyle(() => ({ opacity: interpolate(below.get(), [0, height * 0.7], [1, 0], "clamp") }));

  const control: SheetControl = {
    close: () => close(id),
    swap: (content) => change(id, (sheet) => ({ ...sheet, content, version: sheet.version + 1 })),
    drag,
  };

  return (
    <View style={StyleSheet.absoluteFill} {...reachable(!hidden)} onAccessibilityEscape={control.close}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(13,26,33,0.62)" }, backdrop]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={control.close} accessible={false} />
      </Animated.View>
      <KeyboardAvoidingView
        behavior="padding"
        pointerEvents="box-none"
        style={[styles.stage, { paddingTop: insets.top + (depth ? 97 : 21) }]}
      >
        <Animated.View style={[styles.panel, panel]}>
          <View style={styles.thread} />
          <View style={styles.crown} />
          <View style={styles.node} />
          <SheetContext value={control}>{children}</SheetContext>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Whether the keyboard is up; `onShown` runs once it is in its place. */
function useKeyboard(onShown: () => void) {
  const [open, setOpen] = useState(false);
  const shown = useRef(onShown);
  shown.current = onShown;
  useEffect(() => {
    const listeners = [
      Keyboard.addListener("keyboardDidShow", () => { setOpen(true); shown.current(); }),
      Keyboard.addListener("keyboardDidHide", () => setOpen(false)),
    ];
    return () => listeners.forEach((listener) => listener.remove());
  }, []);
  return open;
}

interface SheetProps {
  title: string;
  eyebrow?: string;
  /** Why the last action failed. Stays in sight, next to the button that was pressed. */
  error?: string | null;
  /** Actions that stay in sight while the content scrolls. */
  footer?: ReactNode;
  children?: ReactNode;
}

/** What goes inside an open sheet: title, content that scrolls and actions. */
export function Sheet({ title, eyebrow, error, footer, children }: SheetProps) {
  const insets = useSafeAreaInsets();
  const { close, drag } = useSheet();
  const scroll = useRef<ScrollViewInstance>(null);
  const content = useRef<HostInstance>(null);
  const typing = useKeyboard(() => {
    // The sheet has just shrunk to stay over the keyboard and may have cut the field being written.
    if (!content.current) return;
    TextInput.State.currentlyFocusedInput()?.measureLayout(content.current, (_, y) => scroll.current?.scrollTo({ y: y - 32 }));
  });
  const bottom = typing ? 12 : Math.max(insets.bottom, 16);
  return (
    <>
      <GestureDetector gesture={drag}>
        <View style={styles.header}>
          <View style={styles.grabber} />
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              {eyebrow ? <Txt size={12} color={color.inkMuted}>{eyebrow}</Txt> : null}
              <Txt font="serifMedium" size={29} accessibilityRole="header">{title}</Txt>
            </View>
            <Tap onPress={close} accessibilityLabel="Cerrar" style={styles.close}>
              <Icon name="X" color={color.inkSoft} />
            </Tap>
          </View>
        </View>
      </GestureDetector>
      <ScrollView
        ref={scroll}
        style={styles.scroll}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 4, paddingBottom: footer ? 18 : bottom + 6 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View ref={content} collapsable={false}>{children}</View>
      </ScrollView>
      <FormError>{error}</FormError>
      {footer ? <View style={[styles.footer, { paddingBottom: bottom }]}>{footer}</View> : null}
    </>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, justifyContent: "flex-end" },
  panel: { flexShrink: 1, backgroundColor: color.background, marginTop: 22 },
  // An ellipse as wide as the sheet: its upper half is the arch the web draws with border-radius.
  crown: { position: "absolute", left: 0, right: 0, top: -22, height: 44, borderRadius: "50%", backgroundColor: color.background },
  thread: {
    position: "absolute",
    left: "50%",
    bottom: "100%",
    marginBottom: 22,
    width: 1,
    height: 900,
    backgroundImage: "linear-gradient(180deg, rgba(221,191,138,0.25), #ddbf8a)",
  },
  node: {
    position: "absolute",
    left: "50%",
    top: -26,
    width: 9,
    height: 9,
    marginLeft: -4,
    borderRadius: 5,
    backgroundColor: color.gold,
    boxShadow: "0 0 10px rgba(221,191,138,0.8)",
  },
  header: { marginTop: -22, paddingTop: 12, paddingBottom: 8, paddingLeft: gutter, paddingRight: 8 },
  // Pulled back by what the side paddings differ, to stay under the thread.
  grabber: { alignSelf: "center", width: 40, height: 4, marginLeft: 8 - gutter, marginBottom: 8, borderRadius: 2, backgroundColor: color.stoneStrong },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  close: { width: target, height: target, alignItems: "center", justifyContent: "center" },
  scroll: { flexGrow: 0, flexShrink: 1 },
  footer: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: gutter,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: color.border,
    backgroundColor: color.background,
  },
});
