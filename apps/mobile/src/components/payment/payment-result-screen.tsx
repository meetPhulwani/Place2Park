import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import CheckCircle2 from "lucide-react-native/icons/check-circle-2";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import Clock3 from "lucide-react-native/icons/clock-3";
import { colors, fonts, layout, type } from "../../constants/theme";
import { formatInr } from "../../lib/money";

export type PaymentResultKind = "success" | "failed" | "cancelled" | "pending";

export function PaymentResultScreen({
  kind,
  bookingCode,
  amountPaise,
  message,
  onDone,
  onRetry,
}: {
  kind: PaymentResultKind;
  bookingCode: string;
  amountPaise?: number | null;
  message?: string | null;
  onDone: () => void;
  onRetry?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const title =
    kind === "success"
      ? "Payment Successful"
      : kind === "failed"
        ? "Payment Failed"
        : kind === "cancelled"
          ? "Payment Cancelled"
          : "Payment Processing";
  const body =
    kind === "success"
      ? [
          amountPaise != null && amountPaise > 0 ? `Amount paid ${formatInr(amountPaise)}` : null,
          bookingCode ? `Booking ${bookingCode}` : null,
          "Your booking is confirmed.",
        ]
          .filter(Boolean)
          .join("\n")
      : kind === "pending"
        ? "We’re confirming your payment with the server. This can take a moment. Your booking stays unpaid until verification finishes."
        : kind === "cancelled"
          ? "Checkout was closed. Your reservation is still unpaid."
          : message?.trim() || "Payment could not be completed. Your booking is still unpaid.";
  const Icon = kind === "success" ? CheckCircle2 : kind === "pending" ? Clock3 : CircleAlert;
  const iconColor = kind === "success" ? colors.blue : kind === "pending" ? colors.muted : colors.danger;

  return (
    <View
      style={[
        styles.fill,
        {
          paddingTop: Math.max(insets.top, layout.gap) + layout.gap,
          paddingBottom: Math.max(insets.bottom, layout.gap) + layout.gap,
        },
      ]}
      accessibilityViewIsModal
    >
      <View style={styles.content}>
        <Icon color={iconColor} size={56} strokeWidth={2} accessibilityLabel={title} />
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>{body}</Text>
        {kind === "success" ? <Text style={styles.hint}>Continuing automatically…</Text> : null}
      </View>
      <View style={styles.actions}>
        {kind === "failed" && onRetry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retry Payment"
            onPress={onRetry}
            style={({ pressed }) => [styles.retry, pressed && styles.retryPressed]}
          >
            <Text style={styles.retryLabel}>Retry Payment</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Done"
          onPress={onDone}
          style={({ pressed }) => [styles.done, pressed && styles.donePressed]}
        >
          <Text style={styles.doneLabel}>Done</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: colors.white,
    paddingHorizontal: layout.screen,
    justifyContent: "space-between",
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: layout.gap,
    paddingVertical: layout.gap,
  },
  title: { ...type.screen, textAlign: "center" },
  body: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
  hint: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
  actions: { gap: layout.tight, alignSelf: "stretch" },
  done: {
    minHeight: layout.control,
    borderRadius: layout.controlRadius,
    backgroundColor: colors.black,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: layout.gap,
  },
  donePressed: { opacity: 0.88 },
  doneLabel: { color: colors.white, fontFamily: fonts.semibold, fontSize: 16 },
  retry: {
    minHeight: layout.control,
    borderRadius: layout.controlRadius,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: layout.gap,
  },
  retryPressed: { backgroundColor: colors.soft },
  retryLabel: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 16 },
});
