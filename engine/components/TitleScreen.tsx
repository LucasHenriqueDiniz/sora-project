import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, SHORT, WIDE } from "@/constants/theme";
import { playMusic } from "@/lib/audio";
import { placeFile, source, useSize } from "@/lib/bundle";
import { usePlayer } from "@/lib/player";
import { useScreen } from "@/lib/screen";
import { useWords } from "@/lib/words";
import Album from "./Album";
import Button from "./Button";
import CreditsPanel from "./CreditsPanel";
import MuteButton from "./MuteButton";
import Panel from "./Panel";
import SavesPanel from "./SavesPanel";
import SettingsPanel from "./SettingsPanel";
import { StandInPlace } from "./StandIn";
import Tile from "./Tile";

export default function TitleScreen() {
  const { bundle, auto, saves, preview, found, begin, open: resume } = usePlayer();
  const { story } = bundle;
  const cover = placeFile(bundle, story.cover);
  const size = useSize(cover);
  const [open, setOpen] = useState<"settings" | "credits" | "restart" | "load" | "album" | null>(null);
  const { width, height } = useScreen();
  const insets = useSafeAreaInsets();
  const words = useWords();
  const wide = width >= WIDE;
  const beside = height < SHORT && width > height;
  const rise = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    playMusic(story.theme ? bundle.files[bundle.library.music[story.theme]] : undefined);
    Animated.timing(rise, { toValue: 1, duration: 900, useNativeDriver: true }).start();
  }, [rise, bundle, story.theme]);

  const lift = (distance: number) => ({
    opacity: rise,
    transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
  });

  return (
    <View style={styles.screen}>
      {cover !== undefined && size && <Image source={source(cover)} style={frame(width, height, size, story.coverFocus)} resizeMode="cover" />}
      {cover === undefined && <StandInPlace name={story.cover ?? story.title} as="bare" />}
      <LinearGradient colors={["rgba(23,18,43,0)", "rgba(23,18,43,0.25)", "rgba(23,18,43,0.88)"]} style={StyleSheet.absoluteFill} />
      <ScrollView contentContainerStyle={[styles.content, wide && styles.contentWide, beside && styles.beside, { paddingTop: insets.top + (beside ? 24 : wide ? 64 : 88), paddingBottom: insets.bottom + 24 }]}>
        <Animated.View style={[lift(-16), beside && styles.half]}>
          <Text style={[styles.title, wide && !beside && styles.titleWide]}>{story.title}</Text>
          {!!story.author && <Text style={styles.author}>{story.author}</Text>}
        </Animated.View>
        <Animated.View style={[styles.menu, lift(24)]}>
          {auto && <Button main label={words.continue} icon="play" onPress={() => resume(auto)} />}
          <Button
            main={!auto}
            label={auto ? words.newGame : words.play}
            icon={auto ? "refresh" : "play"}
            onPress={() => (auto && !preview ? setOpen("restart") : begin())}
          />
          <View style={styles.tiles}>
            {!preview && saves.some(Boolean) && <Tile label={words.load} icon="folder-open-outline" onPress={() => setOpen("load")} />}
            {Object.keys(found).length > 0 && <Tile label={words.album} icon="images-outline" onPress={() => setOpen("album")} />}
            <Tile label={words.settings} icon="options-outline" onPress={() => setOpen("settings")} />
            {!!story.credits?.length && <Tile label={words.credits} icon="heart-outline" onPress={() => setOpen("credits")} />}
          </View>
        </Animated.View>
      </ScrollView>
      <MuteButton style={{ position: "absolute", top: insets.top + 14, left: insets.left + (wide ? 24 : 14) }} />

      {open === "settings" && <SettingsPanel onClose={() => setOpen(null)} />}
      {open === "load" && <SavesPanel mode="load" onClose={() => setOpen(null)} />}
      {open === "album" && <Album onClose={() => setOpen(null)} />}
      {open === "credits" && <CreditsPanel onClose={() => setOpen(null)} />}
      {open === "restart" && (
        <Panel title={words.newGameAsk} onClose={() => setOpen(null)}>
          <Text style={styles.warning}>{words.newGameWarning}</Text>
          <Button main label={words.startOver} onPress={begin} />
          <Button label={words.notNow} onPress={() => setOpen(null)} />
        </Panel>
      )}
    </View>
  );
}

/** Covers the screen with a picture. A narrow one slides to keep the part that matters in view. */
function frame(width: number, height: number, size: { width: number; height: number }, focus = 0.5) {
  const ratio = size.width / size.height;
  const full = Math.max(width, height * ratio);
  const left = Math.max(width - full, Math.min(0, width / 2 - full * focus));
  return { position: "absolute" as const, top: 0, left, width: full, height: Math.max(height, width / ratio) };
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: "hidden", backgroundColor: colors.ink },
  content: { flexGrow: 1, justifyContent: "space-between", gap: 24, paddingHorizontal: 28 },
  contentWide: { paddingHorizontal: "8%" },
  beside: { flexDirection: "row", alignItems: "center" },
  half: { flex: 1 },
  title: {
    fontFamily: fonts.title,
    fontSize: 50,
    lineHeight: 60,
    color: colors.cream,
    textShadowColor: "rgba(35, 22, 74, 0.55)",
    textShadowRadius: 18,
    textShadowOffset: { width: 0, height: 3 },
  },
  titleWide: { fontSize: 84, lineHeight: 98, maxWidth: 760 },
  author: { fontFamily: fonts.strong, fontSize: 16, color: colors.cream, marginTop: 8, opacity: 0.9 },
  menu: { gap: 10, width: "100%", maxWidth: 340 },
  // The space around each one keeps the first in line with the buttons over it.
  tiles: { flexDirection: "row", marginLeft: -15 },
  warning: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: colors.cream, marginBottom: 6 },
});
