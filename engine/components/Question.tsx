import React, { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fill } from "@core/run.ts";
import type { Ask, Progress } from "@core/types.ts";
import { colors, fonts, SHORT } from "@/constants/theme";
import { usePlayer } from "@/lib/player";
import { useScreen } from "@/lib/screen";
import { useWords } from "@/lib/words";
import Button from "./Button";

const LONGEST = 24;
/** The room a button in a corner takes. */
const BUTTON = 88;

/** Something for the player to write, such as their name. */
export default function Question({ ask, progress }: { ask: Ask; progress: Progress }) {
  const answer = usePlayer((state) => state.answer);
  const words = useWords();
  const { height } = useScreen();
  const insets = useSafeAreaInsets();
  const short = height < SHORT;
  const [text, setText] = useState(String(progress.values[ask.name] ?? ""));
  const send = () => text.trim() && answer(text.trim());
  return (
    <View testID="room" style={[styles.room, short ? { paddingTop: insets.top + 6, paddingLeft: insets.left + BUTTON, paddingRight: insets.right + BUTTON } : { paddingTop: height * 0.2 }]}>
      <View style={[styles.card, short && styles.low]}>
        <Text style={[styles.question, short && styles.small]}>{fill(ask.text, progress.values)}</Text>
        <View style={short ? styles.line : styles.lines}>
          <TextInput
            autoFocus
            selectTextOnFocus
            // On its side, an Android phone would write on a blank page of its own, without the question.
            disableFullscreenUI
            value={text}
            maxLength={LONGEST}
            accessibilityLabel={ask.text}
            onChangeText={setText}
            onSubmitEditing={send}
            returnKeyType="done"
            style={[styles.input, short && styles.wide]}
          />
          <Button main label={words.ok} onPress={send} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // High on the screen, because the keyboard of a phone takes the rest.
  room: { ...StyleSheet.absoluteFillObject, alignItems: "center", paddingHorizontal: 20, backgroundColor: "rgba(15, 10, 32, 0.55)", zIndex: 5 },
  card: { width: "100%", maxWidth: 420, gap: 16, padding: 24, borderRadius: 26, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.night },
  // All of it has to fit between the top and the keyboard.
  low: { maxWidth: 640, gap: 6, padding: 12, paddingHorizontal: 16, borderRadius: 20 },
  lines: { gap: 16 },
  line: { flexDirection: "row", alignItems: "center", gap: 10 },
  wide: { flex: 1, height: 50 },
  question: { fontFamily: fonts.title, fontSize: 24, lineHeight: 34, color: colors.cream },
  small: { fontSize: 18, lineHeight: 24 },
  input: { height: 54, paddingHorizontal: 18, borderRadius: 14, fontFamily: fonts.strong, fontSize: 20, color: colors.cream, backgroundColor: colors.dusk },
});
