import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "@/constants/theme";
import { click } from "@/lib/audio";
import { usePlayer, type Save } from "@/lib/player";
import { useWords } from "@/lib/words";
import { PlacePicture } from "./Backdrop";
import Button from "./Button";
import Panel from "./Panel";

interface Props {
  mode: "save" | "load";
  onClose: () => void;
  /** A save was opened, so whatever is in front of the game has to go. */
  onOpen?: () => void;
}

/** The save slots. The same list saves and loads. */
export default function SavesPanel({ mode, onClose, onOpen }: Props) {
  const { auto, saves, save, open } = usePlayer();
  const words = useWords();
  const load = (one: Save) => {
    open(one);
    onOpen?.();
  };
  const [replacing, setReplacing] = useState<number | null>(null);

  if (replacing !== null) {
    return (
      <Panel title={words.replaceAsk} onClose={() => setReplacing(null)}>
        <Slot name={`${words.slot} ${replacing + 1}`} save={saves[replacing]} />
        <Button
          main
          label={words.replace}
          onPress={() => {
            save(replacing);
            setReplacing(null);
          }}
        />
        <Button label={words.keep} onPress={() => setReplacing(null)} />
      </Panel>
    );
  }
  return (
    <Panel title={words[mode]} onClose={onClose}>
      {mode === "load" && auto && <Slot name={words.lastLine} save={auto} onPress={() => load(auto)} />}
      {saves.map((one, slot) => (
        <Slot
          key={slot}
          name={`${words.slot} ${slot + 1}`}
          save={one}
          onPress={mode === "save" ? () => (one ? setReplacing(slot) : save(slot)) : one ? () => load(one) : undefined}
        />
      ))}
    </Panel>
  );
}

function Slot({ name, save, onPress }: { name: string; save: Save | null; onPress?: () => void }) {
  const { scenes, language } = usePlayer((state) => state.bundle.story);
  const words = useWords();
  const place = save?.progress.stage.place;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      disabled={!onPress}
      onPress={() => {
        click();
        onPress?.();
      }}
      style={(state) => [styles.slot, (state.pressed || (state as { hovered?: boolean }).hovered) && styles.active, !save && styles.empty]}
    >
      <View style={styles.picture}>{place && <PlacePicture name={place} as="small" />}</View>
      <View style={styles.words}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.line} numberOfLines={2}>
          {save ? save.line || scenes[save.progress.scene]?.name : words.empty}
        </Text>
        {save && <Text style={styles.when}>{new Date(save.at).toLocaleString(language ?? "en", { dateStyle: "medium", timeStyle: "short" })}</Text>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slot: { flexDirection: "row", gap: 12, padding: 8, borderRadius: 14, backgroundColor: colors.dusk, alignItems: "center" },
  active: { backgroundColor: "#46387a" },
  empty: { opacity: 0.65 },
  picture: { width: 92, height: 58, borderRadius: 9, overflow: "hidden", backgroundColor: colors.ink },
  words: { flex: 1 },
  name: { fontFamily: fonts.strong, fontSize: 14, color: colors.coral },
  line: { fontFamily: fonts.text, fontSize: 14, lineHeight: 19, color: colors.cream },
  when: { fontFamily: fonts.text, fontSize: 12, color: colors.haze },
});
