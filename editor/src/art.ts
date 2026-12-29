import { create } from "zustand";
import { MOODS } from "@core/moods.ts";
import type { Project } from "@core/project.ts";
import { humanize } from "@core/script.ts";
import { itemPicture, personPicture, placePicture } from "@core/standin.ts";
import type { Library } from "@core/types.ts";
import { disk } from "./disk";
import { useStudio } from "./store";

/** The art and sound of the open story, as addresses the page can show and play. */

export const addressOf = (file: string | undefined) => {
  const { path, files } = useStudio.getState();
  return file && path ? disk.address(path, file, files[file] ?? 0) : undefined;
};
/** For whoever draws the story. A photo of a 3D body is an address already. */
export const linkTo = (file: string) => (file.startsWith("blob:") ? file : addressOf(file) ?? "");

export const library = (): Library => useStudio.getState().project.library;
export const nameOf = (who: string | undefined) => (who ? useStudio.getState().project.story.people[who]?.name ?? who : "Narrator");
export const peopleOptions = () => Object.entries(useStudio.getState().project.story.people).map(([id, { name }]): [string, string] => [id, name]);

/** What there is and what the story already talks about. Whatever has no picture gets a stand-in. */
export const placeUrl = (place: string) => placePicture(drawn(), place, linkTo, true);
export const faceUrl = (who: string, face?: string) => personPicture(drawn(), who, face, linkTo);
export const itemUrl = (item: string) => itemPicture(drawn(), item, linkTo);
export const placesNow = () => {
  const { story, library } = useStudio.getState().project;
  const wanted = Object.keys(story.wanted ?? {}).flatMap((path) => /^places\/(.+)/.exec(path)?.[1] ?? []);
  const used = Object.values(story.scenes).flatMap((scene) => scene.steps.flatMap((step) => (step.do === "place" ? step.place : [])));
  return [...new Set([...Object.keys(library.places), ...used, ...wanted])].map((id) => ({ id, label: humanize(id), url: placeUrl(id) }));
};

/** Photos of each 3D body by the address of its file, one for each feeling. */
type Photos = Record<string, Record<string, string>>;
const usePhotos = create<{ photos: Photos }>(() => ({ photos: {} }));

interface Body {
  photograph: (face: string) => string;
}
let opening: Promise<(address: string) => Promise<Body>> | undefined;

/** The engine's own code for 3D bodies, which comes with the player. */
function bodies() {
  opening ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "/player/body.js";
    script.onload = () => resolve((window as unknown as { soraBody: (address: string) => Promise<Body> }).soraBody);
    script.onerror = () => reject(new Error("The engine is not built yet."));
    document.head.append(script);
  });
  return opening;
}

const taking = new Set<string>();
/** Without the engine, whoever has a 3D body stays a stand-in here. */
export async function takePhotos({ library: { models } }: Project) {
  for (const address of Object.values(models).map(linkTo)) {
    if (taking.has(address)) continue;
    taking.add(address);
    try {
      const body = await (await bodies())(address);
      const album: Record<string, string> = {};
      for (const mood of Object.keys(MOODS)) {
        album[mood] = URL.createObjectURL(await (await fetch(body.photograph(mood))).blob());
        // One at a time, so nobody feels the editor stop.
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      usePhotos.setState(({ photos }) => ({ photos: { ...photos, [address]: album } }));
    } catch {
      // The game says what is wrong with the file, when it plays.
    }
  }
}

let last: { project: Project; photos: Photos; drawn: Project } | undefined;
function drawn(): Project {
  const { project } = useStudio.getState();
  const { photos } = usePhotos.getState();
  if (last?.project === project && last.photos === photos) return last.drawn;
  const albums = Object.entries(project.library.models).flatMap(([who, file]) => (photos[linkTo(file)] ? [[who, photos[linkTo(file)]]] : []));
  last = { project, photos, drawn: { ...project, library: { ...project.library, people: { ...project.library.people, ...Object.fromEntries(albums) } } } };
  return last.drawn;
}
/** The story to draw pictures of: whoever has a 3D body shows up in it. */
export function useDrawn(): Project {
  useStudio((state) => state.project);
  usePhotos((state) => state.photos);
  return drawn();
}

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
