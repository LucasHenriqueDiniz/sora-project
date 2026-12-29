import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, BackHandler, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { placeOf } from "@core/album.ts";
import { markOf } from "@core/moods.ts";
import { currentLine, deadline, fill, openChoices, placeActors, plain, waitingFor } from "@core/run.ts";
import type { Choice, Progress } from "@core/types.ts";
import { colors, fonts, SHORT, WIDE } from "@/constants/theme";
import { click, playMusic, playSound, playVoice } from "@/lib/audio";
import { faceFile } from "@/lib/bundle";
import { isTyping } from "@/lib/keys";
import { usePlayer } from "@/lib/player";
import { useScreen } from "@/lib/screen";
import { useSettings } from "@/lib/settings";
import { useWords } from "@/lib/words";
import Backdrop, { PlacePicture } from "./Backdrop";
import ChapterCard from "./ChapterCard";
import Chat from "./Chat";
import Countdown from "./Countdown";
import Film, { isFilm } from "./Film";
import Game from "./Game";
import Head from "./Head";
import LogPanel from "./LogPanel";
import MuteButton from "./MuteButton";
import { Meaning } from "./Notes";
import Notices from "./Notices";
import PhoneMenu from "./PhoneMenu";
import Points from "./Points";
import Question from "./Question";
import QuickBar, { type Sheet } from "./QuickBar";
import RoundButton from "./RoundButton";
import SavesPanel from "./SavesPanel";
import Sprite, { smallHeight } from "./Sprite";
import { Lighting } from "./Tint";
import Typewriter from "./Typewriter";
import { InSight } from "./Values";
import Weather from "./Weather";

const CLOSE = 1.35;
/** How tall a choice is, with the space after it, and the part of the screen, from the top, that choices leave for faces. */
const CHOICE = 64;
const CLOCK = 46;
const FACES = 0.42;
/** On a phone on its side the choices go to the right, from here on, so they cover nobody in the middle. */
const SIDE = 0.55;

