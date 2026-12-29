import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "@/constants/theme";
import { faceFile, source, useSize } from "@/lib/bundle";
import { usePlayer } from "@/lib/player";
import type { Progress } from "@core/types.ts";
import { isSmall } from "./Sprite";

const mood = (points: number) => (points <= -10 ? "Upset with you" : points < 5 ? "Knows you" : points < 20 ? "Likes you" : "Close to you");

/** The values the story wants the player to see: money, friendships and plain numbers. */
export default function Friends({ progress }: { progress: Progress }) {
  const { story } = usePlayer((state) => state.bundle);
  return (
    <View style={styles.list}>
      {Object.entries(story.values).map(([name, info]) => {
        const value = progress.values[name] ?? info.start;
        // Nobody shows up here before the story does something with them.
        if (!info.show || (info.show === "friend" && value === info.start)) return null;
        if (info.show === "friend") {
          return (
            <View key={name} style={styles.row}>
              <Face who={info.who ?? ""} upset={Number(value) < 0} />
              <Text style={styles.name}>{info.label ?? story.people[info.who ?? ""]?.name ?? name}</Text>
              <Text style={[styles.mood, Number(value) <= -10 && { color: colors.coral }]}>{mood(Number(value))}</Text>
            </View>
          );
        }
        return (
          <View key={name} style={styles.row}>
            <View style={[styles.face, styles.icon]}>
              <Ionicons name={info.show === "money" ? "wallet" : "stats-chart"} size={22} color={colors.ink} />
            </View>
            <Text style={styles.name}>{info.label ?? name}</Text>
            <Text style={styles.value}>
              {info.unit}
              {String(value)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function Face({ who, upset }: { who: string; upset: boolean }) {
  const bundle = usePlayer((state) => state.bundle);
  const file = faceFile(bundle, who, upset && bundle.library.people[who]?.angry ? "angry" : undefined);
  const size = useSize(file);
  return (
    <View style={styles.face}>
      {file !== undefined && size && <Image source={source(file)} resizeMode="cover" style={isSmall(size) ? styles.small : headOf(size)} />}
    </View>
  );
}

/** The top quarter of someone standing, where the head is, in the middle of the circle. */
function headOf(size: { width: number; height: number }) {
  const height = 170;
  const width = (height * size.width) / size.height;
  return { position: "absolute", width, height, left: (styles.face.width - width) / 2, top: -4 } as const;
}

const styles = StyleSheet.create({
  list: { gap: 8, alignSelf: "stretch" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 8, paddingRight: 16, borderRadius: 18, backgroundColor: colors.dusk },
  face: { width: 44, height: 44, borderRadius: 22, overflow: "hidden", backgroundColor: colors.haze },
  icon: { backgroundColor: colors.sky, alignItems: "center", justifyContent: "center" },
  small: { position: "absolute", width: 56, height: 56, left: -6, top: -1 },
  name: { fontFamily: fonts.strong, fontSize: 16, color: colors.cream, flex: 1 },
  value: { fontFamily: fonts.strong, fontSize: 18, color: colors.sky },
  mood: { fontFamily: fonts.text, fontSize: 14, color: colors.sky },
});
