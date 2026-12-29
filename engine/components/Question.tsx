import React, { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { fill } from "@core/run.ts";
import type { Ask, Progress } from "@core/types.ts";
import { colors, fonts, SHORT } from "@/constants/theme";
import { usePlayer } from "@/lib/player";
import { useScreen } from "@/lib/screen";
import { useWords } from "@/lib/words";
import Button from "./Button";

const LONGEST = 24;

/** Something for the player to write, such as their name. */
export default function Question({ ask, progress }: { ask: Ask; progress: Progress }) {
  const answer = usePlayer((state) => state.answer);
  const words = useWords();
  const { height } = useScreen();
  const [text, setText] = useState(String(progress.values[ask.name] ?? ""));
  const send = () => text.trim() && answer(text.trim());
  return (
    <View testID="room" style={[styles.room, { paddingTop: height < SHORT ? 12 : height * 0.2 }]}>
      <View style={styles.card}>
        <Text style={styles.question}>{fill(ask.text, progress.values)}</Text>
        <TextInput autoFocus value={text} maxLength={LONGEST} accessibilityLabel={ask.text} onChangeText={setText} onSubmitEditing={send} returnKeyType="done" style={styles.input} />
        <Button main label={words.ok} onPress={send} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // High on the screen, because the keyboard of a phone takes the rest.
  room: { ...StyleSheet.absoluteFillObject, alignItems: "center", paddingHorizontal: 20, backgroundColor: "rgba(15, 10, 32, 0.55)", zIndex: 5 },
  card: { width: "100%", maxWidth: 420, gap: 16, padding: 24, borderRadius: 26, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.night },
  question: { fontFamily: fonts.title, fontSize: 24, lineHeight: 34, color: colors.cream },
  input: { height: 54, paddingHorizontal: 18, borderRadius: 14, fontFamily: fonts.strong, fontSize: 20, color: colors.cream, backgroundColor: colors.dusk },
});
