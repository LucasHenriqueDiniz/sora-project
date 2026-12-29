import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, StyleSheet, View } from "react-native";
import type { Stage } from "@core/types.ts";
import { colors } from "@/constants/theme";
import { placeFile, source } from "@/lib/bundle";
import { usePlayer } from "@/lib/player";
import { DARK } from "./Sprite";
import { StandInPlace } from "./StandIn";
import Tint from "./Tint";
import Weather from "./Weather";

type Scenery = Pick<Stage, "place" | "light" | "weather">;
const nameOf = ({ place, light, weather }: Scenery) => [place, light, weather].join(" ");

/** The place behind the scene. A new one, or a new light on it, fades in over the old one, comes through black, or cuts. */
export default function Backdrop({ stage }: { stage: Stage }) {
  const { place, light, weather, how = "fade" } = stage;
  const now = { place, light, weather };
  const [below, setBelow] = useState<Scenery>(now);
  const fade = useRef(new Animated.Value(1)).current;
  const dark = useRef(new Animated.Value(0)).current;
  const name = nameOf(now);
  const changed = name !== nameOf(below);

  useEffect(() => {
    if (!changed) return;
    if (how === "cut") return setBelow(now);
    fade.setValue(0);
    const to = (value: Animated.Value, toValue: number, duration: number) => Animated.timing(value, { toValue, duration, useNativeDriver: true });
    const animation = how === "black" ? Animated.sequence([to(dark, 1, DARK), to(fade, 1, 1), to(dark, 0, 450)]) : to(fade, 1, 450);
    animation.start(({ finished }) => finished && setBelow(now));
    return () => {
      animation.stop();
      dark.setValue(0);
    };
    // The name says all there is to know about the scenery.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, changed, how, fade, dark]);

  return (
    <>
      <Layer scenery={below} />
      {changed && (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: how === "cut" ? 1 : fade }]}>
          <Layer scenery={now} />
        </Animated.View>
      )}
      <Animated.View pointerEvents="none" style={[styles.dark, { opacity: dark }]} />
    </>
  );
}

function Layer({ scenery: { place, light, weather } }: { scenery: Scenery }) {
  if (!place) return null;
  return (
    <View style={styles.layer}>
      <PlacePicture name={place} />
      {light && <Tint light={light} on="place" />}
      {weather && <Weather kind={weather} only="behind" />}
    </View>
  );
}

/** The picture of a place, or what stands in for it, which can be `small` or have no words on it. */
export function PlacePicture({ name, as }: { name: string; as?: "small" | "bare" }) {
  const file = placeFile(usePlayer((state) => state.bundle), name);
  if (file === undefined) return <StandInPlace name={name} as={as} />;
  return <Image source={source(file)} style={styles.image} resizeMode="cover" fadeDuration={0} />;
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, overflow: "hidden" },
  // Over whoever is on stage too.
  dark: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.ink, zIndex: 3 },
  image: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
});
