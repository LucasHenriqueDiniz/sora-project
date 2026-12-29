import { facePath, defaultFace } from "@core/project.ts";
import { humanize } from "@core/script.ts";
import type { Library } from "@core/types.ts";
import { disk } from "./disk";
import { useStudio } from "./store";

/** The art and sound of the open story, as addresses the page can show and play. */

export const addressOf = (file: string | undefined) => {
  const { path, files } = useStudio.getState();
  return file && path ? disk.address(path, file, files[file] ?? 0) : undefined;
};

export const library = (): Library => useStudio.getState().project.library;
export const placeUrl = (place: string | null | undefined) => (place ? addressOf(library().places[place]) : undefined);
export const faceUrl = (who: string, face?: string) => addressOf(facePath(library(), who, face));
export const nameOf = (who: string | undefined) => (who ? useStudio.getState().project.story.people[who]?.name ?? who : "Narrator");

export const placeOptions = () => Object.keys(library().places).map((id): [string, string] => [id, humanize(id)]);
export const faceOptions = (who: string) => Object.keys(library().people[who] ?? {}).map((id): [string, string] => [id, humanize(id)]);
export const usualFace = (who: string) => defaultFace(library().people[who]);
export const peopleOptions = () => Object.entries(useStudio.getState().project.story.people).map(([id, { name }]): [string, string] => [id, name]);

let playing: HTMLAudioElement | null = null;

/** Plays a sound to hear what it is. Starting another one, or passing nothing, stops it. */
export function listen(file?: string) {
  const same = playing && !playing.paused && playing.dataset.file === file;
  playing?.pause();
  playing = null;
  const url = addressOf(file);
  if (!url || same) return;
  playing = new Audio(url);
  playing.dataset.file = file;
  playing.volume = 0.6;
  playing.play().catch(() => {});
}
