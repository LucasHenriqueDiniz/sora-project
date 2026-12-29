import React, { useRef } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { currentLine, fill } from "@core/run.ts";
import { colors, fonts } from "@/constants/theme";
import { usePlayer, type Moment } from "@/lib/player";
import Panel from "./Panel";

/** Everything that was said and picked so far, with the newest at the bottom. */
export default function LogPanel({ onClose }: { onClose: () => void }) {
  const { bundle, past, progress } = usePlayer();
  const list = useRef<ScrollView>(null);
  const moments: Moment[] = progress ? [...past, { progress }] : past;

  return (
    <Panel title="Log" onClose={onClose} scrollRef={list} onSize={() => list.current?.scrollToEnd({ animated: false })}>
      {moments.map(({ progress, picked }, index) => {
        const line = currentLine(bundle.story, progress);
        return (
          <View key={index}>
            {line && (
              <Text style={styles.line}>
                {line.who && <Text style={styles.who}>{bundle.story.people[line.who]?.name ?? line.who} </Text>}
                {fill(line.text, progress.values)}
              </Text>
            )}
            {picked && <Text style={styles.picked}>You chose: {picked}</Text>}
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
