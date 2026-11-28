import { useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import Eye from "lucide-react-native/icons/eye";
import EyeOff from "lucide-react-native/icons/eye-off";
import X from "lucide-react-native/icons/x";
import { colors, fonts, layout } from "../constants/theme";

export function Field({
  label,
  error,
  passwordToggle = false,
  clearable = false,
  secureTextEntry,
  style,
  value,
  onChangeText,
  ...input
}: TextInputProps & { label: string; error?: string | null; passwordToggle?: boolean; clearable?: boolean }) {
  const [visible, setVisible] = useState(false);
  const focusInput = useRef<(() => void) | null>(null);
  const showToggle = passwordToggle;
  const secured = showToggle ? !visible : Boolean(secureTextEntry);
  const textValue = typeof value === "string" ? value : "";
  const showClear = clearable && !showToggle && textValue.length > 0;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          ref={(node) => {
            focusInput.current = node ? () => node.focus() : null;
          }}
          placeholderTextColor={colors.muted}
          {...input}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secured}
          style={[
            styles.input,
            input.multiline ? styles.multiline : null,
            error ? styles.inputError : null,
            showToggle || showClear ? styles.inputWithToggle : null,
            style,
          ]}
        />
        {showClear ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={8}
            onPress={() => {
              onChangeText?.("");
              requestAnimationFrame(() => focusInput.current?.());
            }}
            style={styles.toggle}
          >
            <X color={colors.muted} size={20} strokeWidth={2} />
          </Pressable>
        ) : null}
        {showToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? "Hide password" : "Show password"}
            hitSlop={8}
            onPress={() => setVisible((current) => !current)}
            style={styles.toggle}
          >
            {visible ? (
              <EyeOff color={colors.muted} size={22} strokeWidth={1.75} />
            ) : (
              <Eye color={colors.muted} size={22} strokeWidth={1.75} />
            )}
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: layout.tight - 2, alignSelf: "stretch" },
  label: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18 },
  inputWrap: { position: "relative", alignSelf: "stretch", justifyContent: "center" },
  input: {
    minHeight: layout.control,
    borderRadius: layout.controlRadius,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    paddingHorizontal: layout.gap,
    paddingVertical: Platform.OS === "android" ? 12 : 14,
    fontSize: 16,
    lineHeight: 22,
    fontFamily: fonts.regular,
    color: colors.charcoal,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  inputWithToggle: { paddingRight: layout.control },
  multiline: { minHeight: 112, paddingTop: 14, paddingBottom: 14, textAlignVertical: "top" },
  inputError: { borderColor: colors.danger },
  toggle: {
    position: "absolute",
    right: layout.tight,
    top: 0,
    bottom: 0,
    width: layout.hit,
    alignItems: "center",
    justifyContent: "center",
  },
  error: { color: colors.danger, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
});
