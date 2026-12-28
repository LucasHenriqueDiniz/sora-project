import React, { useEffect, useRef } from "react";
import { Animated, Image, Platform, StyleSheet } from "react-native";
import type { Actor, Move } from "@core/types.ts";
import { faceFile, source, useSize } from "@/lib/bundle";
import { usePlayer } from "@/lib/player";

interface Props {
  actor: Actor;
  /** Centre of the sprite, from 0 to 1 across the screen. */
  x: number;
  stage: { width: number; height: number };
  /** Someone else is talking. */
  dimmed: boolean;
  crowded: boolean;
  /** Height of the dialogue box, which a small sprite has to stand on. */
  floor: number;
  /** Says if this is a small sprite, once its picture is known. */
  onSmall: (who: string, small: boolean) => void;
}

const use = { useNativeDriver: true };

export default function Sprite({ actor, x, stage, dimmed, crowded, floor, onSmall }: Props) {
  const { bundle, cues } = usePlayer();
  const cue = cues.find((one) => one.do === "move" && one.who === actor.who) as { move: Move } | undefined;
  const move = cue?.move;
  // Someone who fades or slides in starts out of sight, from the very first frame.
  const seen = useRef(new Animated.Value(move === "fade" || move === "slide" ? 0 : 1)).current;
  const side = useRef(new Animated.Value(move === "slide" ? (x < 0.5 ? -90 : 90) : 0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const across = useRef(new Animated.Value(x)).current;

  useEffect(() => {
    const to = (value: Animated.Value, toValue: number, duration: number) => Animated.timing(value, { toValue, duration, ...use });
    if (move === "fade") to(seen, 1, 600).start();
    else if (move === "slide") Animated.parallel([to(seen, 1, 300), to(side, 0, 450)]).start();
    else if (move === "bounce") Animated.sequence([to(lift, -26, 160), Animated.spring(lift, { toValue: 0, tension: 160, friction: 4, ...use })]).start();
    else if (move === "shake") Animated.sequence([10, -10, 8, -8, 0].map((far) => to(side, far, 60))).start();
    // Each step of the story brings new cues, even with the same move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cues]);

  useEffect(() => {
    Animated.timing(across, { toValue: x, duration: 350, useNativeDriver: false }).start();
  }, [x, across]);

  const file = faceFile(bundle, actor.who, actor.face);
  const size = useSize(file);
  // People stand behind the dialogue box, cut at the legs. A cat would vanish there, so it sits on top.
  const small = Boolean(size && isSmall(size));
  useEffect(() => {
    if (size) onSmall(actor.who, small);
  }, [size, small, actor.who, onSmall]);
  if (file === undefined || !size) return null;

  let height = small ? smallHeight(stage.height) : stage.height * (crowded ? 0.76 : 0.82);
  let width = (height * size.width) / size.height;
  const widest = stage.width * (small || crowded ? 0.62 : 0.86);
  if (width > widest) {
    height *= widest / width;
    width = widest;
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.sprite,
        dimmed && styles.dimmed,
        {
          width,
          height,
          marginLeft: -width / 2,
          left: across.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
          bottom: small ? floor - 6 : 0,
          zIndex: dimmed ? 0 : 1,
        },
      ]}
    >
      <Animated.View style={[styles.image, { opacity: seen, transform: [{ translateX: side }, { translateY: lift }] }]}>
        <Image source={source(file)} style={styles.image} resizeMode="contain" fadeDuration={0} />
      </Animated.View>
    </Animated.View>
  );
}

export const smallHeight = (screen: number) => Math.min(screen * 0.34, 330);

/** A picture as wide as it is tall, like the cat's, instead of a standing person. */
export const isSmall = ({ width, height }: { width: number; height: number }) => width >= height;

const styles = StyleSheet.create({
  sprite: { position: "absolute" },
  // React Native takes a list of filters and the browser takes the CSS text.
  dimmed: { filter: Platform.OS === "web" ? "brightness(0.68)" : [{ brightness: 0.68 }] } as object,
  image: { width: "100%", height: "100%" },
});
