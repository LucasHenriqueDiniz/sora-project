import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { Story } from "@core/types.ts";
import { colors, fonts } from "@/constants/theme";
import { usePlayer } from "@/lib/player";
import { useWords } from "@/lib/words";
import Head from "./Head";
import Panel from "./Panel";

/** The people and the words the player has met, of the ones the story has something to say about. */
export const notesOf = (story: Story, found: Record<string, true>) => ({
  people: Object.entries(story.people).filter(([who, { about }]) => about && found[`people/${who}`]),
  words: Object.entries(story.words ?? {}).filter(([word]) => found[`words/${word}`]),
});

export default function Notes({ onClose }: { onClose: () => void }) {
  const { bundle, found } = usePlayer();
  const labels = useWords();
  const { people, words } = notesOf(bundle.story, found);
  return (
    <Panel title={labels.notes} onClose={onClose}>
      {people.length > 0 && words.length > 0 && <Text style={styles.group}>{labels.people}</Text>}
      {people.map(([who, { name, about }]) => (
        <View key={who} style={styles.person}>
          <Head who={who} size={52} />
          <View style={styles.fill}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.about}>{about}</Text>
          </View>
        </View>
      ))}
      {people.length > 0 && words.length > 0 && <Text style={styles.group}>{labels.explained}</Text>}
      {words.map(([word, about]) => (
        <View key={word} style={styles.word}>
          <Text style={[styles.name, styles.term]}>{word}</Text>
          <Text style={styles.about}>{about}</Text>
        </View>
      ))}
    </Panel>
  );
}

/** What one word means, for a tap on it in the middle of a line. */
export function Meaning({ word, onClose }: { word: string; onClose: () => void }) {
  const about = usePlayer((state) => state.bundle.story.words?.[word]);
  return (
    <Panel title={word} onClose={onClose}>
      <Text style={styles.about}>{about}</Text>
    </Panel>
  );
}

const styles = StyleSheet.create({
  group: { fontFamily: fonts.strong, fontSize: 14, color: colors.haze },
  person: { flexDirection: "row", gap: 12, padding: 12, borderRadius: 18, backgroundColor: colors.dusk },
  fill: { flex: 1 },
  word: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 18, backgroundColor: colors.dusk },
  name: { fontFamily: fonts.strong, fontSize: 17, lineHeight: 24, color: colors.cream },
  term: { color: colors.sky },
  about: { fontFamily: fonts.text, fontSize: 16, lineHeight: 23, color: colors.cream },
});
