import { CormorantGaramond_300Light } from "@expo-google-fonts/cormorant-garamond/300Light";
import { CormorantGaramond_300Light_Italic } from "@expo-google-fonts/cormorant-garamond/300Light_Italic";
import { CormorantGaramond_400Regular } from "@expo-google-fonts/cormorant-garamond/400Regular";
import { CormorantGaramond_400Regular_Italic } from "@expo-google-fonts/cormorant-garamond/400Regular_Italic";
import { CormorantGaramond_500Medium } from "@expo-google-fonts/cormorant-garamond/500Medium";
import { Geist_400Regular } from "@expo-google-fonts/geist/400Regular";
import { Geist_500Medium } from "@expo-google-fonts/geist/500Medium";
import { Geist_600SemiBold } from "@expo-google-fonts/geist/600SemiBold";
import { defaultFilters } from "@finex/shared/movements/movements.filters.js";
import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { queryClient } from "@/data/query";
import { useSession } from "@/data/session";
import { dashboardView, firstDashboardView, showPeriod } from "@/features/dashboard/useDashboard";
import { movementFilters } from "@/features/movements/filters";
import { firstPlanView, planView } from "@/features/plan/plan";
import { closeSheets, SheetHost } from "@/ui/sheets";
import { color, font } from "@/ui/theme";
import { ToastHost } from "@/ui/toasts";

export { Crash as ErrorBoundary } from "@/ui/Crash";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const signedIn = useSession() !== null;
  const [loaded, error] = useFonts({
    [font.sans]: Geist_400Regular,
    [font.medium]: Geist_500Medium,
    [font.semibold]: Geist_600SemiBold,
    [font.serif]: CormorantGaramond_400Regular,
    [font.serifLight]: CormorantGaramond_300Light,
    [font.serifMedium]: CormorantGaramond_500Medium,
    [font.italic]: CormorantGaramond_400Regular_Italic,
    [font.italicLight]: CormorantGaramond_300Light_Italic,
  });
  const ready = loaded || error !== null;

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  // However the session starts or ends, nothing of the previous one may stay on screen.
  useEffect(() => {
    closeSheets();
    if (signedIn) return;
    queryClient.clear();
    movementFilters.set(defaultFilters);
    planView.set(firstPlanView);
    dashboardView.set(firstDashboardView);
    showPeriod({ month: null });
  }, [signedIn]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <SheetHost>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.canvas } }}>
            <Stack.Protected guard={signedIn}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="plan/[section]/[id]" />
              {/* Its tiles are dragged from the edge that would go back. */}
              <Stack.Screen name="arrange" options={{ animation: "fade", gestureEnabled: false }} />
            </Stack.Protected>
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="welcome" options={{ animation: "fade" }} />
            </Stack.Protected>
          </Stack>
        </SheetHost>
        <ToastHost />
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
