import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, BackHandler, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, WIDE } from "@/constants/theme";
import library from "@/data/library.json";
import { nudgeMusic, playMusic, playSound, playVoice } from "@/lib/audio";
import { usePlayer } from "@/lib/player";
import { useSettingsStore } from "@/lib/stores/settingsStore";
import { currentBackground, currentLine, onStage, openChoices, type Progress } from "@/lib/story";
import Backdrop from "./Backdrop";
import ChapterCard from "./ChapterCard";
import Notices from "./Notices";
import PhoneMenu from "./PhoneMenu";
import Sprite, { isSmall, smallHeight } from "./Sprite";
import Typewriter from "./Typewriter";

const names = library.characters as Record<string, { name: string }>;

/** Plays the scene the story is at. */
export default function Stage({ progress }: { progress: Progress }) {
  const { story, next, choose } = usePlayer();
  const { dialogSpeed, autoSkip } = useSettingsStore();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= WIDE;
  const [menu, setMenu] = useState(false);

  const scene = story.scenes[progress.scene];
  const line = currentLine(story, progress);
  const lineKey = `${progress.scene}:${progress.line}`;
  const [typed, setTyped] = useState<string | null>(null);
  const done = !line || typed === lineKey;
  const choices = openChoices(story, progress);
  const choosing = done && choices.length > 0;
  const cast = onStage(story, progress);
  const [boxHeight, setBoxHeight] = useState(170);
  // Choices cover people's skirts, but would cover the whole cat. There they go above it.
  const onlySmall = cast.length > 0 && cast.every((character) => isSmall(character.id));

  useEffect(() => {
    playMusic(progress.music);
  }, [progress.music]);

  // The scene's own sound plays when it starts, not when a save opens in the middle of it.
  const heard = useRef<string | null>(progress.line > 0 ? progress.scene : null);
  useEffect(() => {
    if (heard.current !== progress.scene) {
      heard.current = progress.scene;
      if (scene.sound) playSound(scene.sound);
    }
    if (line?.sound) playSound(line.sound);
    playVoice(line?.voice);
    // One sound per line, however many times the screen draws it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineKey]);

  useEffect(() => () => void playVoice(undefined), []);

  const forward = useCallback(() => {
    nudgeMusic();
    if (!done) setTyped(lineKey);
    else if (!choosing) next();
  }, [done, choosing, lineKey, next]);

  useEffect(() => {
    if (!autoSkip || !done || choosing || menu) return;
    const timer = setTimeout(next, 1100 + (line?.text.length ?? 0) * 28);
    return () => clearTimeout(timer);
  }, [autoSkip, done, choosing, menu, next, lineKey, line]);

  useEffect(() => {
    if (Platform.OS !== "web" || menu) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(true);
      else if (choosing && choices[Number(event.key) - 1]) choose(choices[Number(event.key) - 1]);
      else if ((event.key === " " || event.key === "Enter" || event.key === "ArrowRight") && !event.repeat) {
        // A focused choice answers Enter by itself.
        if (choosing) return;
        event.preventDefault();
        forward();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu, choosing, choices, choose, forward]);

  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      setMenu(true);
      return true;
    });
    return () => back.remove();
  }, []);

  const speaker = line?.speaker ? names[line.speaker]?.name ?? line.speaker : null;
  const speakerOnStage = cast.some((character) => character.id === line?.speaker);

  return (
    <View style={styles.stage}>
      <Backdrop name={currentBackground(story, progress)} />
      {cast.map((character, index) => (
        <Sprite
          key={`${progress.scene}:${character.id}`}
          character={character}
          x={place(index, cast.length, wide)}
          stage={{ width, height }}
          crowded={cast.length > 1}
          dimmed={Boolean(line?.speaker) && speakerOnStage && character.id !== line?.speaker}
          floor={boxHeight}
        />
      ))}

      <LinearGradient pointerEvents="none" colors={["rgba(23,18,43,0)", "rgba(23,18,43,0.7)"]} style={styles.shade} />
      <Pressable style={styles.touch} onPress={forward} accessibilityLabel="Next line" />

      {choosing && (
        <View style={[styles.choices, { bottom: boxHeight + 16 + (onlySmall ? smallHeight(height) : 0) }]} pointerEvents="box-none">
          {choices.map((choice) => (
            <ChoiceButton
              key={choice.text}
              label={choice.text}
              onPress={() => {
                playSound("click");
                choose(choice);
              }}
            />
          ))}
        </View>
      )}

      {line && (
        <View
          pointerEvents="none"
          style={[styles.dock, { paddingBottom: insets.bottom + (wide ? 28 : 16) }]}
          onLayout={(event) => setBoxHeight(event.nativeEvent.layout.height)}
        >
          <View style={styles.dialogue}>
            {speaker && (
              <View style={styles.nameTag}>
                <Text style={styles.name}>{speaker}</Text>
              </View>
            )}
            <View style={styles.box}>
              <Typewriter
                key={lineKey}
                text={line.text}
                speed={dialogSpeed}
                done={done}
                onDone={() => setTyped(lineKey)}
                shake={line.shake}
              />
            </View>
            {done && !choosing && <NextMark />}
          </View>
        </View>
      )}

      <ChapterCard title={progress.chapter} />
      <Notices top={insets.top + 16} />
      <Pressable
        onPress={() => setMenu(true)}
        accessibilityRole="button"
        accessibilityLabel="Phone"
        style={[styles.phone, { top: insets.top + 14, right: wide ? 24 : 14 }]}
      >
        <Ionicons name="phone-portrait-outline" size={24} color={colors.cream} />
      </Pressable>
      {menu && <PhoneMenu onClose={() => setMenu(false)} />}
    </View>
  );
}

