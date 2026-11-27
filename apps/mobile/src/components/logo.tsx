import { Image, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../constants/theme";
import { MARK_FRAME, NAV_MARK_HEIGHT, NAV_WORD_SIZE, lockupMetrics, wordLetterSpacing } from "../lib/brand";

const mark = require("../../assets/branding/place2park-mark.png") as number;

/** Official arrow, cropped the same way as the website. */
export function BrandMark({ height }: { height: number }) {
  const scale = height / MARK_FRAME.h;
  const rendered = 1024 * scale;
  return (
    <View style={{ width: MARK_FRAME.w * scale, height, overflow: "hidden" }}>
      <Image
        accessible={false}
        source={mark}
        style={{ position: "absolute", width: rendered, height: rendered, left: -MARK_FRAME.x * scale, top: -MARK_FRAME.y * scale }}
      />
    </View>
  );
}

export function BrandWordmark({ size = NAV_WORD_SIZE, decorative = false }: { size?: number; decorative?: boolean }) {
  return (
    <Text
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : "header"}
      accessibilityLabel={decorative ? undefined : "Place2Park"}
      style={[styles.word, { fontSize: size, letterSpacing: wordLetterSpacing(size), lineHeight: size }]}
    >
      Place2Park
    </Text>
  );
}

/**
 * Website lockup.
 * - `word` — text-only Bricolage wordmark for in-app page headers
 * - `nav` / `lockup` — mark + word for entry / cinematic branding
 * - `mark` — icon only (font-loading splash)
 */
export function Logo({ variant = "nav", decorative = false }: { variant?: "nav" | "lockup" | "mark" | "word"; decorative?: boolean }) {
  if (variant === "word") {
    return <BrandWordmark size={NAV_WORD_SIZE} decorative={decorative} />;
  }
  const height = variant === "mark" ? 72 : variant === "lockup" ? 56 : NAV_MARK_HEIGHT;
  const metrics = lockupMetrics(height);
  const wordSize = variant === "nav" ? NAV_WORD_SIZE : metrics.font;
  const showWord = variant !== "mark";
  return (
    <View
      accessibilityRole="header"
      accessibilityLabel="Place2Park"
      style={[styles.row, showWord ? { gap: variant === "nav" ? lockupMetrics(NAV_MARK_HEIGHT).gap : metrics.gap } : null]}
    >
      <BrandMark height={height} />
      {showWord ? (
        <Text style={[styles.word, { fontSize: wordSize, letterSpacing: wordLetterSpacing(wordSize), lineHeight: wordSize }]}>Place2Park</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  word: { color: colors.charcoal, fontFamily: fonts.display, includeFontPadding: false },
});
