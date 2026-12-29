import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { dayOf } from "@core/run.ts";
import { humanize } from "@core/script.ts";
import { tones } from "@core/standin.ts";
import type { Progress, Value, ValueInfo } from "@core/types.ts";
import { colors, fonts } from "@/constants/theme";
import { source } from "@/lib/bundle";
import { usePlayer } from "@/lib/player";
import { useWords } from "@/lib/words";
import Head from "./Head";

/** Where a friendship goes from one name to the next. docs/SCRIPT.md says so too. */
const STEPS = [-10, 5, 20];
const stepOf = (points: number) => (points <= STEPS[0] ? 0 : points < STEPS[1] ? 1 : points < STEPS[2] ? 2 : 3);

const has = (value: Value) => value === true || Number(value) > 0;
const nameOf = (name: string, info: ValueInfo) => info.label ?? humanize(name);

/** Writes a day in the language of the story. Many of them start it with a small letter, and here it stands alone. */
function useDay() {
  const language = usePlayer((state) => state.bundle.story.language) ?? "en";
  return (day: Date, how: Intl.DateTimeFormatOptions) => {
    const text = day.toLocaleDateString(language, { ...how, timeZone: "UTC" }).replace(/\.$/, "");
    return text.charAt(0).toUpperCase() + text.slice(1);
  };
}

