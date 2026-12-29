import type { Library, Move } from "./types.ts";

/**
 * The feelings a script can name. Someone with a picture for one shows the picture. With
 * only their usual picture, a mark and a movement say it. A 3D body makes the face itself.
 * So the same line works from the first draft to the last drawing.
 */

interface Mood {
  /** What pops up next to the head, as in a comic. */
  mark?: string;
  move?: Move;
  /** The faces every VRM model knows how to make, and how much of each. */
  face: Partial<Record<"happy" | "angry" | "sad" | "relaxed" | "surprised", number>>;
  /** Other ways to say it, in English, Portuguese and Spanish. */
  words: string;
}

export const MOODS: Record<string, Mood> = {
  neutral: { face: {}, words: "normal calm default serious neutro neutra calmo calma serio seria" },
  happy: { mark: "🎵", move: "bounce", face: { happy: 1 }, words: "smile smiling glad cheerful joy joyful content feliz alegre contente sorrindo sorriso contento contenta sonriendo" },
  laughing: { mark: "🎶", move: "bounce", face: { happy: 1 }, words: "laugh laughs amused rindo riso risada riendo risa" },
  excited: { mark: "✨", move: "jump", face: { happy: 0.8, surprised: 0.3 }, words: "thrilled proud amazed animado animada empolgado empolgada orgulhoso orgulhosa emocionado emocionada orgulloso orgullosa" },
  love: { mark: "💗", move: "bounce", face: { relaxed: 1, happy: 0.4 }, words: "inlove loving heart apaixonado apaixonada amor enamorado enamorada" },
  shy: { mark: "///", move: "sink", face: { relaxed: 0.6, sad: 0.2 }, words: "embarrassed blush blushing flustered timido timida envergonhado envergonhada corado corada vergonha avergonzado avergonzada" },
  smug: { mark: "✨", move: "nod", face: { relaxed: 0.7 }, words: "sly wink confident teasing convencido convencida malicioso maliciosa piscando picaro picara" },
  sad: { mark: "💧", move: "sink", face: { sad: 1 }, words: "upset down disappointed hurt triste magoado magoada decepcionado decepcionada chateado chateada" },
  crying: { mark: "💧💧", move: "tremble", face: { sad: 1 }, words: "cry tears chorando choro llorando" },
  worried: { mark: "💦", move: "sink", face: { sad: 0.6 }, words: "nervous anxious concerned preocupado preocupada nervoso nervosa ansioso ansiosa nervioso nerviosa" },
  scared: { mark: "❗💦", move: "tremble", face: { surprised: 0.7, sad: 0.5 }, words: "afraid fear terrified horrified assustado assustada medo apavorado apavorada asustado asustada" },
  surprised: { mark: "❗", move: "jump", face: { surprised: 1 }, words: "surprise shocked shock surpreso surpresa chocado chocada sorprendido sorprendida" },
  angry: { mark: "💢", move: "shake", face: { angry: 1 }, words: "mad furious annoyed anger bravo brava irritado irritada furioso furiosa raiva enojado enojada enfadado enfadada" },
  confused: { mark: "❓", move: "nod", face: { surprised: 0.3, sad: 0.2 }, words: "puzzled curious doubt confuso confusa duvida curioso curiosa confundido confundida" },
  thinking: { mark: "💭", face: { relaxed: 0.2 }, words: "think thoughtful pensive pensando pensativo pensativa" },
  bored: { mark: "...", move: "sink", face: { sad: 0.2, relaxed: 0.3 }, words: "unimpressed deadpan awkward entediado entediada sem-graca aburrido aburrida" },
  sleepy: { mark: "💤", move: "sink", face: { relaxed: 1 }, words: "tired asleep sleeping sono sonolento sonolenta cansado cansada dormindo dormido dormida" },
  pain: { mark: "💥", move: "shake", face: { angry: 0.4, sad: 0.7 }, words: "ouch injured wounded dor ferido ferida machucado machucada dolor herido herida" },
};

const known = new Map<string, string>();
for (const [mood, { words }] of Object.entries(MOODS)) for (const word of [mood, ...words.split(" ")]) if (!known.has(word)) known.set(word, mood);

/** `smiling` and `feliz` are both `happy`. */
export const moodOf = (word: string | undefined): string | undefined => (word === undefined ? undefined : known.get(word.toLowerCase()));
export const MOOD_WORDS = [...known.keys()];

/** The picture that shows a face: the one with its name, or with another word for the same feeling. */
export function findFace(faces: Record<string, string> | undefined, face: string | undefined): string | undefined {
  if (!faces || face === undefined) return;
  if (Object.hasOwn(faces, face)) return face;
  const mood = moodOf(face);
  return mood && Object.keys(faces).find((one) => moodOf(one) === mood);
}

/** The mark of a feeling. */
export const signOf = (face: string | undefined): string | undefined => MOODS[moodOf(face) ?? ""]?.mark;

/** The mark that says what the picture of someone does not. */
export const markOf = ({ people, models }: Library, who: string, face: string | undefined): string | undefined => (models[who] || findFace(people[who], face) ? undefined : signOf(face));

/** How someone moves when they start to feel like this, when no picture of it is there to show it. */
export const moveOf = ({ people, models }: Library, who: string, face: string | undefined): Move | undefined =>
  models[who] || findFace(people[who], face) ? undefined : MOODS[moodOf(face) ?? ""]?.move;
