import { ActivityIndicator, StyleSheet, View } from "react-native";
import { colors } from "../constants/theme";
import { Logo } from "./logo";

/** Font-loading gate. Mark only until Bricolage is ready for the cinematic intro. */
export function Splash() {
  return (
    <View style={styles.screen}>
      <Logo variant="mark" />
      <ActivityIndicator color={colors.charcoal} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
});
