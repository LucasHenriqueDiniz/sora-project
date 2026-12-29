import React, { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text } from "react-native";
import { colors, fonts } from "@/constants/theme";

/** Announces a chapter for a moment. It never blocks a tap. */
export default function ChapterCard({ title }: { title: string | null }) {
  const [visible, setVisible] = useState(true);
  const show = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!title) return;
    setVisible(true);
    show.setValue(0);
    const animation = Animated.sequence([
      Animated.timing(show, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.delay(1700),
      Animated.timing(show, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]);
    animation.start(({ finished }) => finished && setVisible(false));
    return () => animation.stop();
  }, [title, show]);

  if (!title || !visible) return null;
  const [number, name] = title.includes(": ") ? title.split(/: (.*)/s) : ["", title];
  return (
    <Animated.View style={[styles.card, { opacity: show }]} pointerEvents="none">
      {!!number && <Text style={styles.number}>{number}</Text>}
      <Text style={styles.name}>{name}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute", top: "8%", left: 0, right: 0, paddingVertical: 14, alignItems: "center", backgroundColor: colors.panel, zIndex: 4 },
  number: { fontFamily: fonts.strong, fontSize: 15, color: colors.coral, marginBottom: 2 },
  name: { fontFamily: fonts.title, fontSize: 28, lineHeight: 36, color: colors.cream, textAlign: "center", paddingHorizontal: 20 },
});
