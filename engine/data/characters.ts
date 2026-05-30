import { Character } from "../lib/types/game";

export const characters: Record<string, Character> = {
  protagonist: {
    id: "protagonist",
    name: "Protagonist",
    defaultEmotion: "neutral",
    emotions: {
      neutral: {
        id: "neutral",
        image: require("@/assets/characters/protagonist/Rin_Casual_Frown.png"),
      },
      happy: {
        id: "happy",
        image: require("@/assets/characters/protagonist/Rin_Casual_OpenSmile_Blush.png"),
      },
      sad: {
        id: "sad",
        image: require("@/assets/characters/protagonist/sad_placeholder.png"),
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
        image: require("@/assets/characters/friend/Aiko_WinterUni_Frown.png"),
      },
      happy: {
        id: "happy",
        image: require("@/assets/characters/friend/Aiko_WinterUni_Smile.png"),
      },
      sad: {
        id: "sad",
        image: require("@/assets/characters/friend/sad_placeholder.png"),
      },
      angry: {
        id: "angry",
        image: require("@/assets/characters/friend/Aiko_WinterUni_Angry.png"),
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
        image: require("@/assets/characters/friend2/Hana_casual_neutral.png"),
      },
      happy: {
        id: "happy",
        image: require("@/assets/characters/friend2/Hana_casual_smile.png"),
      },
      angry: {
        id: "angry",
        image: require("@/assets/characters/friend2/Hana_casual_Upset.png"),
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
        image: require("@/assets/characters/cat/cat-neutral.png"),
      },
      happy: {
        id: "happy",
        image: require("@/assets/characters/cat/cat-happy.webp"),
      },
      box: {
        id: "box",
        image: require("@/assets/characters/cat/cat-in-box.png"),
      },
    },
  },
};
