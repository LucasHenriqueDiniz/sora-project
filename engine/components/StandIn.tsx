import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { humanize } from "@core/script.ts";
import { PLAIN, tones } from "@core/standin.ts";
import { colors, fonts } from "@/constants/theme";
import { usePlayer } from "@/lib/player";

/** What stands in for a picture nobody made yet. core/standin.ts draws the same for the board and the editor. */

interface PlaceProps {
  name: string;
  /** `small` for a picture the size of a stamp, and `bare` for only the colours. */
  as?: "small" | "bare";
}

export function StandInPlace({ name, as }: PlaceProps) {
  const wanted = usePlayer((state) => state.bundle.story.wanted);
  if (Object.hasOwn(PLAIN, name)) return <View style={[StyleSheet.absoluteFill, { backgroundColor: PLAIN[name] }]} />;
  const { high, low } = tones(name);
  return (
    <LinearGradient colors={[high, low]} style={[StyleSheet.absoluteFill, as === "small" ? styles.small : styles.place]}>
      {as !== "bare" && <Text style={as ? styles.smallName : styles.name}>{humanize(name)}</Text>}
      {!as && <Text style={styles.about}>{wanted?.[`places/${name}`]}</Text>}
    </LinearGradient>
  );
}

/** Someone with no picture: a doll of their colour, with their name on it. */
export function StandInPerson({ who, face, height }: { who: string; face?: string; height: number }) {
  const person = usePlayer((state) => state.bundle.story.people[who]);
  const name = person?.name ?? who;
  const part = (share: number) => height * share;
  const skin = { backgroundColor: person?.color ?? tones(who).body, borderColor: colors.cream, borderWidth: part(0.007) };
  const eye = [styles.eye, { width: part(0.022), height: part(0.022), top: part(0.155) }];
  return (
    <View style={styles.person}>
      <View style={[styles.body, skin, { top: part(0.3), width: part(0.324), borderTopLeftRadius: part(0.16), borderTopRightRadius: part(0.16) }]}>
        <Text style={[styles.word, { fontSize: Math.min(part(0.058), part(0.5) / name.length), marginTop: part(0.09) }]} numberOfLines={1}>
          {name}
        </Text>
        <Text style={[styles.word, { fontSize: part(0.04), opacity: 0.75 }]}>{face ? humanize(face).toLowerCase() : ""}</Text>
      </View>
      <View style={[styles.head, skin, { top: part(0.038), width: part(0.24), height: part(0.24), borderRadius: part(0.12) }]} />
      <View style={[eye, { marginLeft: -part(0.085) }]} />
      <View style={[eye, { marginLeft: part(0.085) }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  place: { paddingTop: 92, paddingHorizontal: 26 },
  small: { padding: 6, justifyContent: "flex-end" },
  name: { fontFamily: fonts.title, fontSize: 30, lineHeight: 40, color: colors.cream },
  smallName: { fontFamily: fonts.strong, fontSize: 11, color: colors.cream },
  about: { fontFamily: fonts.text, fontSize: 17, lineHeight: 25, color: colors.cream, opacity: 0.85, maxWidth: 480 },
  person: { width: "100%", height: "100%", alignItems: "center" },
  head: { position: "absolute" },
  body: { position: "absolute", bottom: -20, alignItems: "center" },
  eye: { position: "absolute", borderRadius: 99, backgroundColor: colors.ink },
  word: { fontFamily: fonts.strong, color: colors.ink },
});
