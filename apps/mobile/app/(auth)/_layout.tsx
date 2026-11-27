import { Redirect, Stack } from "expo-router";
import { Splash } from "../../src/components/splash";
import { colors } from "../../src/constants/theme";
import { useAuth } from "../../src/services/auth-context";

export default function AuthLayout() {
  const { state } = useAuth();
  if (state.status === "loading") return <Splash />;
  if (state.status === "signed-in") return <Redirect href="/(app)" />;
  return <Stack screenOptions={{ headerShown: false, animation: "slide_from_right", contentStyle: { backgroundColor: colors.white } }} />;
}
