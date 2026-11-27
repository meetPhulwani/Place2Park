import { ActivityIndicator, Pressable, StyleSheet, Text, type PressableProps } from "react-native";
import { colors, fonts, layout } from "../constants/theme";

type ButtonProps = PressableProps & { label: string; loading?: boolean; variant?: "primary" | "secondary" | "ghost" | "danger" };

export function Button({ label, loading, disabled, variant = "primary", ...rest }: ButtonProps) {
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={inactive}
      android_ripple={{ color: variant === "primary" ? "rgba(255,255,255,0.25)" : colors.soft }}
      style={({ pressed }) => [
        styles.base,
        variant === "primary" && styles.primary,
        variant === "secondary" && styles.secondary,
        variant === "ghost" && styles.ghost,
        variant === "danger" && styles.danger,
        pressed && !inactive && styles.pressed,
        inactive && styles.inactive,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={variant === "primary" ? colors.white : variant === "danger" ? colors.danger : colors.charcoal} />
      ) : (
        <Text numberOfLines={1} style={[styles.label, variant === "primary" ? styles.primaryLabel : variant === "danger" ? styles.dangerLabel : styles.secondaryLabel]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function PrimaryButton(props: Omit<ButtonProps, "variant">) {
  return <Button variant="primary" {...props} />;
}

export function SecondaryButton(props: Omit<ButtonProps, "variant">) {
  return <Button variant="secondary" {...props} />;
}

const styles = StyleSheet.create({
  base: {
    minHeight: layout.control,
    borderRadius: layout.controlRadius,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: layout.gap,
    alignSelf: "stretch",
  },
  primary: { backgroundColor: colors.blue },
  secondary: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  ghost: { backgroundColor: "transparent" },
  danger: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.danger },
  pressed: { opacity: 0.88 },
  inactive: { opacity: 0.55 },
  label: { fontFamily: fonts.semibold, fontSize: 16 },
  primaryLabel: { color: colors.white },
  secondaryLabel: { color: colors.charcoal },
  dangerLabel: { color: colors.danger },
});
