import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "@/constants/theme";
import { usePlayer } from "@/lib/player";
import { useWords } from "@/lib/words";
import Panel from "./Panel";

export default function CreditsPanel({ onClose }: { onClose: () => void }) {
  const credits = usePlayer((state) => state.bundle.story.credits) ?? [];
  return (
    <Panel title={useWords().credits} onClose={onClose}>
      {credits.map(({ what, who }) => (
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
