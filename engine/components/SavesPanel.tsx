import React, { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "@/constants/theme";
import { click } from "@/lib/audio";
import { placeFile, source } from "@/lib/bundle";
import { usePlayer, type Save } from "@/lib/player";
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
  const load = (one: Save) => {
    open(one);
    onOpen?.();
  };
  const [replacing, setReplacing] = useState<number | null>(null);

  if (replacing !== null) {
    return (
      <Panel title="Replace this save?" onClose={() => setReplacing(null)}>
        <Slot name={`Save ${replacing + 1}`} save={saves[replacing]} />
        <Button
          main
          label="Replace it"
          onPress={() => {
            save(replacing);
            setReplacing(null);
          }}
        />
        <Button label="Keep it" onPress={() => setReplacing(null)} />
      </Panel>
    );
  }
  return (
    <Panel title={mode === "save" ? "Save" : "Load"} onClose={onClose}>
      {mode === "load" && auto && <Slot name="Last line you read" save={auto} onPress={() => load(auto)} />}
      {saves.map((one, slot) => (
        <Slot
          key={slot}
          name={`Save ${slot + 1}`}
          save={one}
          onPress={mode === "save" ? () => (one ? setReplacing(slot) : save(slot)) : one ? () => load(one) : undefined}
        />
      ))}
    </Panel>
  );
}

function Slot({ name, save, onPress }: { name: string; save: Save | null; onPress?: () => void }) {
  const bundle = usePlayer((state) => state.bundle);
  const picture = placeFile(bundle, save?.progress.stage.place);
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
      <View style={styles.picture}>{picture !== undefined && <Image source={source(picture)} style={styles.image} resizeMode="cover" />}</View>
      <View style={styles.words}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.line} numberOfLines={2}>
          {save ? save.line || bundle.story.scenes[save.progress.scene]?.name : "Empty"}
        </Text>
        {save && <Text style={styles.when}>{new Date(save.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</Text>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slot: { flexDirection: "row", gap: 12, padding: 8, borderRadius: 14, backgroundColor: colors.dusk, alignItems: "center" },
  active: { backgroundColor: "#46387a" },
  empty: { opacity: 0.65 },
  picture: { width: 92, height: 58, borderRadius: 9, overflow: "hidden", backgroundColor: colors.ink },
  image: { width: "100%", height: "100%" },
  words: { flex: 1 },
  name: { fontFamily: fonts.strong, fontSize: 14, color: colors.coral },
  line: { fontFamily: fonts.text, fontSize: 14, lineHeight: 19, color: colors.cream },
  when: { fontFamily: fonts.text, fontSize: 12, color: colors.haze },
});
