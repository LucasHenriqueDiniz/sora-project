import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { plain } from "@core/run.ts";
import { humanize } from "@core/script.ts";
import { colors, fonts } from "@/constants/theme";
import { usePlayer } from "@/lib/player";
import { useWords } from "@/lib/words";
import Album, { hasAlbum } from "./Album";
import { Messages } from "./Chat";
import Head from "./Head";
import Notes, { notesOf } from "./Notes";
import Panel from "./Panel";
import SavesPanel from "./SavesPanel";
import SettingsPanel from "./SettingsPanel";
import Tile from "./Tile";
import Values, { Bag, bagOf } from "./Values";

/** What the button in the corner opens: what you have, who you know, what they wrote to you, and the way out. */
export default function PhoneMenu({ phone, onClose }: { phone: boolean; onClose: () => void }) {
  const [open, setOpen] = useState<"settings" | "save" | "load" | "bag" | "chats" | "notes" | "album" | null>(null);
  const [chat, setChat] = useState<string | null>(null);
  const { bundle, progress, preview, found, toTitle } = usePlayer();
  const words = useWords();
  if (!progress) return null;
  const { people, values } = bundle.story;
  const back = () => setOpen(null);
  const nameOf = (name: string) => people[name]?.name ?? (/\s/.test(name) ? name : humanize(name));

  if (open === "settings") return <SettingsPanel onClose={back} />;
  if (open === "save" || open === "load") return <SavesPanel mode={open} onClose={back} onOpen={onClose} />;
  if (open === "notes") return <Notes onClose={back} />;
  if (open === "album") return <Album onClose={back} onVisit={onClose} />;
  if (open === "bag") {
    return (
      <Panel title={words.bag} onClose={back}>
        <Bag progress={progress} />
      </Panel>
    );
  }
  const chats = Object.entries(progress.chats ?? {});
  if (chat) {
    return (
      <Panel title={nameOf(chat)} onClose={() => setChat(null)} fromTheEnd>
        <Messages lines={progress.chats?.[chat] ?? []} />
      </Panel>
    );
  }
  if (open === "chats") {
    return (
      <Panel title={words.messages} onClose={back}>
        {chats.map(([name, lines]) => (
          <Pressable key={name} accessibilityRole="button" accessibilityLabel={nameOf(name)} onPress={() => setChat(name)} style={styles.chat}>
            <Head who={name} size={46} />
            <View style={styles.words}>
              <Text style={styles.name}>{nameOf(name)}</Text>
              <Text style={styles.last} numberOfLines={1}>
                {plain(lines[lines.length - 1]?.text ?? "")}
              </Text>
            </View>
          </Pressable>
        ))}
      </Panel>
    );
  }

  const notes = notesOf(bundle.story, found);
  return (
    <Panel title={phone ? words.phone : words.menu} onClose={onClose}>
      {progress.chapter && <Text style={styles.chapter}>{progress.chapter}</Text>}
      <Values progress={progress} />
      <View style={styles.apps}>
        {bagOf(values, progress).length > 0 && <Tile icon="bag-handle" color={colors.coral} label={words.bag} onPress={() => setOpen("bag")} />}
        {chats.length > 0 && <Tile icon="chatbubbles" color={colors.sky} label={words.messages} onPress={() => setOpen("chats")} />}
        {notes.people.length + notes.words.length > 0 && <Tile icon="book" color={GOLD} label={words.notes} onPress={() => setOpen("notes")} />}
        {hasAlbum(bundle.story) && <Tile icon="images" color={LILAC} label={words.album} onPress={() => setOpen("album")} />}
        {!preview && <Tile icon="bookmark" color={colors.cream} label={words.save} onPress={() => setOpen("save")} />}
        {!preview && <Tile icon="folder-open" color={colors.cream} label={words.load} onPress={() => setOpen("load")} />}
        <Tile icon="options" color={colors.haze} label={words.settings} onPress={() => setOpen("settings")} />
        <Tile icon="exit" color={colors.haze} label={words.toTitle} onPress={toTitle} />
      </View>
      <Text style={styles.note}>{preview ? words.preview : words.autosave}</Text>
    </Panel>
  );
}

const GOLD = "#ffd48a";
const LILAC = "#cdb9ff";

const styles = StyleSheet.create({
  apps: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 8, rowGap: 6 },
  chapter: { fontFamily: fonts.text, fontSize: 15, color: colors.haze, marginTop: -8 },
  note: { fontFamily: fonts.text, fontSize: 13, color: colors.haze, textAlign: "center", marginTop: 4 },
  chat: { flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 18, backgroundColor: colors.dusk },
  words: { flex: 1 },
  name: { fontFamily: fonts.strong, fontSize: 16, color: colors.cream },
  last: { fontFamily: fonts.text, fontSize: 14, color: colors.haze },
});
