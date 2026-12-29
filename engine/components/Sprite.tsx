import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from "react-native";
import { markOf, moveOf } from "@core/moods.ts";
import { facePath } from "@core/project.ts";
import type { Actor, Move, Transition } from "@core/types.ts";
import { colors, fonts } from "@/constants/theme";
import { modelFile, source, useSize } from "@/lib/bundle";
import { usePlayer } from "@/lib/player";
import { useSettings } from "@/lib/settings";
import Model, { MODEL } from "./Model";
import { StandInPerson } from "./StandIn";

interface Props {
  actor: Actor;
  /** Centre of the sprite, from 0 to 1 across the screen. */
  x: number;
  stage: { width: number; height: number };
  /** How people come and go right now. In a new scene, it is the way the place changes. */
  through: Transition;
  /** They are on their way out. */
  leaving: boolean;
  /** Someone else is talking. */
  dimmed: boolean;
  /** Their words are coming out right now. */
  talking: boolean;
  /** The line on screen names what they feel, even if they already did. */
  feeling: boolean;
  crowded: boolean;
  /** Height of the dialogue box, which a small sprite has to stand on. */
  floor: number;
  /** Says if this is a small sprite, once its picture is known. */
  onSmall: (who: string, small: boolean) => void;
}

const use = { useNativeDriver: true };
/** The shape of someone with no picture, as in core/standin.ts. */
const DOLL = { width: 600, height: 1300 };

/** How long it takes for the screen to go black, and for someone to come and go. */
export const DARK = 350;
const FADE = 400;

/** Someone on stage. The script says what they feel, and whatever body they have shows it. */
export default function Sprite({ actor, x, stage, through, leaving, dimmed, talking, feeling, crowded, floor, onSmall }: Props) {
  const { bundle, cues } = usePlayer();
  const motion = useSettings((state) => state.motion);
  const { library, files } = bundle;
  const { who, face } = actor;

  const cue = cues.find((one) => one.do === "move" && one.who === who) as { move: Move } | undefined;
  const felt = useRef<string>();
  const changed = felt.current !== face || feeling;
  // Without a picture for it, a feeling shows in how they move.
  const move = cue?.move ?? (changed && felt.current !== undefined ? moveOf(library, who, face) : undefined);
  const [mark, setMark] = useState<string>();

  const cut = through === "cut" || move === "cut";
  // Nobody shows up all at once, unless the script asks for that.
  const seen = useRef(new Animated.Value(cut ? 1 : 0)).current;
  const side = useRef(new Animated.Value(move === "slide" ? (x < 0.5 ? -90 : 90) : 0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const across = useRef(new Animated.Value(x)).current;

  useEffect(() => {
    setMark(changed ? markOf(library, who, face) : undefined);
    felt.current = face ?? "";
    const to = (value: Animated.Value, toValue: number, duration: number) => Animated.timing(value, { toValue, duration, ...use });
    const land = (height: number, duration: number) => Animated.sequence([to(lift, -height, duration), Animated.spring(lift, { toValue: 0, tension: 160, friction: 4, ...use })]);
    if (move === "slide") to(side, 0, 450).start();
    else if (!motion) return;
    else if (move === "bounce") land(26, 160).start();
    else if (move === "jump") land(58, 150).start();
    else if (move === "nod") Animated.sequence([12, 0, 9, 0].map((far) => to(lift, far, 130))).start();
    else if (move === "shake") Animated.sequence([10, -10, 8, -8, 0].map((far) => to(side, far, 60))).start();
    else if (move === "tremble") Animated.sequence([4, -4, 4, -4, 4, -4, 3, -3, 2, 0].map((far) => to(side, far, 45))).start();
    else if (move === "sink") Animated.sequence([to(lift, 18, 380), Animated.delay(500), to(lift, 0, 700)]).start();
    // Each step of the story brings new cues, even with the same move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cues]);

  useEffect(() => {
    Animated.timing(across, { toValue: x, duration: 350, useNativeDriver: false }).start();
  }, [x, across]);

  const model = modelFile(bundle, who);
  const path = model === undefined ? facePath(library, who, face) : undefined;
  const measured = useSize(path && files[path]);
  const size = model !== undefined ? MODEL : path ? measured : DOLL;
  // People stand behind the dialogue box, cut at the legs. A cat would vanish there, so it sits on top.
  const small = Boolean(size && isSmall(size));
  useEffect(() => {
    if (size) onSmall(who, small);
  }, [size, small, who, onSmall]);

  const ready = Boolean(size);
  useEffect(() => {
    // Whoever has just come waits for their picture.
    if (!ready) return;
    const to = (duration: number) => Animated.timing(seen, { toValue: leaving ? 0 : 1, duration, ...use });
    const change = cut ? to(0) : through === "black" ? Animated.sequence([Animated.delay(DARK), to(0)]) : to(FADE);
    change.start();
    return () => change.stop();
    // How it goes is settled when it starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, leaving]);
  if (!size) return null;

  let height = small ? smallHeight(stage.height) : stage.height * (crowded ? 0.76 : 0.82);
  let width = (height * size.width) / size.height;
  const widest = stage.width * (small || crowded ? 0.62 : 0.86);
  if (width > widest) {
    height *= widest / width;
    width = widest;
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.sprite,
        dimmed && styles.dimmed,
        {
          width,
          height,
          marginLeft: -width / 2,
          left: across.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
          bottom: small ? floor - 6 : 0,
          zIndex: dimmed ? 0 : 1,
        },
      ]}
    >
      <Animated.View style={[styles.image, { opacity: seen, transform: [{ translateX: side }, { translateY: lift }] }]}>
        {model !== undefined ? (
          <Model file={model} face={face} talking={talking} />
        ) : (
          <Breath on={motion}>{path ? <Face path={path} talking={talking} /> : <StandInPerson who={who} face={face} height={height} />}</Breath>
        )}
        {mark && <Mark key={mark} text={mark} size={Math.max(30, Math.min(58, stage.height * 0.062))} left={width * (small ? 0.72 : path ? 0.6 : 0.66)} top={small ? -8 : height * 0.03} />}
      </Animated.View>
    </Animated.View>
  );
}

export const smallHeight = (screen: number) => Math.min(screen * 0.34, 330);

/** A picture as wide as it is tall, like the cat's, instead of a standing person. */
export const isSmall = ({ width, height }: { width: number; height: number }) => width >= height;

/** A picture of someone. With one more with the mouth open and one with the eyes closed, they talk and blink. */
function Face({ path, talking }: { path: string; talking: boolean }) {
  const { library, files } = usePlayer((state) => state.bundle);
  const { talk, blink } = library.moving[path] ?? {};
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    if (!talking || !talk) return;
    const timer = setInterval(() => setOpen((now) => !now), 130);
    return () => {
      clearInterval(timer);
      setOpen(false);
    };
  }, [talking, talk]);
  useEffect(() => {
    if (!blink) return;
    let timer: ReturnType<typeof setTimeout>;
    const open = () => {
      setClosed(false);
      timer = setTimeout(close, 2000 + Math.random() * 3500);
    };
    const close = () => {
      setClosed(true);
      timer = setTimeout(open, 130);
    };
    open();
    return () => clearTimeout(timer);
  }, [blink]);

  // All of them are always there, so changing from one to the other never blinks by accident.
  return (
    <>
      {[[path, true] as const, [talk, open] as const, [blink, closed] as const].map(
        ([one, on]) => one && files[one] !== undefined && <Image key={one} source={source(files[one])} style={[styles.image, styles.over, !on && styles.unseen]} resizeMode="contain" fadeDuration={0} />
      )}
    </>
  );
}

/** Nobody stands perfectly still. */
function Breath({ on, children }: { on: boolean; children: React.ReactNode }) {
  const breath = useRef(new Animated.Value(0)).current;
  const native = Platform.OS !== "web";
  useEffect(() => {
    if (!on || !native) return;
    const to = (toValue: number) => Animated.timing(breath, { toValue, duration: 2100, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([to(1), to(0)]));
    loop.start();
    return () => loop.stop();
  }, [on, native, breath]);
  if (!native) return <View style={[styles.image, on && styles.breath]}>{children}</View>;
  return <Animated.View style={[styles.image, styles.feet, { transform: [{ scaleY: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.012] }) }] }]}>{children}</Animated.View>;
}

