import { Audio, type AVPlaybackSource } from "expo-av";
import { useSettings } from "./settings";

/** Music, sounds and voices. A file that is missing or refuses to play never stops the game. */

type File = number | string | undefined;

let music: { file: File; sound: Audio.Sound } | null = null;
let wanted: File;
let busy = false;
let voice: Audio.Sound | null = null;

const volume = (kind: "music" | "sounds" | "voices") => (useSettings.getState()[kind] / 5) * (kind === "music" ? 0.5 : 1);
const from = (file: number | string): AVPlaybackSource => (typeof file === "string" ? { uri: file } : file);

export function initAudio() {
  Audio.setAudioModeAsync({ playsInSilentModeIOS: true, shouldDuckAndroid: true }).catch(() => {});
  return useSettings.subscribe(() => {
    music?.sound.setVolumeAsync(volume("music")).catch(() => {});
  });
}

/** Keeps the same song going when it is asked for again. */
export async function playMusic(file: File) {
  wanted = file;
  if (busy) return;
  busy = true;
  try {
    while (music?.file !== wanted) {
      const next = wanted;
      const old = music;
      music = null;
      await old?.sound.unloadAsync();
      if (next === undefined) break;
      const { sound } = await Audio.Sound.createAsync(from(next), { isLooping: true, volume: volume("music") });
      music = { file: next, sound };
      await sound.playAsync();
    }
  } catch {
    // Browsers refuse sound before the first tap. nudgeMusic() tries again on it.
  } finally {
    busy = false;
  }
}

export async function nudgeMusic() {
  try {
    const status = await music?.sound.getStatusAsync();
    if (status?.isLoaded && !status.isPlaying) await music?.sound.playAsync();
  } catch {
    // Still not allowed to play.
  }
}

export async function playSound(file: File) {
  if (file === undefined || volume("sounds") === 0) return;
  try {
    const { sound } = await Audio.Sound.createAsync(from(file), { shouldPlay: true, volume: volume("sounds") });
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded && status.didJustFinish) sound.unloadAsync().catch(() => {});
    });
  } catch {
    // Not loaded or not allowed: the scene goes on in silence.
  }
}

export const click = () => playSound(require("@/assets/sounds/click.mp3"));

/** One voice at a time. Asking for nothing stops the one that is on. */
export async function playVoice(file: File) {
  const old = voice;
  voice = null;
  try {
    await old?.unloadAsync();
    if (file === undefined || volume("voices") === 0) return;
    const { sound } = await Audio.Sound.createAsync(from(file), { shouldPlay: true, volume: volume("voices") });
    voice = sound;
  } catch {
    // Same as above.
  }
}