/** One in the middle, two apart, three spread out. Closer together on a wide screen. */
function place(index: number, count: number, wide: boolean): number {
  if (count === 1) return 0.5;
  const span = wide ? 0.16 * count : 0.46 + 0.04 * count;
  return 0.5 - span / 2 + (span * index) / (count - 1);
}

function ChoiceButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={(state) => [styles.choice, (state.pressed || (state as { hovered?: boolean }).hovered) && styles.choiceActive]}
    >
      <Text style={styles.choiceText}>{label}</Text>
    </Pressable>
  );
}

function NextMark() {
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const to = (toValue: number) => Animated.timing(bob, { toValue, duration: 480, useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([to(5), to(0)]));
    loop.start();
    return () => loop.stop();
  }, [bob]);
  return (
    <Animated.View style={[styles.mark, { transform: [{ translateY: bob }] }]}>
      <Ionicons name="caret-down" size={18} color={colors.coral} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, backgroundColor: colors.ink, overflow: "hidden" },
  shade: { position: "absolute", left: 0, right: 0, bottom: 0, height: "38%", zIndex: 1 },
  touch: { ...StyleSheet.absoluteFillObject, zIndex: 2 },
  dock: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 14, alignItems: "center", zIndex: 3 },
  dialogue: { width: "100%", maxWidth: 860 },
  nameTag: {
    alignSelf: "flex-start",
    backgroundColor: colors.coral,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 5,
    marginLeft: 16,
    marginBottom: -14,
    zIndex: 1,
  },
  name: { fontFamily: fonts.title, fontSize: 18, lineHeight: 25, color: colors.ink },
  box: {
    minHeight: 122,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 24,
  },
  mark: { position: "absolute", right: 18, bottom: 10 },
  choices: { position: "absolute", left: 0, right: 0, alignItems: "center", gap: 10, paddingHorizontal: 22, zIndex: 3 },
  choice: {
    width: "100%",
    maxWidth: 480,
    minHeight: 54,
    justifyContent: "center",
    borderRadius: 27,
    backgroundColor: colors.cream,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  choiceActive: { backgroundColor: colors.coral },
  choiceText: { fontFamily: fonts.strong, fontSize: 17, color: colors.ink, textAlign: "center" },
  phone: {
    position: "absolute",
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    zIndex: 6,
  },
});
