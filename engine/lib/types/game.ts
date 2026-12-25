import { AVPlaybackSource } from "expo-av";

// Types for characters
export interface CharacterEmotion {
  id: string;
  image: number; // Path to image asset
}

export interface Character {
  id: string;
  name: string;
  emotions: Record<string, CharacterEmotion>;
  defaultEmotion: string;
}

// Types for scenes
export type TextEffectType = "shake" | "glow" | "rainbow" | "bounce" | "pulse" | "fadeIn" | "fadeOut" | "swing";

export interface TextEffect {
  type: TextEffectType;
  color?: string;
  intensity?: number;
}

export interface CharacterEffect {
  animation: "bounce" | "shake" | "fadeIn" | "fadeOut" | "swing" | "pulse";
  duration?: number;
  intensity?: number;
}

export interface SceneCharacter {
  characterId: string;
  emotion?: string;
  effects?: CharacterEffect;
}

export interface Choice {
  text: string;
  nextSceneId: string;
  onSelect?: () => void;
}

export interface DialogLine {
  characterId: string;
  text: string;
  voiceover?: number;
  playSoundOnStart?: number;
  effects?: {
    animation: TextEffectType;
    duration: number;
  };
  onFinish?: () => void;
}

export interface SceneRequirement {
  type: "flag" | "relationship" | "item" | "money";
  target: string;
  value: number | boolean;
  operator?: ">" | "<" | ">=" | "<=" | "==" | "!=";
}

export interface Scene {
  id: string;
  sceneBackground: any;
  playSoundOnStart?: number;
  playSoundOnEnd?: number;
  backgroundMusic?: number;
  characters?: SceneCharacter[];
  dialog?: DialogLine[];
  choices?: Choice[];
  sceneEffect?: {
    transition?: string;
    filter?: string;
  };
  requirements?: SceneRequirement[];
  onSceneStart?: () => void;
  onSceneFinish?: () => void;
}

export interface Phase {
  id: string;
  title: string;
  backgroundMusic?: number;
  scenes: Record<string, Scene>;
  initialSceneId: string;
}

export type GameFlags = {
  savedCat: boolean;
  ateLunch: "milkshake" | "eggs" | null;
  stomachAcheTimer?: number;
  stomachAchePending?: boolean;
  dialogCountdown?: number;
  hadStomachAche?: boolean;
  catJumpscareStart?: boolean;
};

export type CharacterAffection = {
  friend1: number;
  friend2: number;
};

export interface UniversalScene {
  id: string;
  trigger: (flags: GameFlags) => boolean;
  scene: Scene;
  onUniversalSceneFinish?: () => void;
}
