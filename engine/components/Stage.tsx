import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, BackHandler, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { currentLine, fill, openChoices, placeActors } from "@core/run.ts";
import type { Progress } from "@core/types.ts";
import { colors, fonts, WIDE } from "@/constants/theme";
import { click, nudgeMusic, playMusic, playSound, playVoice } from "@/lib/audio";
import { usePlayer } from "@/lib/player";
import { useSettings } from "@/lib/settings";
import Backdrop from "./Backdrop";
import ChapterCard from "./ChapterCard";
import LogPanel from "./LogPanel";
import Notices from "./Notices";
import PhoneMenu from "./PhoneMenu";
import QuickBar, { type Sheet } from "./QuickBar";
import SavesPanel from "./SavesPanel";
import Sprite, { smallHeight } from "./Sprite";
import Typewriter from "./Typewriter";

/** Plays the scene the story is at. */
export default function Stage({ progress }: { progress: Progress }) {
  const { bundle, cues, playing, fresh, again, next, back, choose, play } = usePlayer();
  const { textSpeed, textSize, skipUnread, motion } = useSettings();
  const { story, library, files } = bundle;
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= WIDE;
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [hidden, setHidden] = useState(false);

  const line = currentLine(story, progress);
  const text = line ? fill(line.text, progress.values) : "";
  const [typed, setTyped] = useState<Progress | null>(null);
  const done = !line || typed === progress || again || playing === "skip";
  const choices = openChoices(story, progress);
  const choosing = done && choices.length > 0;
  const { people, place, with: transition } = progress.stage;
  const [boxHeight, setBoxHeight] = useState(200);
  // Choices cover people's skirts, but would cover the whole cat. There they go above it.
  const [small, setSmall] = useState<Record<string, boolean>>({});
  const onSmall = useCallback((who: string, is: boolean) => setSmall((all) => (all[who] === is ? all : { ...all, [who]: is })), []);
  const onlySmall = people.length > 0 && people.every((actor) => small[actor.who]);

  useEffect(() => {
    playMusic(progress.music ? files[library.music[progress.music]] : undefined);
  }, [progress.music, files, library]);

  const quake = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    playVoice(playing !== "skip" && line?.voice ? files[library.voices[line.voice]] : undefined);
    for (const cue of cues) {
      if (cue.do === "sound" && playing !== "skip") playSound(files[library.sounds[cue.name]]);
      if (!motion) continue;
      const to = (value: Animated.Value, toValue: number, duration: number) => Animated.timing(value, { toValue, duration, useNativeDriver: true });
      if (cue.do === "shake") Animated.loop(Animated.sequence([7, -7, 4, -4, 0].map((far) => to(quake, far, 45))), { iterations: 2 }).start();
      if (cue.do === "flash") Animated.sequence([to(flash, 0.85, 60), to(flash, 0, 420)]).start();
    }
    // Once per step of the story, however many times the screen draws it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cues]);
  useEffect(() => () => void playVoice(undefined), []);

  const forward = useCallback(() => {
    nudgeMusic();
    if (hidden) setHidden(false);
    else if (playing === "skip") play("by-hand");
    else if (!done) setTyped(progress);
    else if (!choosing) next();
  }, [hidden, playing, done, choosing, progress, next, play]);

  // Turning the pages by itself.
  useEffect(() => {
    if (playing === "by-hand" || sheet || hidden) return;
    if (playing === "skip" && (choosing || (fresh && !skipUnread))) {
      setTyped(null);
      return play("by-hand");
    }
    if (!done || choosing) return;
    const timer = setTimeout(next, playing === "skip" ? 70 : 1100 + text.length * 28);
    return () => clearTimeout(timer);
  }, [playing, sheet, hidden, choosing, fresh, skipUnread, done, next, play, text, progress]);

  useEffect(() => {
    if (Platform.OS !== "web" || sheet) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "escape") setSheet("phone");
      else if (choosing && choices[Number(key) - 1]) choose(choices[Number(key) - 1]);
      else if (key === "arrowleft" || key === "pageup") back();
      else if (key === "h") setHidden((now) => !now);
      else if (key === "l") setSheet("log");
      else if (key === "a") play(playing === "auto" ? "by-hand" : "auto");
      else if (key === "s") play(playing === "skip" ? "by-hand" : "skip");
      else if ((key === " " || key === "enter" || key === "arrowright") && !event.repeat) {
        // A focused choice answers Enter by itself.
        if (choosing && !hidden) return;
        event.preventDefault();
        forward();
      }
    };
    // The wheel turns the pages back, as in most visual novels.
    let last = 0;
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY >= 0 || Date.now() - last < 160) return;
      last = Date.now();
      back();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
    };
  }, [sheet, hidden, playing, choosing, choices, choose, back, play, forward]);

  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      setSheet("phone");
      return true;
    });
    return () => listener.remove();
  }, []);

  const speaker = line?.who ? story.people[line.who]?.name ?? line.who : null;
  const speakerOnStage = people.some((actor) => actor.who === line?.who);

  return (
    <View style={styles.stage}>
      <Animated.View style={[styles.picture, { transform: [{ translateX: quake }] }]}>
        <Backdrop name={place} transition={transition} />
        {placeActors(people, wide ? 0.32 : 0.5).map(({ actor, x }) => (
          <Sprite
            key={actor.who}
            actor={actor}
            x={x}
            stage={{ width, height }}
            crowded={people.length > 1}
            dimmed={speakerOnStage && actor.who !== line?.who}
            floor={boxHeight}
            onSmall={onSmall}
          />
        ))}
      </Animated.View>

      {!hidden && <LinearGradient pointerEvents="none" colors={["rgba(23,18,43,0)", "rgba(23,18,43,0.8)"]} style={styles.shade} />}
      <Pressable style={styles.touch} onPress={forward} accessibilityLabel={hidden ? "Show the text" : "Next line"} />

      {choosing && !hidden && (
        <View style={[styles.choices, { bottom: boxHeight + 16 + (onlySmall ? smallHeight(height) : 0) }]} pointerEvents="box-none">
          {choices.map((choice, index) => (
            <ChoiceButton
              key={index}
              label={fill(choice.text, progress.values)}
              onPress={() => {
                click();
                choose(choice);
              }}
            />
          ))}
        </View>
      )}

      {!hidden && (
        <View
          pointerEvents="box-none"
          style={[styles.dock, { paddingBottom: insets.bottom + (wide ? 14 : 6) }]}
          onLayout={(event) => setBoxHeight(event.nativeEvent.layout.height)}
        >
          {line && (
            <View style={styles.dialogue} pointerEvents="none">
              {speaker && (
                <View style={[styles.nameTag, story.people[line.who!]?.color ? { backgroundColor: story.people[line.who!].color } : null]}>
                  <Text style={styles.name}>{speaker}</Text>
                </View>
              )}
              <View style={styles.box}>
                <Typewriter key={`${progress.scene}:${progress.step}`} text={text} speed={textSpeed} size={textSize} done={done} onDone={() => setTyped(progress)} />
              </View>
              {done && !choosing && <NextMark />}
            </View>
          )}
          <QuickBar open={setSheet} hide={() => setHidden(true)} />
        </View>
      )}

      <Animated.View pointerEvents="none" style={[styles.flash, { opacity: flash }]} />
      <ChapterCard title={progress.chapter} />
      <Notices top={insets.top + 16} />
      {!hidden && (
        <Pressable
          onPress={() => setSheet("phone")}
          accessibilityRole="button"
          accessibilityLabel="Phone"
          style={[styles.phone, { top: insets.top + 14, right: wide ? 24 : 14 }]}
        >
          <Ionicons name="phone-portrait-outline" size={24} color={colors.cream} />
        </Pressable>
      )}
      {sheet === "phone" && <PhoneMenu onClose={() => setSheet(null)} />}
      {sheet === "log" && <LogPanel onClose={() => setSheet(null)} />}
      {sheet === "save" && <SavesPanel mode="save" onClose={() => setSheet(null)} />}
    </View>
  );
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
  picture: { ...StyleSheet.absoluteFillObject },
  flash: { ...StyleSheet.absoluteFillObject, backgroundColor: "#fff", zIndex: 4 },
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
