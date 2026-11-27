import { useEffect, useRef } from "react";
import { Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { colors, fonts, layout } from "../constants/theme";
import { OTP_LENGTH, applyOtpBackspace, applyOtpBoxChange, digitsOnly } from "../lib/otp";

/**
 * Six visible digit boxes backed by one central OTP string.
 * Autofill/paste is accepted as a full code (box 0 accepts up to 6 digits);
 * only the first box opts into OS one-time-code autofill to avoid races.
 */
export function OtpInput({ value, onChange, disabled }: { value: string; onChange: (next: string) => void; disabled?: boolean }) {
  const focusBox = useRef<Array<(() => void) | null>>([]);
  const ignoreSingleUntil = useRef(0);
  const code = digitsOnly(value, OTP_LENGTH);
  const cells = code.padEnd(OTP_LENGTH, " ").slice(0, OTP_LENGTH).split("");

  useEffect(() => {
    if (code.length === 0) {
      focusBox.current[0]?.();
    }
  }, [code.length]);

  function commit(next: string, focusIndex: number, bulk: boolean) {
    if (bulk) {
      // Autofill often fans out into every box; ignore those single-digit echoes.
      ignoreSingleUntil.current = Date.now() + 250;
    }
    onChange(digitsOnly(next, OTP_LENGTH));
    const target = Math.min(Math.max(focusIndex, 0), OTP_LENGTH - 1);
    requestAnimationFrame(() => focusBox.current[target]?.());
  }

  return (
    <View style={styles.row}>
      {cells.map((digit, index) => {
        const filled = digit.trim();
        const isAutofillBox = index === 0;
        return (
          <Pressable key={index} onPress={() => focusBox.current[index]?.()} style={styles.box}>
            <TextInput
              ref={(node) => {
                focusBox.current[index] = node
                  ? () => {
                      node.focus();
                    }
                  : null;
              }}
              value={filled}
              editable={!disabled}
              keyboardType="number-pad"
              inputMode="numeric"
              textContentType={isAutofillBox ? "oneTimeCode" : "none"}
              autoComplete={isAutofillBox ? (Platform.OS === "android" ? "sms-otp" : "one-time-code") : "off"}
              importantForAutofill={isAutofillBox ? "yes" : "no"}
              maxLength={isAutofillBox ? OTP_LENGTH : 1}
              selectTextOnFocus
              style={styles.digit}
              accessibilityLabel={`Digit ${index + 1}`}
              onChangeText={(text) => {
                const incoming = digitsOnly(text, OTP_LENGTH);
                if (incoming.length > 1) {
                  const result = applyOtpBoxChange(code, index, text);
                  commit(result.code, result.focusIndex, true);
                  return;
                }
                if (Date.now() < ignoreSingleUntil.current) {
                  return;
                }
                const result = applyOtpBoxChange(code, index, text);
                commit(result.code, result.focusIndex, false);
              }}
              onKeyPress={({ nativeEvent }) => {
                if (nativeEvent.key !== "Backspace") return;
                if (filled) return;
                const result = applyOtpBackspace(code, index);
                if (!result) return;
                commit(result.code, result.focusIndex, false);
              }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: layout.tight, justifyContent: "space-between", alignSelf: "stretch" },
  box: {
    flex: 1,
    minHeight: layout.control,
    borderRadius: layout.controlRadius,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  digit: {
    width: "100%",
    textAlign: "center",
    fontSize: 22,
    lineHeight: 28,
    fontFamily: fonts.semibold,
    color: colors.charcoal,
    includeFontPadding: false,
    paddingVertical: 0,
  },
});