/** The values the story wants the player to see: the day, money, friendships, bars and plain numbers. */
export default function Values({ progress }: { progress: Progress }) {
  const { story, library } = usePlayer((state) => state.bundle);
  const words = useWords();
  const say = useDay();
  return (
    <View style={styles.list}>
      {Object.entries(story.values).map(([name, info]) => {
        const value = progress.values[name] ?? info.start;
        // Nobody shows up here before the story does something with them.
        if (!info.show || info.show === "item" || (info.show === "friend" && value === info.start)) return null;
        if (info.show === "date") {
          const day = dayOf(info, value);
          return (
            <View key={name} style={styles.row}>
              <View style={styles.leaf}>
                <Text style={styles.month}>{say(day, { month: "short" }).toUpperCase()}</Text>
                <Text style={styles.day}>{day.getUTCDate()}</Text>
              </View>
              <Text style={styles.name}>{say(day, { weekday: "long" })}</Text>
              {info.label && <Text style={styles.mood}>{info.label}</Text>}
            </View>
          );
        }
        if (info.show === "friend") {
          const step = stepOf(Number(value));
          return (
            <View key={name} style={styles.row}>
              <Head who={info.who ?? ""} face={Number(value) < 0 && library.people[info.who ?? ""]?.angry ? "angry" : undefined} size={44} />
              <Text style={styles.name}>{info.label ?? story.people[info.who ?? ""]?.name ?? humanize(name)}</Text>
              <Text style={[styles.mood, step === 0 && { color: colors.coral }]}>{words.moods[step]}</Text>
            </View>
          );
        }
        if (info.show === "bar") {
          return (
            <View key={name} style={[styles.row, styles.barRow]}>
              <Text style={styles.name}>{nameOf(name, info)}</Text>
              <Bar value={Number(value)} max={info.max ?? 1} width="100%" />
            </View>
          );
        }
        return (
          <View key={name} style={styles.row}>
            <View style={styles.icon}>
              <Ionicons name={info.show === "money" ? "wallet" : "stats-chart"} size={22} color={colors.ink} />
            </View>
            <Text style={styles.name}>{nameOf(name, info)}</Text>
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

/** One piece for each point, or a plain bar when they are too many to count. */
function Bar({ value, max, width }: { value: number; max: number; width: number | "100%" }) {
  const pieces = max <= 10 ? max : 1;
  return (
    <View style={[styles.bar, { width }]} accessibilityLabel={`${value} / ${max}`}>
      {Array.from({ length: pieces }, (_, index) => (
        <View key={index} style={styles.piece}>
          <View style={[styles.full, { width: `${Math.max(0, Math.min(1, (value / max) * pieces - index)) * 100}%` }]} />
        </View>
      ))}
    </View>
  );
}

/** What the story keeps in sight all the time, at the top of the screen. */
export function InSight({ progress }: { progress: Progress }) {
  const { story } = usePlayer((state) => state.bundle);
  const say = useDay();
  const shown = Object.entries(story.values).filter(([name, info]) => info.always && (info.show !== "item" || has(progress.values[name] ?? info.start)));
  if (!shown.length) return null;
  return (
    <View style={styles.sight} pointerEvents="none">
      {shown.map(([name, info]) => {
        const value = progress.values[name] ?? info.start;
        if (info.show === "date") {
          return (
            <View key={name} style={styles.chip}>
              <Ionicons name="calendar" size={16} color={colors.coral} />
              <Text style={styles.chipName}>{say(dayOf(info, value), { weekday: "short", day: "numeric", month: "short" })}</Text>
            </View>
          );
        }
        return (
          <View key={name} style={styles.chip}>
            {info.show === "friend" && <Head who={info.who ?? ""} size={24} />}
            {info.show === "item" && <Item name={name} size={24} />}
            {!info.unit && <Text style={styles.chipName}>{info.show === "friend" ? info.label ?? story.people[info.who ?? ""]?.name : nameOf(name, info)}</Text>}
            {info.show === "bar" ? (
              <Bar value={Number(value)} max={info.max ?? 1} width={70} />
            ) : (
              typeof value === "number" && (
                <Text style={styles.chipValue}>
                  {info.unit}
                  {value}
                </Text>
              )
            )}
          </View>
        );
      })}
    </View>
  );
}

/** Everything the player has with them. */
export const bagOf = (values: Record<string, ValueInfo>, progress: Progress) => Object.entries(values).filter(([name, info]) => info.show === "item" && has(progress.values[name] ?? info.start));

export function Bag({ progress }: { progress: Progress }) {
  const { story } = usePlayer((state) => state.bundle);
  const items = bagOf(story.values, progress);
  const [open, setOpen] = useState(items[0]?.[0]);
  const info = story.values[open ?? ""];
  return (
    <>
      <View style={styles.items}>
        {items.map(([name, item]) => {
          const many = progress.values[name];
          return (
            <Pressable key={name} accessibilityRole="button" accessibilityLabel={nameOf(name, item)} onPress={() => setOpen(name)} style={[styles.item, open === name && styles.itemOpen]}>
              <Item name={name} size={64} />
              {typeof many === "number" && many > 1 && <Text style={styles.many}>{many}</Text>}
            </Pressable>
          );
        })}
      </View>
      {info && (
        <View style={styles.about}>
          <Text style={styles.value}>{nameOf(open!, info)}</Text>
          {!!info.about && <Text style={styles.text}>{info.about}</Text>}
        </View>
      )}
    </>
  );
}

function Item({ name, size }: { name: string; size: number }) {
  const { library, files, story } = usePlayer((state) => state.bundle);
  const file = files[library.items[name]];
  if (file !== undefined) return <Image source={source(file)} style={{ width: size, height: size }} resizeMode="contain" />;
  const { high, body } = tones(name);
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.16, backgroundColor: high, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontFamily: fonts.strong, fontSize: size * 0.5, color: body }}>{[...nameOf(name, story.values[name] ?? { start: false })][0]?.toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8, alignSelf: "stretch" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 8, paddingRight: 16, borderRadius: 18, backgroundColor: colors.dusk },
  barRow: { flexDirection: "column", alignItems: "flex-start", gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.sky, alignItems: "center", justifyContent: "center" },
  leaf: { width: 44, borderRadius: 10, overflow: "hidden", backgroundColor: colors.cream },
  month: { fontFamily: fonts.strong, fontSize: 11, lineHeight: 17, color: colors.ink, textAlign: "center", backgroundColor: colors.coral },
  day: { fontFamily: fonts.strong, fontSize: 19, lineHeight: 27, color: colors.ink, textAlign: "center" },
  name: { fontFamily: fonts.strong, fontSize: 16, color: colors.cream, flex: 1 },
  value: { fontFamily: fonts.strong, fontSize: 18, color: colors.sky },
  mood: { fontFamily: fonts.text, fontSize: 14, color: colors.sky },
  bar: { flexDirection: "row", gap: 3, height: 10 },
  piece: { flex: 1, borderRadius: 5, overflow: "hidden", backgroundColor: "rgba(255, 243, 230, 0.2)" },
  full: { height: "100%", backgroundColor: colors.coral },
  sight: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 },
  chip: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 34, paddingHorizontal: 13, paddingVertical: 5, borderRadius: 17, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line },
  chipName: { fontFamily: fonts.strong, fontSize: 14, color: colors.cream },
  chipValue: { fontFamily: fonts.strong, fontSize: 15, color: colors.sky },
  items: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  item: { padding: 8, borderRadius: 18, borderWidth: 2, borderColor: "transparent", backgroundColor: colors.dusk },
  itemOpen: { borderColor: colors.coral },
  many: { position: "absolute", right: 4, bottom: 4, minWidth: 22, paddingHorizontal: 5, borderRadius: 11, fontFamily: fonts.strong, fontSize: 14, lineHeight: 22, textAlign: "center", color: colors.ink, backgroundColor: colors.cream, overflow: "hidden" },
  about: { gap: 4, padding: 14, borderRadius: 16, backgroundColor: colors.dusk },
  text: { fontFamily: fonts.text, fontSize: 16, lineHeight: 23, color: colors.cream },
});
