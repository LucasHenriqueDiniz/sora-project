import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, WIDE } from "@/constants/theme";
import { playMusic } from "@/lib/audio";
import { placeFile, source, useSize } from "@/lib/bundle";
import { usePlayer } from "@/lib/player";
import Button from "./Button";
import CreditsPanel from "./CreditsPanel";
import Panel from "./Panel";
import SavesPanel from "./SavesPanel";
import SettingsPanel from "./SettingsPanel";

export default function TitleScreen() {
  const { bundle, auto, saves, preview, endings, begin, open: resume } = usePlayer();
  const { story } = bundle;
  const cover = placeFile(bundle, story.cover);
  const size = useSize(cover);
  const [open, setOpen] = useState<"settings" | "credits" | "restart" | "load" | null>(null);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= WIDE;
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
      <LinearGradient colors={["rgba(23,18,43,0)", "rgba(23,18,43,0.25)", "rgba(23,18,43,0.88)"]} style={StyleSheet.absoluteFill} />
      <View style={[styles.content, wide && styles.contentWide, { paddingTop: insets.top + (wide ? 64 : 88), paddingBottom: insets.bottom + 24 }]}>
        <Animated.View style={lift(-16)}>
          <Text style={[styles.title, wide && styles.titleWide]}>{story.title}</Text>
          {!!story.author && <Text style={styles.author}>{story.author}</Text>}
        </Animated.View>
        <Animated.View style={[styles.menu, lift(24)]}>
          {auto && <Button main label="Continue" icon="play" onPress={() => resume(auto)} />}
          <Button
            main={!auto}
            label={auto ? "New game" : "Play"}
            icon={auto ? "refresh" : "play"}
            onPress={() => (auto && !preview ? setOpen("restart") : begin())}
          />
          {!preview && saves.some(Boolean) && <Button label="Load" icon="bookmark-outline" onPress={() => setOpen("load")} />}
          <Button label="Settings" icon="options-outline" onPress={() => setOpen("settings")} />
          {!!story.credits?.length && <Button label="Credits" icon="heart-outline" onPress={() => setOpen("credits")} />}
          {endings.length > 0 && <Text style={styles.endings}>Endings found: {endings.join(", ")}</Text>}
        </Animated.View>
      </View>

      {open === "settings" && <SettingsPanel onClose={() => setOpen(null)} />}
      {open === "load" && <SavesPanel mode="load" onClose={() => setOpen(null)} />}
      {open === "credits" && <CreditsPanel onClose={() => setOpen(null)} />}
      {open === "restart" && (
        <Panel title="New game?" onClose={() => setOpen(null)}>
          <Text style={styles.warning}>“Continue” will follow the new game from now on. The saves you made yourself stay.</Text>
          <Button main label="Start from the first line" onPress={begin} />
          <Button label="Not now" onPress={() => setOpen(null)} />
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
  content: { flex: 1, justifyContent: "space-between", paddingHorizontal: 28 },
  contentWide: { paddingHorizontal: "8%" },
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
  menu: { gap: 10, width: "100%", maxWidth: 320 },
  endings: { fontFamily: fonts.text, fontSize: 14, lineHeight: 20, color: colors.haze, marginTop: 4 },
  warning: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: colors.cream, marginBottom: 6 },
});
