import React from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { fill } from "@core/run.ts";
import type { Choice, Progress, Stage } from "@core/types.ts";
import { colors, fonts, WIDE } from "@/constants/theme";
import { placeFile, useSize } from "@/lib/bundle";
import { usePlayer } from "@/lib/player";
import { PlacePicture } from "./Backdrop";
import Tint from "./Tint";
import Weather from "./Weather";

const SHAPE = { width: 16, height: 9 };

interface Props {
  stage: Stage;
  choices: Choice[];
  progress: Progress;
  /** Nobody can pick yet: a line is still on its way. */
  open: boolean;
  top: number;
  onPick: (choice: Choice) => void;
}

/**
 * A picture with places to go, or things to look at. A computer has the names on the
 * picture itself. A phone shows the picture whole, with numbers, and the names go in a list.
 */
export default function Points({ stage, choices, progress, open, top, onPick }: Props) {
  const { width, height } = useWindowDimensions();
  const file = placeFile(usePlayer((state) => state.bundle), stage.place);
  const picture = useSize(file) ?? SHAPE;
  const wide = width >= WIDE;
  const shape = picture.width / picture.height;
  // Close to the shape of the screen it fills it. Otherwise all of it has to fit.
  const covers = wide && Math.abs(shape / (width / height) - 1) < 0.35;
  const scale = covers ? Math.max(width / picture.width, height / picture.height) : Math.min((width - (wide ? 0 : 20)) / picture.width, (height * (wide ? 1 : 0.5)) / picture.height);
  const room = { width: picture.width * scale, height: picture.height * scale };
  const left = (width - room.width) / 2;
  const above = wide ? (height - room.height) / 2 : top + 62;

  return (
    <>
      {!covers && <View style={[StyleSheet.absoluteFill, styles.behind]} pointerEvents="none" />}
      <View style={[styles.picture, !covers && styles.framed, room, { left, top: above }]} pointerEvents="box-none">
        {stage.place && !covers && <PlacePicture name={stage.place} />}
        {stage.light && !covers && <Tint light={stage.light} on="place" />}
        {stage.weather && !covers && <Weather kind={stage.weather} />}
      </View>
      {open &&
        choices.map((choice, index) => {
          if (!choice.spot) return null;
          const x = Math.max(wide ? 70 : 20, Math.min(width - (wide ? 70 : 20), left + (choice.spot.x / 100) * room.width));
          const y = Math.max(40, Math.min(height - 40, above + (choice.spot.y / 100) * room.height));
          const label = fill(choice.text, progress.values);
          return (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={label}
              hitSlop={8}
              onPress={() => onPick(choice)}
              style={(state) => [styles.point, wide ? styles.named : styles.numbered, { left: x, top: y }, (state.pressed || (state as { hovered?: boolean }).hovered) && styles.active]}
            >
              <Text style={styles.text}>{wide ? label : index + 1}</Text>
            </Pressable>
          );
        })}
    </>
  );
}

const styles = StyleSheet.create({
  behind: { backgroundColor: "rgba(23, 18, 43, 0.72)" },
  picture: { position: "absolute", overflow: "hidden" },
  framed: { borderRadius: 14 },
  point: { position: "absolute", alignItems: "center", justifyContent: "center", backgroundColor: colors.cream, borderWidth: 3, borderColor: colors.coral, zIndex: 3, transform: [{ translateX: "-50%" }, { translateY: "-50%" }] },
  named: { minHeight: 44, paddingHorizontal: 18, borderRadius: 24 },
  numbered: { width: 36, height: 36, borderRadius: 18 },
  active: { backgroundColor: colors.coral },
  text: { fontFamily: fonts.strong, fontSize: 16, color: colors.ink },
});