/** Plays the scene the story is at. */
export default function Stage({ progress }: { progress: Progress }) {
  const { bundle, cues, turn, playing, fresh, again, next, back, choose, runOut, play } = usePlayer();
  const { textSpeed, textSize, skipUnread, motion, hurry } = useSettings();
  const words = useWords();
  const { story, library, files } = bundle;
  const { width, height } = useScreen();
  const insets = useSafeAreaInsets();
  const wide = width >= WIDE;
  const short = height < SHORT;
  const [sheet, setSheet] = useState<Sheet | null>(null);
  /** The word whose meaning is open. */
  const [word, setWord] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const busy = Boolean(sheet || word);

  const { people, player, light, weather, how, zoom, chat } = progress.stage;
  const line = currentLine(story, progress);
  const stop = waitingFor(story, progress);
  const text = line ? fill(line.text, progress.values) : "";
  const letters = plain(text).length;
  const [typed, setTyped] = useState<Progress | null>(null);
  const done = !line || typed === progress || again || playing === "skip";
  const choices = useMemo(() => openChoices(story, progress), [story, progress]);
  const choosing = done && choices.length > 0;
  const points = choices.some((choice) => choice.spot);
  const [boxHeight, setBoxHeight] = useState(200);
  // Choices cover people's skirts, but would cover the whole cat. There they go above it.
  const [small, setSmall] = useState<Record<string, boolean>>({});
  const onSmall = useCallback((who: string, is: boolean) => setSmall((all) => (all[who] === is ? all : { ...all, [who]: is })), []);
  const onlySmall = people.length > 0 && people.every((actor) => small[actor.who]);
  const actors = placeActors(people, wide ? 0.32 : 0.5);
  const phone = useMemo(() => Object.values(story.scenes).some((scene) => scene.steps.some((step) => step.do === "chat")), [story]);

  // A video comes with its own sound.
  const film = stop?.do === "play" && isFilm(bundle, stop.game) ? stop.game : null;
  const song = progress.music && !film ? files[library.music[progress.music]] : undefined;
  useEffect(() => void playMusic(song, progress.loop), [song, progress.loop]);

  const quake = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    playVoice(playing !== "skip" && line?.voice ? files[library.voices[line.voice]] : undefined);
    for (const cue of cues) {
      if (cue.do === "music") playMusic(song, progress.loop, true);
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

  // A message takes a moment to arrive, as if someone were writing it. Your own is already there.
  const arriving = Boolean(chat && line?.who && !story.people[line.who]?.you);
  useEffect(() => {
    if (!chat || done) return;
    const timer = setTimeout(() => setTyped(progress), arriving ? Math.min(1500, 420 + letters * textSpeed * 0.5) : 0);
    return () => clearTimeout(timer);
  }, [chat, done, arriving, letters, textSpeed, progress]);

  const forward = useCallback(() => {
    if (hidden) setHidden(false);
    else if (playing === "skip") play("by-hand");
    else if (!done) setTyped(progress);
    else if (!choosing) next();
  }, [hidden, playing, done, choosing, progress, next, play]);

  const pick = useCallback(
    (choice: Choice) => {
      click();
      choose(choice);
    },
    [choose]
  );

  // Turning the pages by itself.
  useEffect(() => {
    if (playing === "by-hand" || busy || hidden) return;
    if (stop || (playing === "skip" && (choosing || (fresh && !skipUnread)))) {
      setTyped(null);
      return play("by-hand");
    }
    if (!done || choosing) return;
    const timer = setTimeout(next, playing === "skip" ? 70 : 1100 + letters * 28);
    return () => clearTimeout(timer);
  }, [playing, busy, hidden, stop, choosing, fresh, skipUnread, done, next, play, letters, progress]);

  useEffect(() => {
    if (Platform.OS !== "web" || busy || stop) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event)) return;
      const key = event.key.toLowerCase();
      if (choosing && choices[Number(key) - 1]) pick(choices[Number(key) - 1]);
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
    // Sheets close when the key goes up, so they open that way too. Otherwise a slow finger does both.
    const onKeyUp = (event: KeyboardEvent) => event.key === "Escape" && setSheet("phone");
    // The wheel turns the pages back, as in most visual novels. In a chat it scrolls the messages.
    let last = 0;
    const onWheel = (event: WheelEvent) => {
      if (chat || event.deltaY >= 0 || Date.now() - last < 160) return;
      last = Date.now();
      back();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("wheel", onWheel, { passive: true });
    // Nobody is there to read the pages that turn by themselves.
    const onAway = () => document.hidden && play("by-hand");
    document.addEventListener("visibilitychange", onAway);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("wheel", onWheel);
      document.removeEventListener("visibilitychange", onAway);
    };
  }, [busy, hidden, stop, chat, playing, choosing, choices, pick, back, play, forward]);

  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      setSheet("phone");
      return true;
    });
    return () => listener.remove();
  }, []);

  const cast = useCast(actors);
  const through = cues.some((cue) => cue.do === "enter") && how ? how : "fade";

  const face = actors.find(({ actor }) => actor.who === zoom);
  const near = useCamera(face && { x: face.x, y: small[zoom!] ? 1 - (boxHeight + smallHeight(height) / 2) / height : 0.29 }, width, height, motion);

  const speaker = line?.who ? story.people[line.who]?.name ?? line.who : null;
  const speakerOnStage = !chat && people.some((actor) => actor.who === line?.who);
  /** The player is not in the picture, so their face goes next to their name. */
  const me = !speakerOnStage && line?.who && story.people[line.who]?.you ? line.who : undefined;
  const feeling = player?.who === me ? player?.face : undefined;
  const corner = { top: insets.top + 14 };
  const edge = { left: insets.left + (wide ? 24 : 14), right: insets.right + (wide ? 24 : 14) };
  const top = corner.top + 58;
  // On a computer the picture itself has the names of the points. On a phone they are in the list, by number.
  const named = wide && !short;
  const listed = points && named ? choices.filter((choice) => !choice.spot) : choices;
  const above = boxHeight + (short ? 8 : 16 + (onlySmall && !points ? smallHeight(height) : 0));
  const late = useMemo(() => deadline(story, progress), [story, progress]);
  const clock = useRef({ turn, left: 1 });
  if (clock.current.turn !== turn) clock.current = { turn, left: 1 };
  const time = choosing && late && hurry && <Countdown seconds={late.seconds} clock={clock.current} waiting={busy} onEnd={() => runOut(words.tooLate)} />;

  /** What is left over the list of choices. */
  const spare = (rows: number) => height - above - rows * CHOICE - (late && hurry && rows ? CLOCK : 0);
  // Two in each row when they would climb over the faces.
  const half = listed.length > 1 && (short ? Boolean(chat) || listed.length > 3 : chat ? listed.length > 3 : spare(listed.length) < (onlySmall ? top : height * FACES));
  const under = named ? top : top + 62;
  /** Where the picture of a map goes. */
  const room = short
    ? { left: edge.left + 58, top: 10, width: width * SIDE - edge.left - 68, height: height - boxHeight - 18 }
    : { left: 10, top: under, width: width - 20, height: spare(Math.ceil(listed.length / (half ? 2 : 1))) - under };
  const list =
    choosing &&
    listed.map((choice, index) => {
      const ahead = points ? placeOf(story.scenes[choice.to]) : undefined;
      return (
        <ChoiceButton
          key={index}
          label={fill(choice.text, progress.values)}
          number={points && choice.spot ? choices.indexOf(choice) + 1 : undefined}
          place={ahead === progress.stage.place ? undefined : ahead}
          who={choice.spot?.who}
          half={half}
          low={short}
          onPress={() => pick(choice)}
        />
      );
    });

  return (
    <View style={styles.stage}>
      <Animated.View style={[styles.picture, { transform: [{ translateX: quake }] }]}>
        <Animated.View style={[styles.picture, near]}>
          <Backdrop stage={progress.stage} />
          {cast.map(({ actor, x, leaving }) => (
            <Sprite
              key={actor.who}
              actor={actor}
              x={x}
              stage={{ width, height }}
              through={through}
              leaving={leaving}
              crowded={people.length > 1}
              dimmed={speakerOnStage && actor.who !== line?.who}
              talking={!done && !chat && actor.who === line?.who}
              feeling={actor.who === line?.who && Boolean(line.face)}
              floor={boxHeight}
              onSmall={onSmall}
            />
          ))}
          <View style={styles.front} pointerEvents="none">
            {weather && <Weather kind={weather} only="front" />}
            <Lighting light={light} cut={how === "cut"} />
          </View>
        </Animated.View>
      </Animated.View>

      {!hidden && <LinearGradient pointerEvents="none" colors={["rgba(23,18,43,0)", "rgba(23,18,43,0.8)"]} style={styles.shade} />}
      <Pressable style={styles.touch} onPress={forward} accessibilityLabel={hidden ? words.showText : words.nextLine} />

      {points && !hidden && <Points stage={progress.stage} choices={choices} progress={progress} open={choosing} named={named} room={room} onPick={pick} />}
      {list && !chat && !hidden && (
        <View style={[styles.choices, half && styles.pairs, short && [styles.aside, { left: width * SIDE, paddingRight: edge.right }], { bottom: above }]} pointerEvents="box-none">
          {list.length > 0 && time}
          {list}
        </View>
      )}
      {chat && !hidden && (
        <Chat chat={chat} writing={arriving && !done} floor={boxHeight} top={short ? 8 : wide ? corner.top : top} onPress={forward} onWord={setWord}>
          {list && [time && <React.Fragment key="time">{time}</React.Fragment>, ...list]}
        </Chat>
      )}

      {!hidden && (
        <View
          pointerEvents="box-none"
          style={[styles.dock, { paddingLeft: insets.left + 14, paddingRight: insets.right + 14, paddingBottom: insets.bottom + (named ? 14 : 6) }]}
          onLayout={(event) => setBoxHeight(event.nativeEvent.layout.height)}
        >
          {line && !chat && (
            <Pressable style={styles.dialogue} onPress={forward}>
              {speaker && (
                <View style={[styles.nameTag, story.people[line.who!]?.color ? { backgroundColor: story.people[line.who!].color } : null]}>
                  {me && faceFile(bundle, me, feeling) !== undefined && (
                    <View style={styles.portrait}>
                      <Head who={me} face={feeling} size={52} />
                    </View>
                  )}
                  <Text style={styles.name}>{speaker}</Text>
                  {me && line.face && <Text style={styles.sign}>{markOf(library, me, line.face)}</Text>}
                </View>
              )}
              <View style={[styles.box, (short || (points && named)) && styles.slim]}>
                <Typewriter key={turn} text={text} speed={textSpeed} size={textSize * (short ? 0.9 : 1)} done={done} onDone={() => setTyped(progress)} onWord={setWord} />
              </View>
              {done && !choosing && <NextMark />}
            </Pressable>
          )}
          <QuickBar open={setSheet} hide={() => setHidden(true)} />
        </View>
      )}

      <Animated.View pointerEvents="none" style={[styles.flash, { opacity: flash }]} />
      <ChapterCard title={progress.chapter} timeline={progress.timeline} />
      <View style={[styles.header, corner, short && styles.headerAside, { left: edge.left + 62, right: edge.right + 62 }]} pointerEvents="none">
        {!hidden && !chat && <InSight progress={progress} />}
        {!hidden && list && !list.length && time}
        <Notices />
      </View>
      {!hidden && <MuteButton style={[styles.corner, corner, { left: edge.left }]} />}
      {!hidden && <RoundButton icon={phone ? "phone-portrait-outline" : "menu"} label={phone ? words.phone : words.menu} onPress={() => setSheet("phone")} style={[styles.corner, corner, { right: edge.right }]} />}

      {stop?.do === "ask" && <Question key={turn} ask={stop} progress={progress} />}
      {film && <Film key={turn} name={film} top={corner.top} />}
      {stop?.do === "play" && !film && <Game key={turn} play={stop} progress={progress} top={corner.top} />}
      {word && <Meaning word={word} onClose={() => setWord(null)} />}
      {sheet === "phone" && <PhoneMenu phone={phone} onClose={() => setSheet(null)} />}
      {sheet === "log" && <LogPanel onClose={() => setSheet(null)} />}
      {sheet === "save" && <SavesPanel mode="save" onClose={() => setSheet(null)} />}
    </View>
  );
}