/** What someone feels, as a comic would put it. */
function Mark({ text, size, left, top }: { text: string; size: number; left: number; top: number }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, tension: 180, friction: 6, useNativeDriver: true }).start();
  }, [pop]);
  return (
    <Animated.View style={[styles.mark, { left, top, minWidth: size, height: size, borderRadius: size / 2, opacity: pop, transform: [{ scale: pop }] }]}>
      <Text style={[styles.markText, { fontSize: size * 0.52, lineHeight: size * 0.8 }]}>{text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sprite: { position: "absolute" },
  // React Native takes a list of filters and the browser takes the CSS text.
  dimmed: { filter: Platform.OS === "web" ? "brightness(0.68)" : [{ brightness: 0.68 }] } as object,
  image: { width: "100%", height: "100%" },
  over: { position: "absolute", top: 0, left: 0 },
  unseen: { opacity: 0 },
  feet: { transformOrigin: "bottom" },
  breath: {
    transformOrigin: "bottom",
    animationKeyframes: [{ "0%": { transform: "scaleY(1)" }, "100%": { transform: "scaleY(1.012)" } }],
    animationDuration: "2.1s",
    animationTimingFunction: "ease-in-out",
    animationDirection: "alternate",
    animationIterationCount: "infinite",
  } as object,
  mark: { position: "absolute", paddingHorizontal: 8, alignItems: "center", justifyContent: "center", backgroundColor: colors.cream, borderBottomLeftRadius: 4 },
  markText: { fontFamily: fonts.strong, color: colors.ink, textAlign: "center" },
});
