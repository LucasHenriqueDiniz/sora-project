/**
 * What a story is, once read. A story on disk is a folder: `story.json`, scripts in
 * `scenes/`, and the art and sound next to them. See docs/SCRIPT.md for the script.
 */

export type Value = number | boolean | string;
export type Compare = "==" | "!=" | ">" | ">=" | "<" | "<=";

/** One test on a value. A list of them holds when all of them do. */
export interface Test {
  name: string;
  is: Compare;
  value: Value;
}
export type Condition = Test[];

export const SPOTS = ["far-left", "left", "center", "right", "far-right"] as const;
export type Spot = (typeof SPOTS)[number];
export const MOVES = ["fade", "bounce", "shake", "slide", "cut"] as const;
export type Move = (typeof MOVES)[number];
export const TRANSITIONS = ["fade", "cut", "black"] as const;
export type Transition = (typeof TRANSITIONS)[number];

interface Common {
  /** The step is skipped when this does not hold. */
  if?: Condition;
}

export type Say = Common & { do: "say"; who?: string; face?: string; text: string; voice?: string };
export type Step =
  | Say
  | (Common & { do: "place"; place: string; with?: Transition })
  | (Common & { do: "show"; who: string; face?: string; at?: Spot; move?: Move })
  | (Common & { do: "hide"; who: string })
  /** An empty name stops the music. */
  | (Common & { do: "music"; name: string })
  | (Common & { do: "sound"; name: string })
  | (Common & { do: "shake" })
  | (Common & { do: "flash" })
  | (Common & { do: "set"; name: string; how: "=" | "+" | "-"; value: Value })
  | (Common & { do: "notice"; text: string })
  /** Cuts into the story with a scene, once this many lines have gone by. */
  | (Common & { do: "later"; lines: number; scene: string })
  /** For whoever writes. The player never sees it. */
  | (Common & { do: "note"; text: string });

export interface Choice extends Common {
  text: string;
  to: string;
  /** What picking it does. Only steps with nothing to show: set, notice, sound, later, note. */
  steps: Step[];
}

/** Where a scene goes. The first one that holds wins. */
export interface Go extends Common {
  to: string;
}

export interface Ending {
  title: string;
  text?: string;
}

/**
 * A straight run of steps. The story only branches where a scene ends, so every
 * picture of it can be drawn without playing.
 */
export interface Scene {
  name: string;
  /** The script it lives in: `01-morning` is `scenes/01-morning.vn`. */
  file: string;
  chapter?: string;
  steps: Step[];
  choices?: Choice[];
  go?: Go[];
  ending?: Ending;
}

export interface Person {
  name: string;
  color?: string;
}

export interface ValueInfo {
  start: Value;
  label?: string;
  /** Goes before the number: ¥, $... */
  unit?: string;
  /** How the player sees it. Without this it stays hidden. */
  show?: "money" | "friend" | "number";
  /** For a friend: whose picture goes next to it. */
  who?: string;
}

/** `story.json`: everything that is not a scene. */
export interface Settings {
  title: string;
  author?: string;
  /** The first scene. */
  start: string;
  /** The place behind the title screen. */
  cover?: string;
  /** The part of the cover a narrow screen keeps in view, from 0 (left) to 1 (right). */
  coverFocus?: number;
  /** Music of the title screen. */
  theme?: string;
  people: Record<string, Person>;
  values: Record<string, ValueInfo>;
  /** Listed on the title screen. */
  credits?: { what: string; who: string }[];
}

export interface Story extends Settings {
  scenes: Record<string, Scene>;
}

/** The art and sound of a story, by name. Each one is the path of a file in its folder. */
export interface Library {
  places: Record<string, string>;
  people: Record<string, Record<string, string>>;
  music: Record<string, string>;
  sounds: Record<string, string>;
  voices: Record<string, string>;
}

export interface Problem {
  /** `error` stops the story from being right. `warning` is worth a look. */
  level: "error" | "warning";
  message: string;
  file: string;
  line: number;
  scene?: string;
}

/** The line each part of a scene was read from. */
export interface Marks {
  scene: number;
  steps: number[];
  choices: number[];
  go: number[];
}

export interface Actor {
  who: string;
  face?: string;
  at?: Spot;
}

/** What is on screen behind the words. */
export interface Stage {
  place: string | null;
  with?: Transition;
  people: Actor[];
}

/** Everything the engine has to remember about one playthrough. */
export interface Progress {
  scene: string;
  /** The step on screen: a line, or the last step of a scene with no lines. */
  step: number;
  chapter: string | null;
  music: string | null;
  stage: Stage;
  values: Record<string, Value>;
  later: { lines: number; scene: string }[];
  /** Where to go back to after a scene that cut in. */
  returnTo: string | null;
  ended: Ending | null;
}

/** Something that happens once, on the way to the next line. */
export type Cue =
  /** A scene was entered. Silent ones go by without stopping. */
  | { do: "enter"; scene: string }
  | { do: "move"; who: string; move: Move }
  | { do: "sound"; name: string }
  | { do: "shake" }
  | { do: "flash" }
  | { do: "notice"; text: string };

export interface Turn {
  progress: Progress;
  cues: Cue[];
}
