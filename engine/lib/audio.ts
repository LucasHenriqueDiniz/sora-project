import { Audio } from "expo-av";
import { musics, soundEffects, voices } from "@/data/sounds";
import { useSettingsStore } from "./stores/settingsStore";

/** Music, effects and voices, by the names the story uses. A missing sound never stops the game. */

let music: { name: string; sound: Audio.Sound } | null = null;
let wanted: string | null = null;
let busy = false;
let voice: Audio.Sound | null = null;

const musicVolume = () => useSettingsStore.getState().musicVolume / 10;
const soundVolume = () => useSettingsStore.getState().soundVolume / 5;

export function initAudio() {
  Audio.setAudioModeAsync({ playsInSilentModeIOS: true, shouldDuckAndroid: true }).catch(() => {});
  return useSettingsStore.subscribe(() => {
    music?.sound.setVolumeAsync(musicVolume()).catch(() => {});
  });
}

/** Keeps the same song going when it is asked for again. */
export async function playMusic(name: string | null) {
  wanted = name;
  if (busy) return;
  busy = true;
  try {
    while (music?.name !== (wanted ?? undefined)) {
      const next = wanted;
      const old = music;
      music = null;
      await old?.sound.unloadAsync();
      if (!next || !musics[next]) break;
      const { sound } = await Audio.Sound.createAsync(musics[next], { isLooping: true, volume: musicVolume() });
      music = { name: next, sound };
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

export async function playSound(name: string) {
  const source = soundEffects[name];
  if (!source || soundVolume() === 0) return;
  try {
    const { sound } = await Audio.Sound.createAsync(source, { shouldPlay: true, volume: soundVolume() });
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded && status.didJustFinish) sound.unloadAsync().catch(() => {});
    });
  } catch {
    // Not loaded or not allowed: the scene goes on in silence.
  }
}

export async function playVoice(name: string | undefined) {
  const old = voice;
  voice = null;
  try {
    await old?.unloadAsync();
    if (!name || !voices[name] || soundVolume() === 0) return;
    const { sound } = await Audio.Sound.createAsync(voices[name], { shouldPlay: true, volume: soundVolume() });
    voice = sound;
  } catch {
    // Same as above.
  }
}
