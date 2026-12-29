import React, { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text } from "react-native";
import { colors, fonts } from "@/constants/theme";

interface Props {
  text: string;
  /** Milliseconds per letter. */
  speed: number;
  done: boolean;
  onDone: () => void;
  shake?: boolean;
}

/** Shows the line letter by letter. The rest is there but invisible, so words never jump to another row. */
export default function Typewriter({ text, speed, done, onDone, shake }: Props) {
  const [count, setCount] = useState(0);
  const finished = useRef(onDone);
  finished.current = onDone;
  const offset = useRef(new Animated.Value(0)).current;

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

  useEffect(() => {
    if (!shake) return;
    const to = (toValue: number) => Animated.timing(offset, { toValue, duration: 45, useNativeDriver: true });
    Animated.loop(Animated.sequence([to(5), to(-5), to(3), to(-3), to(0)]), { iterations: 3 }).start();
  }, [shake, text, offset]);

  const shown = done ? text.length : Math.min(count, text.length);
  return (
    <Animated.View style={{ transform: [{ translateX: offset }] }}>
      <Text style={styles.text} accessibilityLabel={text}>
        {text.slice(0, shown)}
        <Text style={styles.hidden}>{text.slice(shown)}</Text>
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.text, fontSize: 19, lineHeight: 29, color: colors.cream },
  hidden: { color: "transparent" },
});
