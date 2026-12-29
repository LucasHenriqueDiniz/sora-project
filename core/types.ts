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
/** With none, people fade in, the same as `fade`. */
export const MOVES = ["fade", "slide", "bounce", "jump", "nod", "shake", "tremble", "sink", "cut"] as const;
export type Move = (typeof MOVES)[number];
export const TRANSITIONS = ["fade", "cut", "black"] as const;
export type Transition = (typeof TRANSITIONS)[number];
/** One picture of a place does for any hour. */
export const LIGHTS = ["morning", "sunset", "night", "dark", "memory"] as const;
export type Light = (typeof LIGHTS)[number];
export const WEATHERS = ["rain", "storm", "snow", "petals", "leaves", "fog", "fireflies"] as const;
export type Weather = (typeof WEATHERS)[number];

interface Common {
  /** The step is skipped when this does not hold. */
  if?: Condition;
}

export type Say = Common & { do: "say"; who?: string; face?: string; text: string; voice?: string };
/** A game in the middle of the story. `value` gets its result, and `options` go to the game. */
export type Play = Common & { do: "play"; game: string; value?: string; options?: Record<string, Value> };
/** Something for the player to write, such as their name. */
export type Ask = Common & { do: "ask"; name: string; text: string };
/** Where the story stops until the player does something. */
export type Stop = Say | Play | Ask;
export type Step =
  | Stop
  | (Common & { do: "place"; place: string; light?: Light; weather?: Weather; how?: Transition })
  | (Common & { do: "show"; who: string; face?: string; at?: Spot; move?: Move })
  | (Common & { do: "hide"; who: string })
  /** Gets close to someone. With no name, goes back. */
  | (Common & { do: "zoom"; who: string })
  /** From here on the lines are messages in this conversation. With no name, it closes. */
  | (Common & { do: "chat"; name: string; on?: "computer" })
  /** An empty name stops the music. One that loops never rests: rain, a crowd. */
  | (Common & { do: "music"; name: string; loop?: boolean })
  | (Common & { do: "sound"; name: string })
  | (Common & { do: "shake" })
  | (Common & { do: "flash" })
  | (Common & { do: "set"; name: string; how: "=" | "+" | "-"; value: Value })
  | (Common & { do: "notice"; text: string })
  /** Cuts into the story with a scene, once this many lines have gone by. With no lines, it calls that off. */
  | (Common & { do: "later"; lines?: number; scene: string })
  /** For whoever writes. The player never sees it. */
  | (Common & { do: "note"; text: string });

export interface Choice extends Common {
  text: string;
  to: string;
  /** A point on the picture of the place, in percent from its left and top. That is what makes a map. `who` is there. */
  spot?: { x: number; y: number; who?: string[] };
  /** What picking it does. Only steps with nothing to show: set, notice, sound, later, note. */
  steps: Step[];
}

/** Where a scene goes. The first one that holds wins. */
export interface Go extends Common {
  to: string;
}

/** Where a scene goes when nobody picks in time. */
export interface Late extends Go {
  seconds: number;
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
  /** Notes written above its name and, in the last scene of a script, after its end. */
  above?: string[];
  below?: string[];
  chapter?: string;
  /** When it is not the main one. */
  timeline?: string;
  steps: Step[];
  choices?: Choice[];
  late?: Late;
  go?: Go[];
  ending?: Ending;
}

export interface Person {
  name: string;
  color?: string;
  /** The player. Their messages go on the other side of a chat. */
  you?: boolean;
  /** Who they are, for the notes the player can open. */
  about?: string;
}

export const SHOWS = ["money", "friend", "number", "bar", "item", "date"] as const;
export type Show = (typeof SHOWS)[number];

export interface ValueInfo {
  start: Value;
  label?: string;
  /** Goes before the number: ¥, $... */
  unit?: string;
  /** How the player sees it. Without this it stays hidden. An item shows up once it is true, or more than zero. */
  show?: Show;
  /** For an item: what it says when the player looks at it. */
  about?: string;
  /** For a friend: whose picture goes next to it. */
  who?: string;
  /** For a bar: where it is full. It never goes past this, nor below zero. */
  max?: number;
  /** For a date: the day it is at the start, as `2026-07-30`. Each one more is a day later. */
  from?: string;
  /** Stays on the screen during the story, and not only in the menu. */
  always?: boolean;
  /** Survives the end of the story, for what only a second time through can open. */
  keep?: boolean;
}

/** `story.json`: everything that is not a scene. */
export interface Settings {
  title: string;
  author?: string;
  /** The language of the story, such as `pt`. The buttons of the game follow it. */
  language?: string;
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
  /** What some words mean. In a line, the player can tap them to know. */
  words?: Record<string, string>;
  /**
   * What each thing that still has to be made should be, for whoever makes it.
   * By the path the file will have, without its ending: `places/street`, `people/rin`, `people/rin/happy`.
   */
  wanted?: Record<string, string>;
  /** Listed on the title screen. */
  credits?: { what: string; who: string }[];
}

export interface Story extends Settings {
  scenes: Record<string, Scene>;
}

/** The art and sound of a story, by name. Each one is the path of a file in its folder. */
export interface Library {
  places: Record<string, string>;
  /** The faces of each person. */
  people: Record<string, Record<string, string>>;
  /** Whoever has a 3D body, which makes every face by itself. */
  models: Record<string, string>;
  /** The same face with the mouth open and with the eyes closed, by the path of the face. */
  moving: Record<string, { talk?: string; blink?: string }>;
  items: Record<string, string>;
  games: Record<string, string>;
  /** An opening, a scene in motion. The script plays one the way it plays a game. */
  videos: Record<string, string>;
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

/** With nobody, it is a note in the middle: a date, someone who left. */
export interface Message {
  who?: string;
  text: string;
  /** The player sent it, by picking it. */
  you?: boolean;
}

/** What is on screen behind the words. */
export interface Stage {
  place: string | null;
  light?: Light;
  weather?: Weather;
  how?: Transition;
  people: Actor[];
  /** What the player feels, while they are not in the picture. It shows next to their words. */
  player?: Actor;
  /** Who the picture is close to. */
  zoom?: string;
  chat?: { name: string; on?: "computer"; lines: Message[] };
}

/** Everything the engine has to remember about one playthrough. */
export interface Progress {
  scene: string;
  /** The step the story stopped at, or one past the last when nothing is left but the choices. */
  step: number;
  chapter: string | null;
  timeline?: string;
  music: string | null;
  /** The music goes on for as long as the story does not change it. */
  loop?: boolean;
  stage: Stage;
  values: Record<string, Value>;
  /** Every conversation so far, to open again where it stopped. */
  chats?: Record<string, Message[]>;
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
  /** The script asks for this music here, even when it is the one already on. */
  | { do: "music"; name: string }
  | { do: "sound"; name: string }
  | { do: "shake" }
  | { do: "flash" }
  | { do: "notice"; text: string };

export interface Turn {
  progress: Progress;
  cues: Cue[];
}
