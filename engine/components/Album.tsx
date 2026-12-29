import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { toFind } from "@core/album.ts";
import { exits } from "@core/check.ts";
import { humanize } from "@core/script.ts";
import type { Story } from "@core/types.ts";
import { colors, fonts, WIDE } from "@/constants/theme";
import { click, playMusic } from "@/lib/audio";
import { placeFile, source } from "@/lib/bundle";
import { usePlayer } from "@/lib/player";
import { useScreen } from "@/lib/screen";
import { useWords } from "@/lib/words";
import { PlacePicture } from "./Backdrop";
import Panel from "./Panel";
import Routes from "./Routes";

type Page = "places" | "songs" | "endings" | "routes";

/** The story goes more than one way, so there is a way to look back at. */
const branches = (story: Story) => Object.values(story.scenes).some((scene) => new Set(exits(scene)).size > 1);

export function hasAlbum(story: Story): boolean {
  const { places, music, endings } = toFind(story);
  return places.length + music.length + endings.length > 0 || branches(story);
}

/** What the player has found so far, and how much is still out there. */
export default function Album({ onClose, onVisit }: { onClose: () => void; onVisit?: () => void }) {
  const { bundle, found, endings } = usePlayer();
  const { story, library, files } = bundle;
  const words = useWords();
  const all = useMemo(() => toFind(story), [story]);
  const songs = all.music.filter((name) => files[library.music[name]] !== undefined);
  const pages: { page: Page; name: string; has: number; of: number }[] = [
    { page: "places" as const, name: words.places, has: all.places.filter((name) => found[`places/${name}`]).length, of: all.places.length },
    { page: "songs" as const, name: words.songs, has: songs.filter((name) => found[`music/${name}`]).length, of: songs.length },
    { page: "endings" as const, name: words.endings, has: all.endings.filter((title) => endings.includes(title)).length, of: all.endings.length },
    { page: "routes" as const, name: words.routes, has: 0, of: branches(story) ? 1 : 0 },
  ].filter((page) => page.of);
  const [open, setOpen] = useState<Page>("places");
  const page = pages.some((one) => one.page === open) ? open : pages[0]?.page;

  return (
    <Panel wide title={words.album} onClose={onClose}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {pages.map((one) => {
          const selected = one.page === page;
          return (
            <Pressable key={one.page} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => (click(), setOpen(one.page))} style={[styles.tab, selected && styles.selected]}>
              <Text style={[styles.tabText, selected && styles.selectedText]}>{one.name}</Text>
              {one.page !== "routes" && (
                <Text style={[styles.count, selected && styles.selectedText]}>
                  {one.has}/{one.of}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
      {page === "places" && <Places names={all.places} />}
      {page === "songs" && <Songs names={songs} />}
      {page === "endings" && (
        <View style={styles.list}>
          {all.endings.map((title) => (
            <Row key={title} icon="flag" name={title} known={endings.includes(title)} />
          ))}
        </View>
      )}
      {page === "routes" && <Routes onVisit={onVisit} />}
    </Panel>
  );
}

function Places({ names }: { names: string[] }) {
  const { bundle, found } = usePlayer();
  const words = useWords();
  const [open, setOpen] = useState<string | null>(null);
  const file = placeFile(bundle, open);
  const width = useScreen().width >= WIDE ? 186 : "48%";
  return (
    <View style={styles.pictures}>
      {names.map((name) => {
        const known = found[`places/${name}`];
        return (
          <Pressable key={name} accessibilityRole="button" accessibilityLabel={known ? humanize(name) : words.notFound} disabled={!known} onPress={() => setOpen(name)} style={(state) => [{ width }, (state as { hovered?: boolean }).hovered && known && styles.near]}>
            {/* Inside, and not on the button itself: a phone makes the shape wrong when it also has to fit a row. */}
            <View style={styles.picture}>{known ? <PlacePicture name={name} as="small" /> : <Ionicons name="lock-closed" size={22} color={colors.haze} />}</View>
          </Pressable>
        );
      })}
      {open && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setOpen(null)}>
          <Pressable style={styles.whole} accessibilityRole="button" accessibilityLabel={words.close} onPress={() => setOpen(null)}>
            {file === undefined ? <PlacePicture name={open} /> : <Image source={source(file)} style={styles.fit} resizeMode="contain" />}
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

function Songs({ names }: { names: string[] }) {
  const { bundle, found } = usePlayer();
  const [playing, setPlaying] = useState<string | null>(null);
  const heard = useRef(false);
  const file = (name: string | null | undefined) => (name ? bundle.files[bundle.library.music[name]] : undefined);
  const play = (name: string) => {
    heard.current = true;
    setPlaying(playing === name ? null : name);
    void playMusic(playing === name ? undefined : file(name), true, true);
  };
  // Whatever was on comes back when the album closes. The end of the story is silent.
  useEffect(
    () => () => {
      const { screen, progress, bundle } = usePlayer.getState();
      const before = screen === "title" ? bundle.story.theme : progress?.ended ? null : progress?.music;
      if (heard.current) void playMusic(file(before), Boolean(screen === "game" && progress?.loop), true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  return (
    <View style={styles.list}>
      {names.map((name) => (
        <Row key={name} icon={playing === name ? "pause" : "play"} name={humanize(name)} known={Boolean(found[`music/${name}`])} onPress={() => play(name)} />
      ))}
    </View>
  );
}

/** One that is not there yet says so, and nothing else. */
function Row({ icon, name, known, onPress }: { icon: keyof typeof Ionicons.glyphMap; name: string; known: boolean; onPress?: () => void }) {
  const words = useWords();
  return (
    <Pressable
      accessibilityRole={onPress && known ? "button" : undefined}
      accessibilityLabel={known ? name : words.notFound}
      disabled={!known || !onPress}
      onPress={onPress}
      style={(state) => [styles.row, (state as { hovered?: boolean }).hovered && known && onPress ? styles.near : null]}
    >
      <Ionicons name={known ? icon : "lock-closed"} size={18} color={known ? colors.coral : colors.haze} />
      <Text style={[styles.name, !known && styles.unknown]}>{known ? name : words.notFound}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tab: { flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingHorizontal: 13, borderRadius: 19, backgroundColor: colors.dusk },
  selected: { backgroundColor: colors.coral },
  tabText: { fontFamily: fonts.strong, fontSize: 15, color: colors.cream },
  count: { fontFamily: fonts.text, fontSize: 13, color: colors.haze },
  selectedText: { color: colors.ink },
  pictures: { flexDirection: "row", flexWrap: "wrap", columnGap: "2%", rowGap: 12 },
  picture: { aspectRatio: 16 / 9, borderRadius: 12, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: colors.dusk },
  near: { opacity: 0.82 },
  whole: { flex: 1, backgroundColor: colors.ink },
  fit: { width: "100%", height: "100%" },
  list: { gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 46, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 14, backgroundColor: colors.dusk },
  name: { fontFamily: fonts.strong, fontSize: 16, color: colors.cream, flex: 1 },
  unknown: { fontFamily: fonts.text, color: colors.haze },
});