type Placed = ReturnType<typeof placeActors>[number];

/** Who is in the picture and, for a moment, whoever has just left it. */
function useCast(actors: Placed[]): (Placed & { leaving: boolean })[] {
  const before = useRef<Placed[]>([]);
  const [left, setLeft] = useState<Placed[]>([]);
  const gone = (from: Placed[]) => from.filter((one) => !actors.some(({ actor }) => actor.who === one.actor.who));
  const names = actors.map(({ actor }) => actor.who).join();
  const leaving = [...gone(left), ...gone(before.current).filter((one) => !left.some(({ actor }) => actor.who === one.actor.who))];
  useEffect(() => {
    setLeft(leaving);
    const timer = setTimeout(() => setLeft([]), 450);
    return () => clearTimeout(timer);
    // Only when someone comes or goes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [names]);
  useEffect(() => void (before.current = actors));
  return [...actors.map((one) => ({ ...one, leaving: false })), ...leaving.map((one) => ({ ...one, leaving: true }))];
}

/** Brings the picture close to a face, given from 0 to 1 across the screen, and never past its own edges. */
function useCamera(at: { x: number; y: number } | undefined, width: number, height: number, moving: boolean) {
  const [scale, panX, panY] = [useRef(new Animated.Value(1)).current, useRef(new Animated.Value(0)).current, useRef(new Animated.Value(0)).current];
  const [x, y] = [at?.x, at?.y];
  useEffect(() => {
    const spare = (CLOSE - 1) / 2;
    const inside = (far: number) => Math.max(-spare, Math.min(spare, far));
    const goals: [Animated.Value, number][] = [
      [scale, x === undefined ? 1 : CLOSE],
      [panX, x === undefined ? 0 : inside((0.5 - x) * CLOSE) * width],
      [panY, y === undefined ? 0 : inside((0.5 - y) * CLOSE - 0.14) * height],
    ];
    const animation = Animated.parallel(goals.map(([value, toValue]) => Animated.timing(value, { toValue, duration: moving ? 520 : 0, useNativeDriver: true })));
    animation.start();
    return () => animation.stop();
  }, [x, y, width, height, moving, scale, panX, panY]);
  return { transform: [{ translateX: panX }, { translateY: panY }, { scale }] };
}

interface ChoiceButtonProps {
  label: string;
  /** The point it is on the picture. */
  number?: number;
  /** Where it leads, when that is somewhere else. */
  place?: string;
  /** Who is there. */
  who?: string[];
  /** Two in each row, when they are many. */
  half?: boolean;
  /** On a screen with little height. */
  low?: boolean;
  onPress: () => void;
}

function ChoiceButton({ label, number, place, who, half, low, onPress }: ChoiceButtonProps) {
  return (
    <Pressable
      testID="choice"
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={(state) => [styles.choice, (half || low) && styles.close, low && styles.low, half && styles.half, (state.pressed || (state as { hovered?: boolean }).hovered) && styles.choiceActive]}
    >
      {place && (
        <View style={styles.ahead} pointerEvents="none">
          <PlacePicture name={place} as="bare" />
          <View style={styles.veil} />
        </View>
      )}
      {number !== undefined && <Text style={styles.number}>{number}</Text>}
      <Text style={[styles.choiceText, (half || low) && styles.closeText, place && styles.over]}>{label}</Text>
      {!half && who?.map((one) => <Head key={one} who={one} size={low ? 26 : 32} />)}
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
  front: { ...StyleSheet.absoluteFillObject, zIndex: 2 },
  flash: { ...StyleSheet.absoluteFillObject, backgroundColor: "#fff", zIndex: 4 },
  shade: { position: "absolute", left: 0, right: 0, bottom: 0, height: "38%", zIndex: 1 },
  touch: { ...StyleSheet.absoluteFillObject, zIndex: 2 },
  dock: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", zIndex: 3 },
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
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  portrait: { marginVertical: -16, marginLeft: -24, borderRadius: 29, borderWidth: 3, borderColor: colors.cream },
  sign: { fontFamily: fonts.strong, fontSize: 16, lineHeight: 25, color: colors.ink },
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
  // Where every bit of the picture counts.
  slim: { minHeight: 0, paddingTop: 19, paddingBottom: 15 },
  mark: { position: "absolute", right: 18, bottom: 10 },
  choices: { position: "absolute", left: 0, right: 0, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignSelf: "center", gap: 10, paddingHorizontal: 22, zIndex: 3, marginHorizontal: "auto", maxWidth: 524 },
  pairs: { maxWidth: 880 },
  aside: { maxWidth: "100%", marginHorizontal: 0, paddingLeft: 6, gap: 8 },
  choice: {
    width: "100%",
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 27,
    backgroundColor: colors.cream,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  close: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 8 },
  low: { minHeight: 42, paddingVertical: 5 },
  half: { width: "48%" },
  closeText: { fontSize: 15 },
  choiceActive: { backgroundColor: colors.coral },
  ahead: { ...StyleSheet.absoluteFillObject, borderRadius: 27, overflow: "hidden" },
  veil: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(23, 18, 43, 0.58)" },
  over: { color: colors.cream },
  choiceText: { fontFamily: fonts.strong, fontSize: 17, color: colors.ink, textAlign: "center", flexShrink: 1 },
  number: { width: 26, height: 26, flexShrink: 0, borderRadius: 13, overflow: "hidden", backgroundColor: colors.coral, fontFamily: fonts.strong, fontSize: 15, lineHeight: 26, color: colors.ink, textAlign: "center" },
  header: { position: "absolute", alignItems: "center", gap: 8, zIndex: 5 },
  headerAside: { alignItems: "flex-end" },
  corner: { position: "absolute", zIndex: 6 },
});
