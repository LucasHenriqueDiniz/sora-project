import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useRef, useState } from "react";
import { Animated, AppState, Easing, StyleSheet, View } from "react-native";
import { colors } from "@/constants/theme";

interface Props {
  seconds: number;
  /** How much of the time is left, from 1 to 0. The bar goes away when the player hides the text, and the time does not start again. */
  clock: { left: number };
  /** The player is looking at something else, so the time waits for them. */
  waiting: boolean;
  onEnd: () => void;
}

/** The time there is to pick. It also waits while the player is in another tab or another app. */
export default function Countdown({ seconds, clock, waiting, onEnd }: Props) {
  const left = useRef(new Animated.Value(clock.left)).current;
  const end = useRef(onEnd);
  end.current = onEnd;
  const [away, setAway] = useState(false);
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => setAway(state !== "active"));
    return () => listener.remove();
  }, []);
  const paused = waiting || away;
  useEffect(() => {
    if (paused) return;
    const began = Date.now();
    const from = clock.left;
    left.setValue(from);
    Animated.timing(left, { toValue: 0, duration: from * seconds * 1000, easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => finished && end.current());
    return () => {
      clock.left = Math.max(0, from - (Date.now() - began) / 1000 / seconds);
      left.stopAnimation();
    };
  }, [paused, seconds, clock, left]);
  return (
    <View style={styles.time} accessibilityRole="timer" pointerEvents="none">
      <Ionicons name="time" size={20} color={colors.coral} />
      <View style={styles.bar}>
        <Animated.View style={[styles.left, { transform: [{ scaleX: left }] }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  time: { width: "100%", maxWidth: 480, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.panel },
  bar: { flex: 1, height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: "rgba(255, 243, 230, 0.2)" },
  left: { height: "100%", borderRadius: 4, backgroundColor: colors.coral, transformOrigin: "left" },
});
