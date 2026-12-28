import { Asset } from "expo-asset";
import React, { useEffect, useRef } from "react";
import { Animated, Image, Platform, StyleSheet } from "react-native";
import { characters } from "@/data/characters";
import type { SceneCharacter } from "@/lib/story";

interface Props {
  character: SceneCharacter;
  /** Centre of the sprite, from 0 to 1 across the screen. */
  x: number;
  stage: { width: number; height: number };
  /** Someone else is talking. */
  dimmed: boolean;
  crowded: boolean;
  /** Height of the dialogue box, which a small sprite has to stand on. */
  floor: number;
}

export default function Sprite({ character, x, stage, dimmed, crowded, floor }: Props) {
  const data = characters[character.id];
  const enter = useRef(new Animated.Value(character.motion === "fade" ? 0 : 1)).current;
  const move = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (character.motion === "fade") {
      Animated.timing(enter, { toValue: 1, duration: 600, useNativeDriver: true }).start();
    } else if (character.motion === "bounce") {
      Animated.sequence([
        Animated.timing(move, { toValue: -26, duration: 160, useNativeDriver: true }),
        Animated.spring(move, { toValue: 0, tension: 160, friction: 4, useNativeDriver: true }),
      ]).start();
    } else if (character.motion === "shake") {
      const to = (toValue: number) => Animated.timing(move, { toValue, duration: 60, useNativeDriver: true });
      Animated.sequence([to(10), to(-10), to(8), to(-8), to(0)]).start();
    }
  }, [character.id, character.motion, enter, move]);

  if (!data) return null;
  const face = data.emotions[character.emotion ?? data.defaultEmotion] ?? data.emotions[data.defaultEmotion];
  const { width: w, height: h } = sizeOf(face.image);

  // People stand behind the dialogue box, cut at the legs. A cat would vanish there, so it sits on top.
  const small = w >= h;
  let height = small ? smallHeight(stage.height) : stage.height * (crowded ? 0.76 : 0.82);
  let width = (height * w) / h;
  const widest = stage.width * (small ? 0.62 : crowded ? 0.62 : 0.86);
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
          left: stage.width * x - width / 2,
          bottom: small ? floor - 6 : 0,
          zIndex: dimmed ? 0 : 1,
          opacity: enter,
          transform: [character.motion === "shake" ? { translateX: move } : { translateY: move }],
        },
      ]}
    >
      <Image source={face.image} style={styles.image} resizeMode="contain" fadeDuration={0} />
    </Animated.View>
  );
}

const sizeOf = (image: number) => Asset.fromModule(image) as { width: number; height: number };

export const smallHeight = (screen: number) => Math.min(screen * 0.34, 330);

/** A picture as wide as it is tall, like the cat's, instead of a standing person. */
export function isSmall(id: string): boolean {
  const data = characters[id];
  if (!data) return false;
  const { width, height } = sizeOf(data.emotions[data.defaultEmotion].image);
  return width >= height;
}

const styles = StyleSheet.create({
  sprite: { position: "absolute" },
  // React Native takes a list of filters and the browser takes the CSS text.
  dimmed: { filter: Platform.OS === "web" ? "brightness(0.68)" : [{ brightness: 0.68 }] } as object,
  image: { width: "100%", height: "100%" },
});
