import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "@/constants/theme";
import Panel from "./Panel";

const CREDITS = [
  { what: "Backgrounds and characters", who: "Noraneko Games" },
  { what: "Music and shop sounds", who: "FulminisIctus, Convenience Store Audio Pack\nMusic under CC BY-NC 4.0" },
  { what: "Voices", who: "Cici Fyre" },
  { what: "Fonts", who: "Kiwi Maru and Nunito, under the Open Font License" },
];

export default function CreditsPanel({ onClose }: { onClose: () => void }) {
  return (
    <Panel title="Credits" onClose={onClose}>
      {CREDITS.map(({ what, who }) => (
        <View key={what} style={styles.item}>
          <Text style={styles.what}>{what}</Text>
          <Text style={styles.who}>{who}</Text>
        </View>
      ))}
    </Panel>
  );
}

const styles = StyleSheet.create({
  item: { gap: 2 },
  what: { fontFamily: fonts.text, fontSize: 14, color: colors.haze },
  who: { fontFamily: fonts.strong, fontSize: 16, lineHeight: 23, color: colors.cream },
});
