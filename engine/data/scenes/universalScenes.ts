import { UniversalScene } from "../../lib/types/game";
import { backgrounds } from "../backgrounds";
import { soundEffects, voices } from "../sounds";
import { useGameStore } from "@/lib/stores/gameStore";
import { useEventStore } from "@/lib/stores/eventStore";
import { soundManager } from "@/lib/soundManager";

export const universalScenes: UniversalScene[] = [
  {
    id: "stomach_ache",
    trigger: (flags) => {
      console.log("Checking stomach ache trigger:", flags);
      return flags.stomachAchePending === true && !flags.hadStomachAche;
    },
    onUniversalSceneFinish: () => {
      console.log("Stomach ache scene finished");
      const gameStore = useGameStore.getState();
      gameStore.setFlag("stomachAchePending", false);
      gameStore.setFlag("hadStomachAche", true);
    },
    scene: {
      id: "stomach_ache_scene",
      sceneBackground: backgrounds.cafe,
      characters: [
        {
          characterId: "protagonist",
          emotion: "sad",
        },
        {
          characterId: "friend1",
          emotion: "neutral",
        },
        {
          characterId: "friend2",
          emotion: "neutral",
        },
      ],
      dialog: [
        {
          characterId: "protagonist",
          text: "Ugh... my stomach...",
        },
        {
          characterId: "friend1",
          text: "Are you okay? You look pale...",
          voiceover: voices.aiko_what,
        },
        {
          characterId: "friend2",
          text: "Maybe you should go to the nurse's office?",
          voiceover: voices.aiko_actually,
        },
        {
          characterId: "protagonist",
          text: "No, I... I need to find a bathroom!",
          effects: {
            animation: "shake",
            duration: 500,
          },
          onFinish: () => {
            // Mudar para o background do banheiro
            useGameStore.getState().setSceneBackground(backgrounds.school);
            soundManager.playSound(soundEffects.door_close);
          },
        },
        {
          characterId: "protagonist",
          text: "Made it to the bathroom!",
        },
        {
          characterId: "narrator",
          text: "*Embarrassing sounds*",
          playSoundOnStart: soundEffects.fart,
        },
        {
          characterId: "protagonist",
          text: "That was close...",
        },
        {
          characterId: "friend1",
          text: "You're okay, right?",
          onFinish: () => {
            // Voltar para o background original
            useGameStore.getState().setSceneBackground(backgrounds.cafe);
          },
        },
      ],
    },
  },
  {
    id: "cat_jumpscare",
    trigger: (flags) => flags.catJumpscareStart === true,
    scene: {
      id: "cat_jumpscare_scene",
      sceneBackground: backgrounds.funeral_blank,
      characters: [
        {
          characterId: "cat",
          emotion: "neutral",
        },
      ],
      dialog: [
        {
          characterId: "narrator",
          text: "A cat jumpscare!",
          playSoundOnStart: soundEffects.fart,
        },
        {
          characterId: "cat",
          text: "MUAAAAAAAAAAAAAAAAAAAAAAAHAHAH! JUMPSCARE UNIVERSAL!",
          playSoundOnStart: soundEffects.school_bell,
          voiceover: voices.aiko_laugh,
          onFinish: () => {
            useGameStore.getState().setFlag("catJumpscareStart", false);
          },
        },
      ],
    },
  },
];
