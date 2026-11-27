import { useEffect, useState } from "react";
import { Animated, Pressable, StyleSheet } from "react-native";
import { colors } from "../constants/theme";
import { Logo } from "./logo";

/** One cinematic reveal per process: mark + wordmark, then fade into the app. */
let introPlayed = false;

export function shouldPlayBrandIntro(): boolean {
  return !introPlayed;
}

export function BrandIntro({ onDone }: { onDone: () => void }) {
  const [opacity] = useState(() => new Animated.Value(1));
  const [scale] = useState(() => new Animated.Value(0.96));
  const [markOpacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    introPlayed = true;
    Animated.sequence([
      Animated.parallel([
        Animated.timing(markOpacity, { toValue: 1, duration: 650, delay: 120, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 650, delay: 120, useNativeDriver: true }),
      ]),
      Animated.delay(550),
      Animated.timing(opacity, { toValue: 0, duration: 320, useNativeDriver: true }),
    ]).start(({ finished }) => {
      if (finished) onDone();
    });
  }, [markOpacity, opacity, onDone, scale]);

  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Continue" onPress={onDone} style={styles.fill}>
      <Animated.View style={[styles.screen, { opacity }]}>
        <Animated.View style={{ opacity: markOpacity, transform: [{ scale }] }}>
          <Logo variant="mark" />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, zIndex: 40 },
  screen: {
    flex: 1,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
});
