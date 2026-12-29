import React, { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { placeOf } from "@core/album.ts";
import { fill } from "@core/run.ts";
import type { Choice, Progress, Stage } from "@core/types.ts";
import { colors, fonts } from "@/constants/theme";
import { placeFile, useSize } from "@/lib/bundle";
import { usePlayer } from "@/lib/player";
import { useScreen } from "@/lib/screen";
import { PlacePicture } from "./Backdrop";
import Head from "./Head";
import Tint from "./Tint";
import Weather from "./Weather";

const SHAPE = { width: 16, height: 9 };
/** The picture of where a point leads, and how far it stays from the point and from the edges. */
const AHEAD = { width: 224, height: 126, away: 34, edge: 14 };

interface Props {
  stage: Stage;
  choices: Choice[];
  progress: Progress;
  /** False while nobody can pick yet, because a line is still on its way. */
  open: boolean;
  /** The names go on the picture. Otherwise it has numbers, and the names are in a list. */
  named: boolean;
  /** The part of the screen with nothing else on it. */
  room: { left: number; top: number; width: number; height: number };
  onPick: (choice: Choice) => void;
}

/**
 * A picture with places to go, or things to look at. A computer has the names on the
 * picture itself. A phone shows the picture whole, with numbers, and the names go in a list.
 */
export default function Points({ stage, choices, progress, open, named, room, onPick }: Props) {
  const { width, height } = useScreen();
  const bundle = usePlayer((state) => state.bundle);
  /** The point under the mouse, or with the focus. */
  const [near, setNear] = useState<number | null>(null);
  const file = placeFile(bundle, stage.place);
  const picture = useSize(file) ?? SHAPE;
  const full = Math.max(width / picture.width, height / picture.height);
  const lowest = Math.max(...choices.map(({ spot }) => spot?.y ?? 0)) / 100;
  // Close to the shape of the screen it fills it, unless some point would end up under the words. Otherwise all of it has to fit.
  const covers = named && Math.abs(picture.width / picture.height / (width / height) - 1) < 0.35 && height / 2 + (lowest - 0.5) * picture.height * full < room.top + room.height - 24;
  const space = covers ? { left: 0, top: 0, width, height } : room;
  const scale = covers ? full : Math.min(room.width / picture.width, room.height / picture.height);
  const size = { width: picture.width * scale, height: picture.height * scale };
  const left = space.left + (space.width - size.width) / 2;
  const top = space.top + (space.height - size.height) / 2;

  return (
    <>
      {!covers && <View style={[StyleSheet.absoluteFill, styles.behind, file === undefined && styles.wordless]} pointerEvents="none" />}
      <View style={[styles.picture, !covers && styles.framed, size, { left, top }]} pointerEvents="box-none">
        {stage.place && !covers && <PlacePicture name={stage.place} as="small" />}
        {stage.light && !covers && <Tint light={stage.light} on="place" />}
        {stage.weather && !covers && <Weather kind={stage.weather} />}
      </View>
      {open &&
        choices.map((choice, index) => {
          if (!choice.spot) return null;
          const margin = named ? 70 : 20;
          const x = Math.max(margin, Math.min(width - margin, left + (choice.spot.x / 100) * size.width));
          const y = Math.max(24, Math.min(height - 24, top + (choice.spot.y / 100) * size.height));
          const label = fill(choice.text, progress.values);
          const place = placeOf(bundle.story.scenes[choice.to]);
          const { who = [] } = choice.spot;
          return (
            <React.Fragment key={index}>
              {named && near === index && place && place !== stage.place && <Ahead place={place} x={x} y={y} width={width} height={height} />}
              <Pressable
                testID="point"
                accessibilityRole="button"
                accessibilityLabel={label}
                hitSlop={8}
                onHoverIn={() => setNear(index)}
                onHoverOut={() => setNear(null)}
                onFocus={() => setNear(index)}
                onBlur={() => setNear(null)}
                onPress={() => onPick(choice)}
                style={(state) => [styles.point, named ? styles.named : styles.numbered, { left: x, top: y }, (state.pressed || (state as { hovered?: boolean }).hovered) && styles.active]}
              >
                {who.length > 0 && (
                  <View style={named ? styles.faces : styles.aside}>
                    {who.map((one) => (
                      <Head key={one} who={one} size={named ? 30 : 24} />
                    ))}
                  </View>
                )}
                <Text style={styles.text}>{named ? label : index + 1}</Text>
              </Pressable>
            </React.Fragment>
          );
        })}
    </>
  );
}

/** A look at the place before going there. */
function Ahead({ place, x, y, width, height }: { place: string; x: number; y: number; width: number; height: number }) {
  const show = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(show, { toValue: 1, duration: 160, useNativeDriver: true }).start();
  }, [show]);
  const left = Math.max(AHEAD.edge, Math.min(width - AHEAD.width - AHEAD.edge, x - AHEAD.width / 2));
  const above = y - AHEAD.away - AHEAD.height;
  const top = above > AHEAD.edge ? above : Math.min(height - AHEAD.height, y + AHEAD.away);
  return (
    <Animated.View pointerEvents="none" style={[styles.ahead, { left, top, opacity: show }]}>
      <PlacePicture name={place} as="small" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  behind: { backgroundColor: "rgba(23, 18, 43, 0.72)" },
  // What stands in for a picture has words on it, and they are not to be read twice.
  wordless: { backgroundColor: colors.ink },
  picture: { position: "absolute", overflow: "hidden" },
  framed: { borderRadius: 14 },
  point: { position: "absolute", alignItems: "center", justifyContent: "center", backgroundColor: colors.cream, borderWidth: 3, borderColor: colors.coral, zIndex: 3, transform: [{ translateX: "-50%" }, { translateY: "-50%" }] },
  named: { flexDirection: "row", gap: 8, minHeight: 44, paddingHorizontal: 18, borderRadius: 24 },
  faces: { flexDirection: "row", gap: 2, marginLeft: -10 },
  aside: { position: "absolute", left: 20, top: -14, flexDirection: "row", zIndex: 1 },
  ahead: { position: "absolute", width: AHEAD.width, height: AHEAD.height, borderRadius: 14, borderWidth: 3, borderColor: colors.cream, overflow: "hidden", zIndex: 4 },
  numbered: { width: 36, height: 36, borderRadius: 18 },
  active: { backgroundColor: colors.coral },
  text: { fontFamily: fonts.strong, fontSize: 16, color: colors.ink },
});
