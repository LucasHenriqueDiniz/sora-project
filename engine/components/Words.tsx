import React from "react";
import { StyleSheet, Text } from "react-native";
import { styled } from "@core/run.ts";
import { colors, fonts } from "@/constants/theme";
import { usePlayer } from "@/lib/player";

interface Props {
  text: string;
  /** The letters past this one keep their room, unseen, so words never jump to another row. */
  shown?: number;
  /** What a tap does on a word the story explains. Without this they look like the rest. */
  onWord?: (word: string) => void;
}

/** A text with its `*italics*` and its `**bold**`. */
export default function Words({ text, shown = Infinity, onWord }: Props) {
  const words = usePlayer((state) => state.bundle.story.words);
  let from = 0;
  return (
    <>
      {styled(text, onWord && words ? Object.keys(words) : []).map((part, index) => {
        const until = Math.max(0, shown - from);
        from += part.text.length;
        const { word } = part;
        const style = [part.style && styles[part.style], word && until > 0 && styles.word];
        return (
          <Text key={index} style={style} {...(word && { onPress: () => onWord?.(word), accessibilityRole: "link" as const })}>
            {part.text.slice(0, until)}
            {until < part.text.length && <Text style={styles.unseen}>{part.text.slice(until)}</Text>}
          </Text>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  italic: { fontStyle: "italic" },
  bold: { fontFamily: fonts.strong },
  word: { color: colors.sky, textDecorationLine: "underline", textDecorationColor: colors.sky, textDecorationStyle: "dotted" },
  unseen: { color: "transparent" },
});
