import { findFace, moodOf, MOODS } from "@core/moods.ts";
import { humanize } from "@core/script.ts";
import { faceUrl, library } from "./art";

/** A face for each feeling, for the buttons of the editor. In the game it is the person who shows it. */
export const ICONS: Record<string, string> = {
  neutral: "🙂",
  happy: "😊",
  laughing: "😄",
  excited: "🤩",
  love: "🥰",
  shy: "😳",
  smug: "😏",
  sad: "😢",
  crying: "😭",
  worried: "😟",
  scared: "😨",
  surprised: "😮",
  angry: "😠",
  confused: "😕",
  thinking: "🤔",
  bored: "😑",
  sleepy: "😴",
  pain: "😣",
};

export interface Feeling {
  /** The word that goes in the script. */
  face: string;
  label: string;
  icon?: string;
  /** Their own picture of it, when there is one. */
  url?: string;
}

/** Everything someone can feel: what the engine knows how to show, and whatever else they have a picture of. */
export function feelingsOf(who: string): Feeling[] {
  const faces = library().people[who];
  const known = Object.keys(MOODS).map((mood): Feeling => {
    const own = findFace(faces, mood);
    return { face: own ?? mood, label: humanize(own ?? mood), icon: ICONS[mood], ...(own && { url: faceUrl(who, own) }) };
  });
  const others = Object.keys(faces ?? {}).filter((face) => !known.some((one) => one.face === face));
  return [...known, ...others.map((face): Feeling => ({ face, label: humanize(face), url: faceUrl(who, face) }))];
}

/** `smiling` and `happy` are the same button. */
export const sameFeeling = (one: string | undefined, other: string | undefined) => (one ?? "neutral") === (other ?? "neutral") || (moodOf(one) !== undefined && moodOf(one) === moodOf(other));
