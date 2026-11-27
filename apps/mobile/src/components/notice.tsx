import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, layout } from "../constants/theme";

const DEFAULT_NOTICE_MS = 4000;

export function Notice({
  message,
  tone = "danger",
  durationMs = DEFAULT_NOTICE_MS,
  onDismiss,
}: {
  message: string | null | undefined;
  tone?: "danger" | "success";
  /** How long the notice stays visible. Defaults to 4 seconds. */
  durationMs?: number;
  onDismiss?: () => void;
}) {
  const [visible, setVisible] = useState(Boolean(message));

  useEffect(() => {
    if (!message) {
      setVisible(false);
      return;
    }
    setVisible(true);
    const timer = setTimeout(() => {
      setVisible(false);
      onDismiss?.();
    }, durationMs);
    return () => clearTimeout(timer);
  }, [message, tone, durationMs, onDismiss]);

  if (!message || !visible) return null;
  return (
    <View style={[styles.box, tone === "success" && styles.success]} accessibilityRole="alert">
      <Text style={[styles.text, tone === "success" && styles.successText]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignSelf: "stretch",
    backgroundColor: colors.dangerBg,
    borderRadius: layout.controlRadius,
    paddingHorizontal: layout.gap,
    paddingVertical: 12,
  },
  text: { color: colors.danger, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  success: { backgroundColor: colors.soft },
  successText: { color: colors.charcoal },
});
