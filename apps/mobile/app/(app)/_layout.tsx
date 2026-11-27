import { useEffect } from "react";
import { Platform, View } from "react-native";
import { Redirect, Stack } from "expo-router";
import { AndroidDrawerProvider } from "../../src/components/navigation/android-drawer";
import { ProviderPillBar } from "../../src/components/navigation/provider-pill-bar";
import { Splash } from "../../src/components/splash";
import { colors } from "../../src/constants/theme";
import { isProviderRole } from "../../src/lib/settings";
import { useAuth } from "../../src/services/auth-context";
import { useApiClient } from "../../src/services/api";

function SignedInStack() {
  const api = useApiClient();
  const { state } = useAuth();
  const provider = state.status === "signed-in" && isProviderRole(state.user.role);
  useEffect(() => {
    // Push is optional: load notifications only after sign-in so startup cannot die on FCM init.
    void import("../../src/services/push")
      .then(({ registerForPush }) => registerForPush(api))
      .catch(() => undefined);
  }, [api]);
  return (
    <AndroidDrawerProvider>
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false, animation: "slide_from_right", contentStyle: { backgroundColor: colors.white } }} />
        {Platform.OS === "ios" && provider ? <ProviderPillBar /> : null}
      </View>
    </AndroidDrawerProvider>
  );
}

export default function AppLayout() {
  const { state } = useAuth();
  if (state.status === "loading") return <Splash />;
  if (state.status === "verify-email") return <Redirect href="/(auth)/verify-email" />;
  if (state.status === "google-role") return <Redirect href="/(auth)/google-role" />;
  if (state.status !== "signed-in") return <Redirect href="/(auth)/login" />;
  return <SignedInStack />;
}
