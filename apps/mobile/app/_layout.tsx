import { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useFonts } from "expo-font";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { BricolageGrotesque_800ExtraBold } from "@expo-google-fonts/bricolage-grotesque/800ExtraBold";
import { SplashScreen, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { BrandIntro, shouldPlayBrandIntro } from "../src/components/brand-intro";
import { Splash } from "../src/components/splash";
import { colors } from "../src/constants/theme";
import { AuthProvider } from "../src/services/auth-context";
import { QueryProvider } from "../src/services/query";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    BricolageGrotesque_800ExtraBold,
  });
  const [introVisible, setIntroVisible] = useState(() => shouldPlayBrandIntro());
  const finished = useRef(false);
  const finishIntro = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    setIntroVisible(false);
  }, []);

  const ready = loaded || Boolean(error);
  useEffect(() => {
    if (!ready) return;
    void SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return <Splash />;

  return (
    <SafeAreaProvider>
      <QueryProvider>
        <AuthProvider>
          <View style={{ flex: 1 }}>
            <StatusBar style="dark" />
            <Stack screenOptions={{ headerShown: false, animation: "slide_from_right", contentStyle: { backgroundColor: colors.white } }} />
            {introVisible ? <BrandIntro onDone={finishIntro} /> : null}
          </View>
        </AuthProvider>
      </QueryProvider>
    </SafeAreaProvider>
  );
}
