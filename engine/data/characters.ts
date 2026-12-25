import { Character } from "../lib/types/game";

export const characters: Record<string, Character> = {
  protagonist: {
    id: "protagonist",
    name: "Protagonist",
    defaultEmotion: "neutral",
    emotions: {
      neutral: {
        id: "neutral",
        image: require("@/assets/characters/protagonist/neutral.webp"),
      },
      happy: {
        id: "happy",
        image: require("@/assets/characters/protagonist/happy.webp"),
      },
      sad: {
        id: "sad",
        image: require("@/assets/characters/protagonist/sad.webp"),
      },
    },
  },
  friend1: {
    id: "friend1",
    name: "Friend 1",
    defaultEmotion: "neutral",
    emotions: {
      neutral: {
        id: "neutral",
        image: require("@/assets/characters/friend/neutral.webp"),
      },
      happy: {
        id: "happy",
        image: require("@/assets/characters/friend/happy.webp"),
      },
      sad: {
        id: "sad",
        image: require("@/assets/characters/friend/sad.webp"),
      },
      angry: {
        id: "angry",
        image: require("@/assets/characters/friend/angry.webp"),
      },
    },
  },
  friend2: {
    id: "friend2",
    name: "Friend 2",
    defaultEmotion: "neutral",
    emotions: {
      neutral: {
        id: "neutral",
        image: require("@/assets/characters/friend2/neutral.webp"),
      },
      happy: {
        id: "happy",
        image: require("@/assets/characters/friend2/happy.webp"),
      },
      angry: {
        id: "angry",
        image: require("@/assets/characters/friend2/angry.webp"),
      },
    },
  },
  cat: {
    id: "cat",
    name: "Cat",
    defaultEmotion: "neutral",
    emotions: {
      neutral: {
        id: "neutral",
        image: require("@/assets/characters/cat/neutral.webp"),
      },
      happy: {
        id: "happy",
        image: require("@/assets/characters/cat/happy.webp"),
      },
      box: {
        id: "box",
        image: require("@/assets/characters/cat/box.webp"),
      },
    },
  },
};
