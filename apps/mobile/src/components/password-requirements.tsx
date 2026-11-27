import { StyleSheet, Text, View } from "react-native";
import Check from "lucide-react-native/icons/check";
import Circle from "lucide-react-native/icons/circle";
import { colors, fonts, layout } from "../constants/theme";
import { PASSWORD_REQUIREMENTS, passwordRequirementStatus } from "../lib/account-rules";

/** Live checklist under the Password field. Never echoes the password value. */
export function PasswordRequirements({ password }: { password: string }) {
  const status = passwordRequirementStatus(password);
  return (
    <View accessibilityRole="summary" style={styles.wrap}>
      {PASSWORD_REQUIREMENTS.map((requirement) => {
        const met = status[requirement.id];
        return (
          <View key={requirement.id} style={styles.row}>
            {met ? (
              <Check color={colors.blue} size={14} strokeWidth={2.5} />
            ) : (
              <Circle color={colors.muted} size={14} strokeWidth={1.75} />
            )}
            <Text style={[styles.label, met ? styles.labelMet : null]}>{requirement.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: layout.micro, alignSelf: "stretch" },
  row: { flexDirection: "row", alignItems: "center", gap: layout.tight - 2, minHeight: 18 },
  label: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  labelMet: { color: colors.blue },
});
