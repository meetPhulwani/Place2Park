import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, layout } from "../constants/theme";

export function RolePicker<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
}) {
  return (
    <View style={styles.row}>
      {options.map((item) => {
        const selected = item.id === value;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(item.id)}
            style={[styles.role, selected && styles.selected]}
          >
            <Text style={[styles.label, selected && styles.labelOn]} numberOfLines={1}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "stretch", gap: layout.tight },
  role: {
    flex: 1,
    minHeight: layout.hit,
    paddingHorizontal: layout.tight,
    borderRadius: layout.controlRadius,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
  },
  selected: { borderColor: colors.blue },
  label: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 14, textAlign: "center" },
  labelOn: { color: colors.blue },
});
