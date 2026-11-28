import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, layout } from "../../constants/theme";
import type { PriceBreakdown } from "../../lib/booking";
import { formatInr } from "../../lib/money";

export function PriceBreakdownView({ breakdown }: { breakdown: PriceBreakdown }) {
  const rows = [
    ["Parking charge", breakdown.parkingFee],
    ["Platform fee (5%)", breakdown.driverFee],
    ["GST (18% on platform fee)", breakdown.gstAmount],
    ["Total payable", breakdown.total],
  ] as const;
  return (
    <View style={styles.card}>
      {rows.map(([label, paise]) => (
        <View key={label} style={styles.row}>
          <Text style={styles.label}>{label}</Text>
          <Text style={[styles.amount, label === "Total payable" && styles.total]}>{formatInr(paise)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    padding: layout.gap,
    borderRadius: layout.radius,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignSelf: "stretch",
  },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, minHeight: 22 },
  label: { color: colors.muted, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, flex: 1 },
  amount: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, textAlign: "right" },
  total: { fontFamily: fonts.bold, fontSize: 15 },
});
