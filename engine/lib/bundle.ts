import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system";
import { useEffect, useState } from "react";
import { Image, Platform, type ImageSourcePropType } from "react-native";
import { facePath } from "@core/project.ts";
import { exits } from "@core/check.ts";
import { FILE, GAME, TYPES, type At } from "@core/export.ts";
import type { Library, Story } from "@core/types.ts";
import { getBody } from "./body";

/**
 * The story being played and its files. They come packed inside the app, or from the
 * editor, which leaves the story and the address of each file before it opens the engine.
 */
export interface Bundle {
  story: Story;
  library: Library;
  /** By path inside the story: a packed file, or an address. */
  files: Record<string, number | string>;
  /** Opens at one line, for whoever wants to look at it. */
  at?: At;
}

/** The story of an exported game, which comes inside its page. */
export function readGame(): Bundle | null {
  const text = Platform.OS === "web" ? document.getElementById(GAME)?.textContent : null;
  if (!text) return null;
  const files: Record<string, string> = {};
  document.querySelectorAll(`[${FILE}]`).forEach((element) => {
    let address: string | undefined;
    // A long game has hundreds of megabytes in here, so nothing opens before its time.
    const get = () => {
      address ??= toAddress(element.textContent!);
      element.remove();
      return address;
    };
    Object.defineProperty(files, element.getAttribute(FILE)!, { enumerable: true, get });
  });
  return { ...(JSON.parse(text) as Omit<Bundle, "files">), files };
}

/** A short address instead of the whole picture, which would be copied around on every use. */
function toAddress(data: string): string {
  const [head, letters] = data.split(",");
  const inside = atob(letters);
  const bytes = new Uint8Array(inside.length);
  for (let at = 0; at < inside.length; at++) bytes[at] = inside.charCodeAt(at);
  return URL.createObjectURL(new Blob([bytes], { type: /^data:(.*?);/.exec(head)?.[1] }));
}

const sizes = new Map<number | string, { width: number; height: number }>();

export const source = (file: number | string): ImageSourcePropType => (typeof file === "string" ? { uri: file } : file);

export const placeFile = ({ library, files }: Bundle, place: string | null | undefined): number | string | undefined => (place ? files[library.places[place]] : undefined);

export const faceFile = ({ library, files }: Bundle, who: string, face?: string): number | string | undefined => files[facePath(library, who, face) ?? ""];

/** In a browser, a packed file has an address too. */
const open = (file: number | string) => (Platform.OS === "web" && typeof file === "number" ? Asset.fromModule(file).uri : file);

/** The 3D body of someone, where the engine can show one. */
export const modelFile = ({ library, files }: Bundle, who: string): string | undefined => {
  const file = files[library.models[who]];
  return Platform.OS === "web" && file !== undefined ? String(open(file)) : undefined;
};

/** What a game is made of: its page as text, and pictures and sounds that travel inside it. */
export async function readText(packed: number | string): Promise<string> {
  const file = open(packed);
  if (typeof file === "string") return (await fetch(file)).text();
  return FileSystem.readAsStringAsync(await local(file));
}
export async function readData(packed: number | string): Promise<string> {
  const file = open(packed);
  if (typeof file === "string") {
    const blob = await (await fetch(file)).blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }
  const { type } = Asset.fromModule(file);
  let address = await local(file);
  // An Android app has its pictures inside itself, with a name and no address. Only a copy can be read.
  if (!address.includes(":")) {
    const copy = `${FileSystem.cacheDirectory}${address}`;
    await FileSystem.copyAsync({ from: address, to: copy });
    address = copy;
  }
  return `data:${TYPES[type]};base64,${await FileSystem.readAsStringAsync(address, { encoding: "base64" })}`;
}
const local = async (file: number) => (await Asset.fromModule(file).downloadAsync()).localUri!;

/** Every picture a scene uses. */
function pictures(bundle: Bundle, id: string): (number | string)[] {
  const scene = bundle.story.scenes[id];
  if (!scene) return [];
  const { library, files } = bundle;
  const found = scene.steps.flatMap((step) => {
    if (step.do === "place") return [placeFile(bundle, step.place)];
    if (step.do !== "show" && (step.do !== "say" || !step.who)) return [];
    const path = facePath(library, step.who!, step.face) ?? "";
    return [path, library.moving[path]?.talk, library.moving[path]?.blink].map((one) => files[one ?? ""]);
  });
  return [...new Set(found)].filter((file): file is number | string => file !== undefined);
}

/** Fetches a scene and the ones that can follow it, so none opens with holes in it. */
export function prepare(bundle: Bundle, id: string) {
  const scene = bundle.story.scenes[id];
  if (!scene) return;
  for (const one of [id, ...exits(scene)]) {
    pictures(bundle, one).forEach(load);
    for (const step of bundle.story.scenes[one]?.steps ?? []) {
      const model = step.do === "show" ? modelFile(bundle, step.who) : undefined;
      if (model) getBody(model).catch(() => {});
    }
  }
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
