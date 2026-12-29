import React, { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { colors, fonts } from "@/constants/theme";
import { usePlayer } from "@/lib/player";
import Button from "./Button";
import Friends from "./Friends";
import Panel from "./Panel";
import SavesPanel from "./SavesPanel";
import SettingsPanel from "./SettingsPanel";

/** The phone in the corner of the game: what you have, who you know and the way out. */
export default function PhoneMenu({ onClose }: { onClose: () => void }) {
  const [open, setOpen] = useState<"settings" | "save" | "load" | null>(null);
  const { progress, preview, toTitle } = usePlayer();
  if (!progress) return null;
  if (open === "settings") return <SettingsPanel onClose={() => setOpen(null)} />;
  if (open) return <SavesPanel mode={open} onClose={() => setOpen(null)} onOpen={onClose} />;

  return (
    <Panel title="Phone" onClose={onClose}>
      {progress.chapter && <Text style={styles.chapter}>{progress.chapter}</Text>}
      <Friends progress={progress} />
      {!preview && <Button label="Save" icon="bookmark-outline" onPress={() => setOpen("save")} />}
      {!preview && <Button label="Load" icon="folder-open-outline" onPress={() => setOpen("load")} />}
      <Button label="Settings" icon="options-outline" onPress={() => setOpen("settings")} />
      <Button label="Back to the title" icon="exit-outline" onPress={toTitle} />
      <Text style={styles.note}>
        {preview ? "Playing from the editor. Nothing is saved." : "The game also saves by itself on every line."}
      </Text>
    </Panel>
  );
}

const styles = StyleSheet.create({
  chapter: { fontFamily: fonts.text, fontSize: 15, color: colors.haze, marginTop: -8 },
  note: { fontFamily: fonts.text, fontSize: 13, color: colors.haze, textAlign: "center", marginTop: 4 },
});
