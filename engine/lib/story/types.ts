/**
 * A story is plain data: the editor writes it and the engine plays it.
 * Nothing in here can hold a function, so a story is always one JSON file.
 */

export type Condition =
  | { kind: "flag"; flag: string; is: boolean }
  | { kind: "friendship"; character: string; atLeast: number }
  | { kind: "money"; atLeast: number };

export interface Effects {
  /** Added to the player's money. Negative takes money away. */
  money?: number;
  flags?: Record<string, boolean>;
  /** Added to each friendship. */
  friendship?: Record<string, number>;
  /** A short message at the top of the screen. */
  notice?: string;
  /** Interrupts the story with a scene, once this many lines have gone by. */
  later?: { lines: number; scene: string };
}

export type SpriteMotion = "fade" | "bounce" | "shake";

export interface SceneCharacter {
  id: string;
  emotion?: string;
  motion?: SpriteMotion;
}

export interface Line {
  /** No speaker means the narrator. */
  speaker?: string;
  text: string;
  /** Changes the speaker's face from this line on. */
  emotion?: string;
  voice?: string;
  sound?: string;
  /** Changes the background from this line on. */
  background?: string;
  shake?: boolean;
  /** The line is skipped when this is false. */
  if?: Condition;
}

export interface Choice {
  text: string;
  /** The scene that follows. */
  to: string;
  effects?: Effects;
}

/** Where a scene without choices goes: the first branch whose condition holds. */
export interface Branch {
  if?: Condition;
  to: string;
}

export interface Ending {
  title: string;
  text?: string;
}

export interface Scene {
  /** What the editor calls it. The player never sees this. */
  name: string;
  /** Starts a chapter, and shows its title. */
  chapter?: string;
  background: string;
  /** Plays until another scene changes it. */
  music?: string;
  sound?: string;
  characters?: SceneCharacter[];
  /** Applied when the scene starts. */
  effects?: Effects;
  lines: Line[];
  choices?: Choice[];
  next?: Branch[];
  ending?: Ending;
  /** Where the editor draws the scene. */
  position?: { x: number; y: number };
}

export interface Story {
  format: 1;
  title: string;
  author?: string;
  start: string;
  scenes: Record<string, Scene>;
}

/** Everything the engine has to remember about one playthrough. */
export interface Progress {
  scene: string;
  line: number;
  chapter: string | null;
  music: string | null;
  money: number;
  flags: Record<string, boolean>;
  friendship: Record<string, number>;
  later: { lines: number; scene: string }[];
  /** Where to go back to after a scene that interrupted the story. */
  returnTo: string | null;
  ended: Ending | null;
}

/** What one step of the story asks the screen to announce. */
export interface Step {
  progress: Progress;
  notices: string[];
}
