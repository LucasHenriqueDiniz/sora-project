import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { plain } from "@core/run.ts";
import { colors, fonts } from "@/constants/theme";
import Words from "./Words";

interface Props {
  text: string;
  /** Milliseconds per letter. */
  speed: number;
  /** Multiplies the size of the letters. */
  size: number;
  done: boolean;
  onDone: () => void;
  onWord: (word: string) => void;
}

/** Shows the line letter by letter. */
export default function Typewriter({ text, speed, size, done, onDone, onWord }: Props) {
  const [count, setCount] = useState(0);
  const finished = useRef(onDone);
  finished.current = onDone;
  const { length } = plain(text);

  useEffect(() => {
    if (done) return;
    if (speed === 0) {
      finished.current();
      return;
    }
    const began = Date.now();
    const timer = setInterval(() => {
      const letters = Math.floor((Date.now() - began) / speed);
      setCount(letters);
      if (letters >= length) finished.current();
    }, 16);
    return () => clearInterval(timer);
  }, [length, speed, done]);

  return (
    <Text style={[styles.text, { fontSize: 19 * size, lineHeight: 29 * size }]} accessibilityLabel={plain(text)}>
      <Words text={text} shown={done ? length : count} onWord={onWord} />
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.text, color: colors.cream },
});
