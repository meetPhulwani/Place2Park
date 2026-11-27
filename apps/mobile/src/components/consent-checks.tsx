import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Linking from "expo-linking";
import { colors, fonts } from "../constants/theme";

const TERMS = "https://www.place2park.me/terms-and-conditions";
const PRIVACY = "https://www.place2park.me/privacy-policy";

export function ConsentChecks({
  terms,
  privacy,
  onTerms,
  onPrivacy,
}: {
  terms: boolean;
  privacy: boolean;
  onTerms: (value: boolean) => void;
  onPrivacy: (value: boolean) => void;
}) {
  return (
    <View style={styles.wrap}>
      <CheckRow checked={terms} onChange={onTerms} before="I have read and agree to the " link="Terms & Conditions." url={TERMS} />
      <CheckRow checked={privacy} onChange={onPrivacy} before="I have read and acknowledge the " link="Privacy Policy." url={PRIVACY} />
    </View>
  );
}

function CheckRow({
  checked,
  onChange,
  before,
  link,
  url,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  before: string;
  link: string;
  url: string;
}) {
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        onPress={() => onChange(!checked)}
        hitSlop={12}
        style={[styles.box, checked && styles.boxOn]}
      >
        {checked ? <View style={styles.mark} /> : null}
      </Pressable>
      <Text style={styles.copy}>
        {before}
        <Text style={styles.link} onPress={() => void Linking.openURL(url)}>{link}</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  box: {
    width: 18,
    height: 18,
    marginTop: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  boxOn: { borderColor: colors.blue },
  mark: { width: 8, height: 8, borderRadius: 2, backgroundColor: colors.blue },
  copy: { flex: 1, color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  link: { color: colors.blue, fontFamily: fonts.semibold },
});
