import libraryFile from "@engine/data/library.json";
import type { Library } from "@engine/lib/story/check";

/** The engine's art and sound, as the editor sees them. */
export const library = libraryFile as Library;

const urls = import.meta.glob("../../../engine/assets/{backgrounds,characters,audio}/**/*.{webp,mp3}", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

const url = (path: string) => urls[`../../../engine/assets/${path}`];

export const backgroundUrl = (id: string | undefined) => {
  const background = id ? library.backgrounds[id] : undefined;
  return background && url(`backgrounds/${background.file}`);
};

export const spriteUrl = (id: string, emotion?: string) => {
  const emotions = library.characters[id]?.emotions;
  return emotions && url(`characters/${emotions[emotion ?? "neutral"] ?? emotions.neutral}`);
};

export type SoundKind = "music" | "sounds" | "voices";

let playing: HTMLAudioElement | null = null;

/** Plays a sound to hear what it is. Starting another one, or passing nothing, stops it. */
export function listen(kind?: SoundKind, id?: string) {
  playing?.pause();
  playing = null;
  const sound = kind && id ? library[kind][id] : undefined;
  if (!sound) return;
  playing = new Audio(url(`audio/${sound.file}`));
  playing.volume = 0.6;
  playing.play().catch(() => {});
}

export const nameOf = (id: string | undefined) => (id ? library.characters[id]?.name ?? id : "Narrator");
