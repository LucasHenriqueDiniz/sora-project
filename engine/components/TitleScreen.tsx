import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, WIDE } from "@/constants/theme";
import { backgrounds } from "@/data/backgrounds";
import { playMusic } from "@/lib/audio";
import { usePlayer } from "@/lib/player";
import Button from "./Button";
import CreditsPanel from "./CreditsPanel";
import Panel from "./Panel";
import SettingsPanel from "./SettingsPanel";

export default function TitleScreen() {
  const { story, saved, preview, begin, resume } = usePlayer();
  const [open, setOpen] = useState<"settings" | "credits" | "restart" | null>(null);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= WIDE;
  const rise = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    playMusic(null);
    Animated.timing(rise, { toValue: 1, duration: 900, useNativeDriver: true }).start();
  }, [rise]);

  const lift = (distance: number) => ({
    opacity: rise,
    transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
  });

  return (
    <View style={styles.screen}>
      <Image source={backgrounds.title} style={sky(width, height)} resizeMode="cover" />
      <LinearGradient colors={["rgba(23,18,43,0)", "rgba(23,18,43,0.25)", "rgba(23,18,43,0.88)"]} style={StyleSheet.absoluteFill} />
      <View style={[styles.content, wide && styles.contentWide, { paddingTop: insets.top + (wide ? 64 : 88), paddingBottom: insets.bottom + 24 }]}>
        <Animated.View style={lift(-16)}>
          <Text style={[styles.title, wide && styles.titleWide]}>{story.title}</Text>
          {!!story.author && <Text style={styles.author}>{story.author}</Text>}
        </Animated.View>
        <Animated.View style={[styles.menu, lift(24)]}>
          {saved && <Button main label="Continue" icon="play" onPress={resume} />}
          <Button
            main={!saved}
            label={saved ? "Start over" : "Play"}
            icon={saved ? "refresh" : "play"}
            onPress={() => (saved && !preview ? setOpen("restart") : begin())}
          />
          <Button label="Settings" icon="options-outline" onPress={() => setOpen("settings")} />
          <Button label="Credits" icon="heart-outline" onPress={() => setOpen("credits")} />
        </Animated.View>
      </View>

      {open === "settings" && <SettingsPanel onClose={() => setOpen(null)} />}
      {open === "credits" && <CreditsPanel onClose={() => setOpen(null)} />}
      {open === "restart" && (
        <Panel title="Start over?" onClose={() => setOpen(null)}>
          <Text style={styles.warning}>The story goes back to the first line, and your save is replaced.</Text>
          <Button main label="Start over" onPress={() => begin()} />
          <Button label="Keep my save" onPress={() => setOpen(null)} />
        </Panel>
      )}
    </View>
  );
}

/** Covers the screen. On a narrow one it slides to keep the sunset in view, which sits right of the dark roof. */
function sky(width: number, height: number) {
  const full = Math.max(width, height * 2.007);
  const left = Math.max(width - full, Math.min(0, width / 2 - full * 0.56));
  return { position: "absolute" as const, top: 0, left, width: full, height: Math.max(height, width / 2.007) };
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
  warning: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: colors.cream, marginBottom: 6 },
});
