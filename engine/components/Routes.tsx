import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { placeOf, travelled, UNKNOWN } from "@core/album.ts";
import { CARD, layFlow, type Arrow } from "@core/flow.ts";
import { humanize } from "@core/script.ts";
import { colors, fonts } from "@/constants/theme";
import { click } from "@/lib/audio";
import { usePlayer } from "@/lib/player";
import { useWords } from "@/lib/words";
import { PlacePicture } from "./Backdrop";

/** How wide a scene is, on a computer and on a phone, and how tall the words under its picture are. */
const WIDTH = { wide: 172, narrow: 134 };
const WORDS = 42;

/** The scenes the player has been to, as a flow. A tap goes back to one. What comes right after and they missed is a question mark. */
export default function Routes({ onVisit }: { onVisit?: () => void }) {
  const { bundle, been, progress, screen, visit } = usePlayer();
  const { story } = bundle;
  const words = useWords();
  const [room, setRoom] = useState(0);
  const width = room > 620 ? WIDTH.wide : Math.min(WIDTH.narrow, room * 0.43);
  const height = (width * 9) / 16 + WORDS;
  const scale = width / CARD.width;
  const flow = useMemo(() => {
    if (!room) return null;
    const columns = Math.max(2, Math.floor((room / scale + CARD.gapX) / (CARD.width + CARD.gapX)));
    return layFlow(travelled(story, (id) => Object.hasOwn(been, id)), { body: () => height / scale, exit: () => 0 }, columns, true);
  }, [story, been, room, scale, height]);

  return (
    <View onLayout={(event) => setRoom(event.nativeEvent.layout.width)} style={flow && { height: Math.max(height, flow.height * scale) }}>
      {flow?.rows.map(({ chapter, timeline, y }, index) => (chapter || timeline ? <Text key={index} style={[styles.chapter, { top: y * scale }]} numberOfLines={1}>{timeline ?? chapter}</Text> : null))}
      {flow?.arrows.map((arrow) => <Line key={`${arrow.from}>${arrow.key}`} arrow={arrow} scale={scale} />)}
      {Object.values(flow?.cards ?? {}).map(({ id, x, y }) => {
        const known = Object.hasOwn(been, id);
        const scene = story.scenes[id];
        // A name only the script uses says less than how the scene begins.
        const name = known ? (scene.name !== humanize(id) ? scene.name : been[id] || scene.name) : UNKNOWN;
        const here = screen === "game" && progress?.scene === id;
        const place = known ? placeOf(scene) : undefined;
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={known ? name : words.notFound}
            disabled={!known}
            onPress={() => {
              click();
              void visit(id).then(onVisit);
            }}
            style={(state) => [styles.card, { left: x * scale, top: y * scale, width, height }, !known && styles.unknown, here && styles.here, (state as { hovered?: boolean }).hovered && known && styles.near]}
          >
            <View style={[styles.picture, { height: (width * 9) / 16 }]}>{place ? <PlacePicture name={place} as="small" /> : !known && <Ionicons name="help" size={28} color={colors.haze} />}</View>
            {known && (
              <Text style={styles.name} numberOfLines={2}>
                {name}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** The way from one scene to another. It only goes across and down, so each part of it is a thin box. */
function Line({ arrow: { points, later }, scale }: { arrow: Arrow; scale: number }) {
  const at = points.map(([x, y]) => [x * scale, y * scale]);
  const [endX, endY] = at[at.length - 1];
  return (
    <View style={[StyleSheet.absoluteFill, later && styles.later]} pointerEvents="none">
      {at.slice(1).map(([x, y], index) => {
        const [fromX, fromY] = at[index];
        return <View key={index} style={[styles.line, { left: Math.min(x, fromX) - 1, top: Math.min(y, fromY) - 1, width: Math.abs(x - fromX) + 2, height: Math.abs(y - fromY) + 2 }]} />;
      })}
      <Ionicons name="caret-forward" size={13} color={colors.haze} style={{ position: "absolute", left: endX - 10, top: endY - 7 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  chapter: { position: "absolute", left: 0, right: 0, fontFamily: fonts.title, fontSize: 16, lineHeight: 24, color: colors.coral },
  line: { position: "absolute", backgroundColor: "#7a6ca8" },
  later: { opacity: 0.5 },
  card: { position: "absolute", borderRadius: 12, overflow: "hidden", backgroundColor: colors.dusk, borderWidth: 2, borderColor: "transparent" },
  unknown: { backgroundColor: "#2b2150" },
  here: { borderColor: colors.coral },
  near: { backgroundColor: "#46387a" },
  picture: { width: "100%", overflow: "hidden", alignItems: "center", justifyContent: "center" },
  name: { paddingHorizontal: 8, paddingTop: 4, fontFamily: fonts.strong, fontSize: 12, lineHeight: 16, color: colors.cream },
});
