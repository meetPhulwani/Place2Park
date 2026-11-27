import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Sheet } from "../seeker/ui";
import { Button } from "../button";
import { colors, fonts, layout } from "../../constants/theme";
import { formatInr } from "../../lib/money";
import type { UpiAppDescriptor, UpiAppId } from "../../lib/upi-apps";

export type PaymentMethodChoice = "upi_app" | "upi_qr";

export function PaymentMethodSheet({
  visible,
  amountPaise,
  bookingCode,
  method,
  onChangeMethod,
  upiApps,
  selectedUpiApp,
  onSelectUpiApp,
  upiMessage,
  upiIntentSupported,
  detecting,
  busy,
  onClose,
  onContinue,
}: {
  visible: boolean;
  amountPaise: number;
  bookingCode: string;
  method: PaymentMethodChoice;
  onChangeMethod: (method: PaymentMethodChoice) => void;
  upiApps: UpiAppDescriptor[];
  selectedUpiApp: UpiAppId | null;
  onSelectUpiApp: (id: UpiAppId) => void;
  upiMessage: string | null;
  upiIntentSupported: boolean;
  detecting: boolean;
  busy: boolean;
  onClose: () => void;
  onContinue: () => void;
}) {
  const upiDisabled = method === "upi_app" && (!upiIntentSupported || upiApps.length === 0);
  return (
    <Sheet visible={visible} title="Choose payment method" onClose={onClose}>
      <View style={styles.amountCard}>
        <Text style={styles.amountLabel}>Amount payable</Text>
        <Text style={styles.amount}>{formatInr(amountPaise)}</Text>
        {bookingCode ? <Text style={styles.ref}>Booking {bookingCode}</Text> : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: method === "upi_app", disabled: !upiIntentSupported && upiApps.length === 0 }}
        onPress={() => onChangeMethod("upi_app")}
        style={[styles.option, method === "upi_app" && styles.optionOn]}
      >
        <View style={[styles.radio, method === "upi_app" && styles.radioOn]} />
        <View style={styles.optionCopy}>
          <Text style={styles.optionTitle}>Pay using UPI app</Text>
          <Text style={styles.optionBody}>Open Google Pay, PhonePe, Paytm, or BHIM when installed.</Text>
        </View>
      </Pressable>

      {method === "upi_app" ? (
        <View style={styles.upiBlock}>
          {detecting ? (
            <View style={styles.detectRow}>
              <ActivityIndicator color={colors.blue} />
              <Text style={styles.optionBody}>Looking for UPI apps</Text>
            </View>
          ) : null}
          {upiMessage ? <Text style={styles.hint}>{upiMessage}</Text> : null}
          {upiApps.map((app) => {
            const selected = selectedUpiApp === app.id;
            return (
              <Pressable
                key={app.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => onSelectUpiApp(app.id)}
                style={[styles.appRow, selected && styles.appRowOn]}
              >
                <View style={[styles.radioSm, selected && styles.radioOn]} />
                <Text style={[styles.appLabel, selected && styles.appLabelOn]}>{app.label}</Text>
                {app.id === "google_pay" ? <Text style={styles.defaultBadge}>Default</Text> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: method === "upi_qr" }}
        onPress={() => onChangeMethod("upi_qr")}
        style={[styles.option, method === "upi_qr" && styles.optionOn]}
      >
        <View style={[styles.radio, method === "upi_qr" && styles.radioOn]} />
        <View style={styles.optionCopy}>
          <Text style={styles.optionTitle}>Pay using QR code</Text>
          <Text style={styles.optionBody}>Scan the Razorpay QR for this order with any UPI app.</Text>
        </View>
      </Pressable>

      <Button
        label={busy ? "Preparing payment" : "Continue to pay"}
        loading={busy}
        disabled={upiDisabled || busy}
        onPress={onContinue}
      />
      <Button label="Cancel" variant="secondary" disabled={busy} onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  amountCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: layout.radius,
    backgroundColor: colors.white,
    padding: layout.gap,
    gap: 4,
  },
  amountLabel: { color: colors.muted, fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  amount: { color: colors.charcoal, fontFamily: fonts.bold, fontSize: 28, lineHeight: 34 },
  ref: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  option: {
    minHeight: layout.row,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: layout.radius,
    backgroundColor: colors.white,
    padding: layout.gap,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  optionOn: { borderColor: colors.blue, backgroundColor: colors.soft },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border,
    marginTop: 2,
  },
  radioSm: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.border,
  },
  radioOn: { borderColor: colors.blue, backgroundColor: colors.blue },
  optionCopy: { flex: 1, gap: 4, minWidth: 0 },
  optionTitle: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  optionBody: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  upiBlock: { gap: 8, paddingLeft: 4 },
  detectRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: layout.hit },
  hint: { color: colors.charcoal, fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  appRow: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: layout.controlRadius,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.white,
  },
  appRowOn: { borderColor: colors.blue },
  appLabel: { flex: 1, color: colors.charcoal, fontFamily: fonts.medium, fontSize: 15, lineHeight: 20 },
  appLabelOn: { color: colors.blue, fontFamily: fonts.semibold },
  defaultBadge: {
    color: colors.charcoal,
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 14,
    backgroundColor: colors.lime,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: "hidden",
  },
});
