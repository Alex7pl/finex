import { ActivityIndicator, View } from "react-native";
import { Button } from "./Button";
import { color, gutter } from "./theme";
import { Txt } from "./Txt";

interface Source {
  isError: boolean;
  refetch: () => unknown;
}

/** What a screen shows until the queries it needs have data: a spinner, or what failed and a retry. */
export function Loading({ of }: { of: readonly Source[] }) {
  const failed = of.filter((query) => query.isError);
  return (
    <View style={{ paddingHorizontal: gutter, paddingVertical: 48, alignItems: "center", gap: 16 }}>
      {failed.length ? (
        <>
          <Txt color={color.inkSoft} accessibilityRole="alert" style={{ textAlign: "center" }}>
            No hemos podido cargar tus datos. Comprueba tu conexión e inténtalo de nuevo.
          </Txt>
          <Button label="Reintentar" kind="secondary" onPress={() => failed.forEach((query) => query.refetch())} />
        </>
      ) : (
        <ActivityIndicator color={color.goldInk} accessibilityLabel="Cargando" />
      )}
    </View>
  );
}
