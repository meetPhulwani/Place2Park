import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Check from "lucide-react-native/icons/check";
import { colors, fonts, layout } from "../../constants/theme";

export function SelectionCard({
  label,
  selected,
  onPress,
  icon,
  multi = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon: ReactNode;
  multi?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={multi ? "checkbox" : "radio"}
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.card, selected && styles.cardSelected, pressed && styles.pressed]}
    >
      <View style={[styles.iconWrap, selected && styles.iconWrapSelected]}>{icon}</View>
      <Text style={[styles.label, selected && styles.labelSelected]} numberOfLines={2}>
        {label}
      </Text>
      {selected ? (
        <View style={styles.check}>
          <Check color={colors.white} size={12} strokeWidth={3} />
        </View>
      ) : null}
    </Pressable>
  );
}

export function SelectionGrid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: layout.tight,
    alignSelf: "stretch",
  },
  card: {
    width: "47.5%",
    flexGrow: 1,
    minHeight: 88,
    borderRadius: layout.controlRadius,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.white,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
    justifyContent: "center",
  },
  cardSelected: {
    borderColor: colors.blue,
    backgroundColor: colors.soft,
  },
  pressed: { opacity: 0.88 },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapSelected: {
    backgroundColor: colors.white,
  },
  label: {
    color: colors.charcoal,
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 17,
  },
  labelSelected: {
    color: colors.blue,
  },
  check: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.blue,
    alignItems: "center",
    justifyContent: "center",
  },
});
