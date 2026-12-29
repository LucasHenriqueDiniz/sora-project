import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { currentLine, fill } from "@core/run.ts";
import { colors, fonts } from "@/constants/theme";
import { usePlayer, type Moment } from "@/lib/player";
import { useWords } from "@/lib/words";
import Panel from "./Panel";
import Words from "./Words";

/** Everything that was said and picked so far, with the newest at the bottom. */
export default function LogPanel({ onClose }: { onClose: () => void }) {
  const { bundle, past, progress } = usePlayer();
  const words = useWords();
  const moments: Moment[] = progress ? [...past, { progress }] : past;

  return (
    <Panel title={words.log} onClose={onClose} fromTheEnd>
      {moments.map(({ progress, picked }, index) => {
        const line = currentLine(bundle.story, progress);
        return (
          <View key={index}>
            {line && (
              <Text style={styles.line}>
                {line.who && <Text style={styles.who}>{bundle.story.people[line.who]?.name ?? line.who} </Text>}
                <Words text={fill(line.text, progress.values)} />
              </Text>
            )}
            {picked && (
              <Text style={styles.picked}>
                {words.chose}: {picked}
              </Text>
            )}
          </View>
        );
      })}
    </Panel>
  );
}

const styles = StyleSheet.create({
  line: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: colors.cream },
  who: { fontFamily: fonts.strong, color: colors.coral },
  picked: { fontFamily: fonts.strong, fontSize: 15, lineHeight: 22, color: colors.sky, marginTop: 6 },
});
