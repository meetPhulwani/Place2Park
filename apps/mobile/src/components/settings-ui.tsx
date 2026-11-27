import { Children, type ReactNode } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { colors, fonts, layout, type } from "../constants/theme";

export function SettingLink({ label, detail, onPress }: { label: string; detail?: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.link}>
      <View style={styles.copy}>
        <Text style={styles.label}>{label}</Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
      <ChevronRight color={colors.muted} size={18} strokeWidth={2} />
    </Pressable>
  );
}

export function SettingValue({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.valueRow}>
      <Text style={styles.valueLabel}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

export function SettingSwitch({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.switchRow}>
      <Text style={[styles.label, disabled && styles.disabled]}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ false: colors.border, true: colors.blue }}
        thumbColor={colors.white}
      />
    </View>
  );
}

/** Divided list rows (links, values, switches). */
export function SettingsCard({ children }: { children: ReactNode }) {
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.card}>
      {items.map((child, index) => (
        <View key={index} style={index < items.length - 1 ? styles.divided : undefined}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** Padded stack for forms and notes inside a bordered surface. */
export function SettingsPanel({ children }: { children: ReactNode }) {
  return <View style={styles.panel}>{children}</View>;
}

export function SettingsNote({ children }: { children: ReactNode }) {
  return <Text style={styles.note}>{children}</Text>;
}

export function SettingsCallout({ children }: { children: ReactNode }) {
  return (
    <View style={styles.callout}>
      <Text style={styles.calloutText}>{children}</Text>
    </View>
  );
}

export function SettingsDangerZone({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.danger}>
      <Text style={styles.dangerEyebrow}>DANGER ZONE</Text>
      <View style={styles.dangerCard}>
        <Text style={styles.dangerTitle}>{title}</Text>
        <Text style={styles.dangerBody}>{body}</Text>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  link: {
    minHeight: layout.row,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  copy: { flex: 1, justifyContent: "center", gap: layout.micro, minWidth: 0 },
  label: {
    color: colors.charcoal,
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 20,
    includeFontPadding: false,
  },
  detail: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    includeFontPadding: false,
  },
  valueRow: {
    minHeight: layout.row,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: layout.gap,
  },
  valueLabel: {
    flexShrink: 0,
    maxWidth: "46%",
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    includeFontPadding: false,
  },
  value: {
    flex: 1,
    flexShrink: 1,
    color: colors.charcoal,
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 20,
    textAlign: "right",
    includeFontPadding: false,
  },
  switchRow: {
    minHeight: layout.row,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: layout.gap,
  },
  disabled: { color: colors.muted },
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: layout.radius,
    paddingHorizontal: layout.gap,
    overflow: "hidden",
  },
  divided: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  panel: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: layout.radius,
    padding: layout.gap,
    gap: layout.gap,
  },
  note: { ...type.note, paddingVertical: layout.tight },
  callout: {
    backgroundColor: colors.soft,
    borderRadius: layout.controlRadius,
    padding: layout.gap,
  },
  calloutText: { color: colors.charcoal, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  danger: { gap: layout.tight },
  dangerEyebrow: {
    color: colors.danger,
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.6,
  },
  dangerCard: {
    gap: layout.tight,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.white,
    borderRadius: layout.radius,
    padding: layout.gap,
  },
  dangerTitle: { color: colors.danger, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  dangerBody: { color: colors.charcoal, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
});
