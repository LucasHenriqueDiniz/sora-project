import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { colors, fonts } from "@/constants/theme";

interface Props {
  text: string;
  /** Milliseconds per letter. */
  speed: number;
  /** Multiplies the size of the letters. */
  size: number;
  done: boolean;
  onDone: () => void;
}

/** Shows the line letter by letter. The rest is there but invisible, so words never jump to another row. */
export default function Typewriter({ text, speed, size, done, onDone }: Props) {
  const [count, setCount] = useState(0);
  const finished = useRef(onDone);
  finished.current = onDone;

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
      if (letters >= text.length) finished.current();
    }, 16);
    return () => clearInterval(timer);
  }, [text, speed, done]);

  const shown = done ? text.length : Math.min(count, text.length);
  return (
    <Text style={[styles.text, { fontSize: 19 * size, lineHeight: 29 * size }]} accessibilityLabel={text}>
      {text.slice(0, shown)}
      <Text style={styles.hidden}>{text.slice(shown)}</Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.text, color: colors.cream },
  hidden: { color: "transparent" },
});
