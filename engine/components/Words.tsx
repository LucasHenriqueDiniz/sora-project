import React from "react";
import { StyleSheet, Text } from "react-native";
import { styled } from "@core/run.ts";
import { fonts } from "@/constants/theme";

/** A text with its `*italics*` and its `**bold**`. The letters past `shown` keep their room, unseen, so words never jump to another row. */
export default function Words({ text, shown = Infinity }: { text: string; shown?: number }) {
  let from = 0;
  return (
    <>
      {styled(text).map((part, index) => {
        const until = Math.max(0, shown - from);
        from += part.text.length;
        const style = part.style && styles[part.style];
        return (
          <Text key={index} style={style}>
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
  unseen: { color: "transparent" },
});
