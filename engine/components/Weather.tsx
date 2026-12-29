import { LinearGradient } from "expo-linear-gradient";
import React, { memo, useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { FALLS, scatter } from "@core/look.ts";
import type { Weather as Kind } from "@core/types.ts";
import { useScreen } from "@/lib/screen";
import { useSettings } from "@/lib/settings";

interface Props {
  kind: Kind;
  /** Half of it falls behind the people and half in front of them. Without this, all of it. */
  only?: "behind" | "front";
}

/** Rain, snow, petals. The pieces sit still on two sheets, and only the sheets move, so it is light on a phone. */
export default memo(function Weather({ kind, only }: Props) {
  const motion = useSettings((state) => state.motion);
  if (kind === "fog") return only === "front" ? null : <Fog moving={motion} />;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {only !== "front" && <Sheet kind={kind} depth={1} moving={motion} />}
      {only !== "behind" && <Sheet kind={kind} depth={0} moving={motion} />}
      {only !== "front" && kind === "storm" && motion && <Lightning />}
    </View>
  );
});

const loop = (value: Animated.Value, duration: number, back = false) => {
  const to = (toValue: number) => Animated.timing(value, { toValue, duration, easing: back ? Easing.inOut(Easing.sin) : Easing.linear, useNativeDriver: true });
  return Animated.loop(back ? Animated.sequence([to(1), to(0)]) : to(1));
};

function Sheet({ kind, depth, moving }: { kind: Exclude<Kind, "fog">; depth: 0 | 1; moving: boolean }) {
  const { width, height } = useScreen();
  const fall = FALLS[kind];
  const down = useRef(new Animated.Value(0)).current;
  const side = useRef(new Animated.Value(depth)).current;
  const seconds = fall.seconds * (depth ? 1.6 : 1) * 1000;

  useEffect(() => {
    if (!moving) return;
    const both = [loop(down, seconds, fall.glow), loop(side, fall.seconds * 700, true)];
    both.forEach((one) => one.start());
    return () => both.forEach((one) => one.stop());
  }, [down, side, seconds, fall, moving]);

  const scale = depth ? 0.6 : 1;
  const pieces = scatter(fall.many).filter((_, index) => index % 2 === depth);
  const page = (top: number) =>
    pieces.map(({ x, y, size }, index) => (
      <View
        key={`${top}-${index}`}
        style={{
          position: "absolute",
          left: x * width * 1.2 - width * 0.1,
          top: top + y * height,
          width: fall.size[0] * size * scale,
          height: fall.size[1] * size * scale,
          borderRadius: fall.round ? 99 : 1,
          backgroundColor: fall.color,
          transform: [{ rotate: fall.round && !fall.glow ? `${Math.round(x * 180)}deg` : "0deg" }],
        }}
      />
    ));
  const sway = side.interpolate({ inputRange: [0, 1], outputRange: [-fall.drift * width * 0.2, fall.drift * width * 0.2] });
  if (fall.glow) {
    return <Animated.View style={[StyleSheet.absoluteFill, { opacity: depth ? down.interpolate({ inputRange: [0, 1], outputRange: [1, 0.1] }) : down.interpolate({ inputRange: [0, 1], outputRange: [0.1, 1] }) }]}>{page(0)}</Animated.View>;
  }
  // The second page is the same as the first, so the jump back to the top does not show.
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { opacity: depth ? 0.6 : 1, transform: [{ rotate: kind === "rain" ? "7deg" : kind === "storm" ? "14deg" : "0deg" }, { translateX: sway }, { translateY: down.interpolate({ inputRange: [0, 1], outputRange: [-height, 0] }) }] },
      ]}
    >
      {page(0)}
      {page(height)}
    </Animated.View>
  );
}

function Fog({ moving }: { moving: boolean }) {
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!moving) return;
    const move = loop(drift, 7000, true);
    move.start();
    return () => move.stop();
  }, [drift, moving]);
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: drift.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] }), transform: [{ scale: 1.1 }, { translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [-24, 24] }) }] }]}>
      <LinearGradient colors={["rgba(232,234,242,0.2)", "rgba(232,234,242,0.55)", "rgba(232,234,242,0.75)"]} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

function Lightning() {
  const light = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const strike = () => {
      const to = (toValue: number, duration: number) => Animated.timing(light, { toValue, duration, useNativeDriver: true });
      Animated.sequence([to(0.5, 50), to(0.1, 90), to(0.65, 40), to(0, 500)]).start();
      timer = setTimeout(strike, 5000 + Math.random() * 8000);
    };
    timer = setTimeout(strike, 1500);
    return () => clearTimeout(timer);
  }, [light]);
  return <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "#eaf1ff", opacity: light }]} />;
}
