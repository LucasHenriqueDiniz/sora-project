import { Asset } from "expo-asset";
import { useEffect, useState } from "react";
import { Image, type ImageSourcePropType } from "react-native";
import { facePath } from "@core/project.ts";
import { exits } from "@core/check.ts";
import type { Library, Story } from "@core/types.ts";

/**
 * The story being played and its files. They come packed inside the app, or from the
 * editor, which leaves the story and the address of each file before it opens the engine.
 */
export interface Bundle {
  story: Story;
  library: Library;
  /** By path inside the story: a packed file, or an address. */
  files: Record<string, number | string>;
}

const sizes = new Map<number | string, { width: number; height: number }>();

export const source = (file: number | string): ImageSourcePropType => (typeof file === "string" ? { uri: file } : file);

export const placeFile = ({ library, files }: Bundle, place: string | null | undefined): number | string | undefined => (place ? files[library.places[place]] : undefined);

export const faceFile = ({ library, files }: Bundle, who: string, face?: string): number | string | undefined => files[facePath(library, who, face) ?? ""];

/** Every picture a scene uses. */
function pictures(bundle: Bundle, id: string): (number | string)[] {
  const scene = bundle.story.scenes[id];
  if (!scene) return [];
  const found = scene.steps.flatMap((step) => {
    if (step.do === "place") return [placeFile(bundle, step.place)];
    if (step.do === "show" || (step.do === "say" && step.who)) return [faceFile(bundle, step.who!, step.face)];
    return [];
  });
  return [...new Set(found)].filter((file): file is number | string => file !== undefined);
}

/** Fetches a scene and the ones that can follow it, so none opens with holes in it. */
export function prepare(bundle: Bundle, id: string) {
  const scene = bundle.story.scenes[id];
  if (scene) [id, ...exits(scene)].forEach((one) => pictures(bundle, one).forEach(load));
}

export async function load(file: number | string): Promise<void> {
  try {
    if (typeof file === "number") await Asset.loadAsync(file);
    else await Promise.all([Image.prefetch(file), measure(file)]);
  } catch {
    // It shows up late, or not at all. The story goes on.
  }
}

function known(file: number | string) {
  if (typeof file === "string") return sizes.get(file);
  const { width, height } = Asset.fromModule(file);
  return width && height ? { width, height } : undefined;
}

const measure = (file: string) =>
  new Promise<{ width: number; height: number }>((resolve, reject) =>
    Image.getSize(
      file,
      (width, height) => {
        sizes.set(file, { width, height });
        resolve({ width, height });
      },
      reject
    )
  );

/** The size of a picture, once it is known. */
export function useSize(file: number | string | undefined) {
  const [, again] = useState(0);
  const size = file === undefined ? undefined : known(file);
  useEffect(() => {
    if (size || typeof file !== "string") return;
    let here = true;
    measure(file).then(
      () => here && again((count) => count + 1),
      () => {}
    );
    return () => {
      here = false;
    };
  }, [file, size]);
  return size;
}
