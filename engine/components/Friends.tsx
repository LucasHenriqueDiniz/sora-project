import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "@/constants/theme";
import { characters } from "@/data/characters";
import library from "@/data/library.json";
import type { Progress } from "@/lib/story";

const names = library.characters as Record<string, { name: string }>;

const mood = (points: number) => (points <= -10 ? "Upset with you" : points < 5 ? "Knows you" : points < 20 ? "Likes you" : "Close to you");

/** Money and friendships, as the story has changed them so far. */
export default function Friends({ progress }: { progress: Progress }) {
  const met = Object.entries(progress.friendship).filter(([id]) => characters[id]);
  return (
    <View style={styles.list}>
      <View style={styles.row}>
        <View style={[styles.face, styles.wallet]}>
          <Ionicons name="wallet" size={22} color={colors.ink} />
        </View>
        <Text style={styles.name}>Wallet</Text>
        <Text style={styles.value}>¥{progress.money}</Text>
      </View>
      {met.map(([id, points]) => {
        const character = characters[id];
        const cat = id === "cat";
        return (
          <View key={id} style={styles.row}>
            <View style={styles.face}>
              <Image
                source={(points < 0 && character.emotions.angry ? character.emotions.angry : character.emotions.neutral).image}
                resizeMode="cover"
                style={cat ? styles.cat : styles.person}
              />
            </View>
            <Text style={styles.name}>{names[id]?.name ?? id}</Text>
            <Text style={[styles.mood, points <= -10 && { color: colors.coral }]}>{mood(points)}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8, alignSelf: "stretch" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 8, paddingRight: 16, borderRadius: 18, backgroundColor: colors.dusk },
  face: { width: 44, height: 44, borderRadius: 22, overflow: "hidden", backgroundColor: colors.haze },
  wallet: { backgroundColor: colors.sky, alignItems: "center", justifyContent: "center" },
  person: { position: "absolute", width: 108, height: 230, left: -30, top: -6 },
  cat: { position: "absolute", width: 56, height: 56, left: -6, top: -1 },
  name: { fontFamily: fonts.strong, fontSize: 16, color: colors.cream, flex: 1 },
  value: { fontFamily: fonts.strong, fontSize: 18, color: colors.sky },
  mood: { fontFamily: fonts.text, fontSize: 14, color: colors.sky },
});
