export const colors = {
  blue: "#1554B5",
  lime: "#C6FF00",
  white: "#FFFFFF",
  black: "#000000",
  soft: "#F5F7FA",
  charcoal: "#171C26",
  /** Primary (Elite Blue) button pressed / active fill. */
  bluePressed: "#0F3F8A",
  muted: "#667085",
  border: "#E6EAF0",
  /** Disabled control fill. */
  disabled: "#E8EBEF",
  midnight: "#171C26",
  ink: "#171C26",
  line: "#E6EAF0",
  danger: "#B42318",
  dangerBg: "#FEF3F2",
} as const;

export const fonts = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  /** Place2Park wordmark only. Interface text stays on Inter. */
  display: "BricolageGrotesque_800ExtraBold",
} as const;

export const layout = {
  /** Horizontal page gutter — keep identical on every screen. */
  screen: 20,
  /** Default vertical stack spacing between sections. */
  gap: 16,
  /** Tight spacing inside a section (chips, icon+label). */
  tight: 8,
  /** Micro spacing for stacked labels / meta lines. */
  micro: 4,
  radius: 16,
  controlRadius: 14,
  /** Primary control / button / input height. */
  control: 52,
  /** Settings / list row min height. */
  row: 56,
  /** Minimum tap target. */
  hit: 44,
  icon: 22,
  photo: 180,
  avatar: 56,
  thumb: 84,
  /** Floating pill height (not including safe-area inset). */
  tabBarHeight: 68,
  /** Minimum gap under the pill when the device reports no bottom inset. */
  tabBarBottomMin: 8,
  /** Breathing room between the last content row and the top of the pill. */
  tabBarContentGap: 8,
} as const;

/** Total height reserved at the bottom for the floating tab bar. */
export function tabBarClearance(bottomInset: number) {
  return layout.tabBarHeight + Math.max(bottomInset, layout.tabBarBottomMin);
}

export const type = {
  screen: {
    fontFamily: fonts.bold,
    fontSize: 24,
    lineHeight: 30,
    color: colors.charcoal,
  },
  section: {
    fontFamily: fonts.semibold,
    fontSize: 18,
    lineHeight: 24,
    color: colors.charcoal,
  },
  card: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.charcoal,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.charcoal,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  note: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
} as const;
