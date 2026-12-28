import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, StyleSheet } from "react-native";
import type { Transition } from "@core/types.ts";
import { colors } from "@/constants/theme";
import { placeFile, source } from "@/lib/bundle";
import { usePlayer } from "@/lib/player";

/** The place behind the scene. A new one fades in over the old one, comes through black, or cuts. */
export default function Backdrop({ name, transition = "fade" }: { name: string | null; transition?: Transition }) {
  const bundle = usePlayer((state) => state.bundle);
  const [below, setBelow] = useState(name);
  const fade = useRef(new Animated.Value(1)).current;
  const dark = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (name === below) return;
    if (transition === "cut") return setBelow(name);
    fade.setValue(0);
    const to = (value: Animated.Value, toValue: number, duration: number) => Animated.timing(value, { toValue, duration, useNativeDriver: true });
    const animation =
      transition === "black" ? Animated.sequence([to(dark, 1, 350), to(fade, 1, 1), to(dark, 0, 450)]) : to(fade, 1, 450);
    animation.start(({ finished }) => finished && setBelow(name));
    return () => {
      animation.stop();
      dark.setValue(0);
    };
  }, [name, below, transition, fade, dark]);

  const old = placeFile(bundle, below);
  const now = placeFile(bundle, name);
  return (
    <>
      {old !== undefined && <Image source={source(old)} style={styles.image} resizeMode="cover" fadeDuration={0} />}
      {name !== below && now !== undefined && (
        <Animated.Image source={source(now)} style={[styles.image, { opacity: transition === "cut" ? 1 : fade }]} resizeMode="cover" fadeDuration={0} />
      )}
      <Animated.View pointerEvents="none" style={[styles.image, { backgroundColor: colors.ink, opacity: dark }]} />
    </>
  );
}

const styles = StyleSheet.create({
  image: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
});
