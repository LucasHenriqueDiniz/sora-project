import { Audio, type AVPlaybackSource, type AVPlaybackStatus } from "expo-av";
import { Platform } from "react-native";
import { useSettings } from "./settings";

/** Music, sounds and voices. A file that is missing or refuses to play never stops the game. */

type File = number | string | undefined;

/** How long one song takes to go away while the next one comes in, in milliseconds. */
const CROSSING = 1500;
/** The same song over and over gets tiring. After this many times around, and this long, it fades out and rests. */
const TIMES = 2;
const ENOUGH = 180_000;
const RESTING = 4000;

interface Song {
  sound: Audio.Sound;
  /** Set by the script for what should never rest, such as rain. */
  loop: boolean;
  on: boolean;
  /** How much of its volume it has, from 0 to 1, while it comes in or goes away. */
  level: number;
  fading?: ReturnType<typeof setInterval>;
  /** Where it is, and how many times it went around before this one. */
  at: number;
  rounds: number;
}

let wanted: File;
let song: Song | null = null;
/** Songs on their way out. */
const leaving = new Set<Song>();
/** The song went quiet by itself. It comes back when the script asks for it again. */
let resting = false;
let voice: Audio.Sound | null = null;
/** What takes long to load may not be what the story wants any more. */
let songs = 0;
let voices = 0;
/** The player is in another tab, or minimized the window. */
let away = false;
/** Browsers refuse sound before the first tap. */
let refused = false;

function volume(kind: "music" | "sounds" | "voices") {
  const settings = useSettings.getState();
  return settings.muted ? 0 : (settings[kind] / 5) * (kind === "music" ? 0.5 : 1);
}
const from = (file: number | string): AVPlaybackSource => (typeof file === "string" ? { uri: file } : file);
const quietly = (work: Promise<unknown> | undefined) => void work?.catch(() => {});

export function initAudio() {
  quietly(Audio.setAudioModeAsync({ playsInSilentModeIOS: true, shouldDuckAndroid: true }));
  const stop = useSettings.subscribe(settle);
  // A phone already stops the sound of an app nobody is looking at. A browser does not.
  if (Platform.OS !== "web") return stop;
  const onAway = () => {
    away = document.hidden;
    settle();
    quietly(away ? voice?.pauseAsync() : voice?.playAsync());
  };
  const onTouch = () => {
    if (refused && song?.on) void enter(song);
  };
  onAway();
  document.addEventListener("visibilitychange", onAway);
  window.addEventListener("click", onTouch, true);
  window.addEventListener("keydown", onTouch, true);
  return () => {
    stop();
    document.removeEventListener("visibilitychange", onAway);
    window.removeEventListener("click", onTouch, true);
    window.removeEventListener("keydown", onTouch, true);
  };
}

/** Puts on a song, or none. The one that is already on just goes on. With `again`, one that went to rest comes back. */
export async function playMusic(file: File, loop = false, again = false) {
  if (file === wanted && !(again && resting)) {
    if (song) song.loop = loop;
    return;
  }
  wanted = file;
  resting = false;
  const turn = ++songs;
  if (song) leave(song, CROSSING);
  song = null;
  if (file === undefined) return;
  try {
    const next = { loop, on: false, level: 0, at: 0, rounds: 0 } as Song;
    next.sound = (await Audio.Sound.createAsync(from(file), { isLooping: true, volume: 0 }, (status) => follow(next, status))).sound;
    if (turn !== songs) return quietly(next.sound.unloadAsync());
    song = next;
    settle();
  } catch {
    // The story goes on without it.
  }
}

/** Makes the music match the volume, and whether anyone is there to hear it. */
function settle() {
  const loud = volume("music");
  const on = loud > 0 && !away;
  if (!on) for (const one of leaving) drop(one);
  if (!song) return;
  if (on && song.on) return quietly(song.sound.setVolumeAsync(loud * song.level));
  if (on === song.on) return;
  song.on = on;
  if (on) return void enter(song);
  clearInterval(song.fading);
  song.level = 0;
  quietly(song.sound.setStatusAsync({ shouldPlay: false, volume: 0 }));
}

async function enter(one: Song) {
  try {
    await one.sound.playAsync();
    refused = false;
    if (one === song && one.on) fade(one, 1, CROSSING);
  } catch {
    refused = true;
  }
}

function leave(one: Song, time: number) {
  if (!one.on) return drop(one);
  leaving.add(one);
  fade(one, 0, time, () => drop(one));
}

function drop(one: Song) {
  clearInterval(one.fading);
  leaving.delete(one);
  quietly(one.sound.unloadAsync());
}

function fade(one: Song, to: number, time: number, then?: () => void) {
  clearInterval(one.fading);
  const start = one.level;
  const began = Date.now();
  one.fading = setInterval(() => {
    const done = Math.min(1, (Date.now() - began) / time);
    one.level = start + (to - start) * done;
    quietly(one.sound.setVolumeAsync(volume("music") * one.level));
    if (done < 1) return;
    clearInterval(one.fading);
    then?.();
  }, 80);
}

/** Counts how many times the song went around, and sends it to rest at the end of the last one. */
function follow(one: Song, status: AVPlaybackStatus) {
  if (one !== song || !status.isLoaded) return;
  if (status.positionMillis < one.at - 1000) one.rounds++;
  one.at = status.positionMillis;
  const length = status.durationMillis ?? NaN;
  const last = one.rounds + 1 >= Math.max(TIMES, Math.ceil(ENOUGH / length));
  if (one.loop || !one.on || !last || length - one.at > RESTING) return;
  resting = true;
  song = null;
  leave(one, RESTING);
}

export async function playSound(file: File) {
  if (file === undefined || volume("sounds") === 0 || away) return;
  try {
    const { sound } = await Audio.Sound.createAsync(from(file), { shouldPlay: true, volume: volume("sounds") });
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded && status.didJustFinish) quietly(sound.unloadAsync());
    });
  } catch {
    // Not loaded or not allowed: the scene goes on in silence.
  }
}

export const click = () => playSound(require("@/assets/sounds/click.mp3"));

/** One voice at a time. Asking for nothing stops the one that is on. */
export async function playVoice(file: File) {
  const turn = ++voices;
  const old = voice;
  voice = null;
  try {
    await old?.unloadAsync();
    if (file === undefined || volume("voices") === 0 || away) return;
    const { sound } = await Audio.Sound.createAsync(from(file), { shouldPlay: true, volume: volume("voices") });
    if (turn !== voices) return quietly(sound.unloadAsync());
    voice = sound;
    sound.setOnPlaybackStatusUpdate((status) => {
      if (!status.isLoaded || !status.didJustFinish) return;
      if (voice === sound) voice = null;
      quietly(sound.unloadAsync());
    });
  } catch {
    // Same as above.
  }
}
