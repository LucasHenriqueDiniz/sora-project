import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { tones } from "@core/standin.ts";
import { colors, fonts } from "@/constants/theme";
import { faceFile, source, useSize } from "@/lib/bundle";
import { usePlayer } from "@/lib/player";
import { isSmall } from "./Sprite";

/** The face of someone in a circle. */
export default function Head({ who, face, size: side }: { who: string; face?: string; size: number }) {
  const bundle = usePlayer((state) => state.bundle);
  const file = faceFile(bundle, who, face);
  const size = useSize(file);
  const person = bundle.story.people[who];
  const circle = [styles.head, { width: side, height: side, borderRadius: side / 2 }];
  if (file === undefined) {
    return (
      <View style={[circle, { backgroundColor: person?.color ?? tones(who).body }]}>
        <Text style={[styles.letter, { fontSize: side * 0.5, lineHeight: side }]}>{[...(person?.name ?? who)][0]?.toUpperCase()}</Text>
      </View>
    );
  }
  return <View style={circle}>{size && <Image source={source(file)} resizeMode="cover" style={isSmall(size) ? { position: "absolute", width: side * 1.27, height: side * 1.27, left: side * -0.14, top: side * -0.02 } : top(size, side)} />}</View>;
}

/** The top quarter of someone standing, where the head is, in the middle of the circle. */
function top(size: { width: number; height: number }, side: number) {
  const height = side * 3.86;
  const width = (height * size.width) / size.height;
  return { position: "absolute", width, height, left: (side - width) / 2, top: side * -0.09 } as const;
}

const styles = StyleSheet.create({
  head: { overflow: "hidden", backgroundColor: colors.haze },
  letter: { fontFamily: fonts.strong, color: colors.ink, textAlign: "center" },
});
