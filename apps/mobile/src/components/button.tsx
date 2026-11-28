import { ActivityIndicator, Pressable, StyleSheet, Text, type PressableProps } from "react-native";
import { colors, fonts, layout } from "../constants/theme";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

type ButtonProps = PressableProps & { label: string; loading?: boolean; variant?: ButtonVariant };

function spinnerColor(variant: ButtonVariant, inactive: boolean) {
  if (inactive) return colors.muted;
  if (variant === "primary") return colors.white;
  if (variant === "danger") return colors.danger;
  return colors.charcoal;
}

function labelStyle(variant: ButtonVariant, inactive: boolean) {
  if (inactive) return styles.inactiveLabel;
  if (variant === "primary") return styles.primaryLabel;
  if (variant === "danger") return styles.dangerLabel;
  return styles.secondaryLabel;
}

export function Button({ label, loading, disabled, variant = "primary", ...rest }: ButtonProps) {
  const inactive = Boolean(disabled || loading);
  return (
    <Pressable
      accessibilityRole="button"
      disabled={inactive}
      android_ripple={{
        color: variant === "primary" ? "rgba(255,255,255,0.22)" : colors.soft,
      }}
      style={({ pressed }) => [
        styles.base,
        variant === "primary" && styles.primary,
        variant === "secondary" && styles.secondary,
        variant === "ghost" && styles.ghost,
        variant === "danger" && styles.danger,
        pressed && !inactive && variant === "primary" && styles.primaryPressed,
        pressed && !inactive && variant === "secondary" && styles.secondaryPressed,
        pressed && !inactive && variant === "ghost" && styles.ghostPressed,
        pressed && !inactive && variant === "danger" && styles.dangerPressed,
        inactive && variant === "primary" && styles.primaryInactive,
        inactive && variant === "secondary" && styles.secondaryInactive,
        inactive && variant === "ghost" && styles.ghostInactive,
        inactive && variant === "danger" && styles.dangerInactive,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={spinnerColor(variant, inactive)} />
      ) : (
        <Text numberOfLines={1} style={[styles.label, labelStyle(variant, inactive)]}>
          {label}
        </Text>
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
  primaryPressed: { backgroundColor: colors.bluePressed },
  primaryInactive: { backgroundColor: colors.disabled },
  secondary: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  secondaryPressed: { backgroundColor: colors.soft },
  secondaryInactive: { backgroundColor: colors.disabled, borderColor: colors.disabled },
  ghost: { backgroundColor: "transparent" },
  ghostPressed: { backgroundColor: colors.soft },
  ghostInactive: { opacity: 1 },
  danger: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.danger },
  dangerPressed: { backgroundColor: colors.dangerBg },
  dangerInactive: { backgroundColor: colors.disabled, borderColor: colors.disabled },
  label: { fontFamily: fonts.semibold, fontSize: 16 },
  primaryLabel: { color: colors.white },
  secondaryLabel: { color: colors.charcoal },
  dangerLabel: { color: colors.danger },
  inactiveLabel: { color: colors.muted },
});
