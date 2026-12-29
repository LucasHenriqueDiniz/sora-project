import React, { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text } from "react-native";
import { colors, fonts } from "@/constants/theme";
import { usePlayer } from "@/lib/player";

interface Card {
  above?: string;
  name: string;
}

/** Announces a chapter, or another timeline, for a moment. It never blocks a tap. */
export default function ChapterCard({ title, timeline }: { title: string | null; timeline?: string }) {
  // A game opened at one line is there to show that line.
  const quiet = usePlayer((state) => Boolean(state.bundle.at));
  const last = useRef<string | null>();
  const [card, setCard] = useState<Card | null>(null);
  const show = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const before = last.current;
    last.current = title;
    const [, number, name] = /^(?:(.+?): )?(.*)$/s.exec(title ?? "") ?? [];
    // Another time in the same chapter only says when.
    const next = timeline && (!title || title === before) ? { name: timeline } : { above: [timeline, number].filter(Boolean).join(" · "), name };
    if (!next.name || (quiet && before === undefined)) return setCard(null);
    setCard(next);
    show.setValue(0);
    const animation = Animated.sequence([
      Animated.timing(show, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.delay(1700),
      Animated.timing(show, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]);
    animation.start(({ finished }) => finished && setCard(null));
    return () => animation.stop();
  }, [title, timeline, quiet, show]);

  if (!card) return null;
  return (
    <Animated.View style={[styles.card, { opacity: show }]} pointerEvents="none">
      {!!card.above && <Text style={styles.number}>{card.above}</Text>}
      <Text style={styles.name}>{card.name}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute", top: "10%", left: 0, right: 0, paddingVertical: 14, alignItems: "center", backgroundColor: colors.panel, zIndex: 4 },
  number: { fontFamily: fonts.strong, fontSize: 15, color: colors.coral, marginBottom: 2 },
  name: { fontFamily: fonts.title, fontSize: 28, lineHeight: 36, color: colors.cream, textAlign: "center", paddingHorizontal: 20 },
});
