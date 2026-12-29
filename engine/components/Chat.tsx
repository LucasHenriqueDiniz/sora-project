import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useRef, useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { humanize } from "@core/script.ts";
import type { Message, Stage } from "@core/types.ts";
import { colors, fonts, SHORT, WIDE } from "@/constants/theme";
import { usePlayer } from "@/lib/player";
import { useScreen } from "@/lib/screen";
import Head from "./Head";
import Words from "./Words";

interface Props {
  chat: NonNullable<Stage["chat"]>;
  /** The newest message is still being written. */
  writing: boolean;
  /** The bottom of the screen that is taken by something else. */
  floor: number;
  top: number;
  onPress: () => void;
  onWord: (word: string) => void;
  /** What the player can answer. */
  children?: React.ReactNode;
}

/** A conversation on a phone, or on a computer. The lines of the story are its messages. */
export default function Chat({ chat, writing, floor, top, onPress, onWord, children }: Props) {
  const { width, height } = useScreen();
  const wide = width >= WIDE;
  const short = height < SHORT;
  const computer = chat.on === "computer";
  const list = useRef<ScrollView>(null);
  const rise = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(rise, { toValue: 1, duration: 260, useNativeDriver: true }).start();
  }, [rise]);
  const room = height - floor - top - 12;

  return (
    <>
      {/* On a small screen, whoever is there would only show as a strip on each side. */}
      {!wide && <Animated.View pointerEvents="none" style={[styles.behind, { opacity: rise }]} />}
      <Animated.View
        style={[
          styles.device,
          computer ? styles.computer : styles.phone,
          { top, height: wide ? Math.min(room, computer ? 640 : 720) : room, width: short ? Math.min(600, width - 144) : wide ? (computer ? Math.min(860, width * 0.86) : 390) : width - 20 },
          { opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] },
        ]}
      >
        <ChatHead name={chat.name} computer={computer} low={short} />
        <ScrollView ref={list} style={styles.list} contentContainerStyle={styles.lines} onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}>
          <Pressable onPress={onPress} style={styles.touch}>
            <Messages lines={writing ? chat.lines.slice(0, -1) : chat.lines} onWord={onWord} />
            {writing && <Writing last={chat.lines[chat.lines.length - 1]} />}
          </Pressable>
        </ScrollView>
        {children && <View style={styles.answers}>{children}</View>}
      </Animated.View>
    </>
  );
}

function ChatHead({ name, computer, low }: { name: string; computer: boolean; low: boolean }) {
  const person = usePlayer((state) => state.bundle.story.people[name]);
  return (
    <View style={[styles.head, computer && styles.bar, low && styles.low]}>
      {computer && [colors.coral, "#ffd48a", colors.sky].map((color) => <View key={color} style={[styles.light, { backgroundColor: color }]} />)}
      {person ? <Head who={name} size={low ? 26 : 38} /> : <Ionicons name={computer ? "globe-outline" : "people-circle"} size={computer ? 22 : low ? 26 : 36} color={colors.haze} />}
      <Text style={styles.title} numberOfLines={1}>
        {person?.name ?? (/\s/.test(name) ? name : humanize(name))}
      </Text>
    </View>
  );
}

export function Messages({ lines, onWord }: { lines: Message[]; onWord?: (word: string) => void }) {
  const people = usePlayer((state) => state.bundle.story.people);
  // With more than one other person, it has to say who is who.
  const group = new Set(lines.map((line) => line.who).filter((who) => who && !people[who]?.you)).size > 1;
  return (
    <>
      {lines.map((line, index) => {
        const you = line.you || (line.who && people[line.who]?.you);
        if (!line.who && !you) {
          return (
            <Text key={index} style={styles.note}>
              <Words text={line.text} onWord={onWord} />
            </Text>
          );
        }
        const first = lines[index - 1]?.who !== line.who || Boolean(lines[index - 1]?.you) !== Boolean(line.you);
        return (
          <View key={index} style={[styles.bubble, you ? styles.yours : styles.theirs, first && styles.first]}>
            {group && first && !you && <Text style={[styles.who, { color: people[line.who!]?.color ?? colors.coral }]}>{people[line.who!]?.name ?? line.who}</Text>}
            <Text style={[styles.text, you && styles.yourText]}>
              <Words text={line.text} onWord={you ? undefined : onWord} />
            </Text>
          </View>
        );
      })}
    </>
  );
}

function Writing({ last }: { last: Message | undefined }) {
  const [dots, setDots] = useState(1);
  useEffect(() => {
    const timer = setInterval(() => setDots((now) => (now % 3) + 1), 220);
    return () => clearInterval(timer);
  }, []);
  if (!last?.who) return null;
  return (
    <View style={[styles.bubble, styles.theirs, styles.first]}>
      <Text style={[styles.text, { letterSpacing: 3 }]}>{"•".repeat(dots)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  behind: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(23, 18, 43, 0.78)", zIndex: 1 },
  device: { position: "absolute", alignSelf: "center", backgroundColor: colors.night, borderColor: "#0c0919", overflow: "hidden", zIndex: 3 },
  phone: { borderRadius: 34, borderWidth: 8 },
  computer: { borderRadius: 14, borderWidth: 3, borderColor: colors.dusk },
  head: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: colors.dusk },
  bar: { gap: 8 },
  low: { paddingVertical: 5 },
  light: { width: 11, height: 11, borderRadius: 6 },
  title: { fontFamily: fonts.strong, fontSize: 17, color: colors.cream, flex: 1 },
  list: { flex: 1 },
  lines: { flexGrow: 1 },
  touch: { flexGrow: 1, padding: 14, gap: 4, justifyContent: "flex-end" },
  bubble: { maxWidth: "82%", paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18 },
  first: { marginTop: 8 },
  theirs: { alignSelf: "flex-start", backgroundColor: colors.dusk, borderBottomLeftRadius: 5 },
  yours: { alignSelf: "flex-end", backgroundColor: colors.sky, borderBottomRightRadius: 5 },
  who: { fontFamily: fonts.strong, fontSize: 13, marginBottom: 1 },
  text: { fontFamily: fonts.text, fontSize: 17, lineHeight: 24, color: colors.cream },
  yourText: { color: colors.ink },
  note: { fontFamily: fonts.text, fontSize: 14, lineHeight: 20, color: colors.haze, textAlign: "center", marginVertical: 8, paddingHorizontal: 20 },
  answers: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", padding: 12, gap: 8, borderTopWidth: 1, borderTopColor: colors.line },
});
