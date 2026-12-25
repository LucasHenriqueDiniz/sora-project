import { Phase } from "../../lib/types/game";
import { backgrounds } from "../backgrounds";
import { musics, soundEffects, voices } from "../sounds";
import { useResourceStore } from "@/lib/stores/resourceStore";
import { useGameStore } from "@/lib/stores/gameStore";
import { useFlagStore } from "@/lib/stores/flagStore";
import { useToastStore } from "@/app/components/Toast";

export const phase1: Phase = {
  id: "phase1",
  title: "Chapter 1: Morning Journey",
  backgroundMusic: musics.main_theme,
  initialSceneId: "morning_start",
  scenes: {
    morning_start: {
      id: "morning_start",
      sceneBackground: backgrounds.street,
      playSoundOnStart: soundEffects.morning_ambience,
      dialog: [
        {
          characterId: "narrator",
          text: "It's a beautiful morning as you head to school...",
        },
        {
          characterId: "protagonist",
          text: "I hope today will be a good day.",
        },
      ],
      onSceneFinish: () => {
        useGameStore.getState().goToNextScene("money_scene");
      },
    },

    money_scene: {
      id: "money_scene",
      sceneBackground: backgrounds.street,
      playSoundOnStart: soundEffects.morning_ambience,
      dialog: [
        {
          characterId: "narrator",
          text: "Something catches your eye on the ground...",
        },
        {
          characterId: "narrator",
          text: "It's a ¥1000 bill! Someone must have dropped it.",
        },
      ],
      choices: [
        {
          text: "Take the money",
          nextSceneId: "take_money_scene",
          onSelect: () => {
            useResourceStore.getState().addMoney(1000);
            useToastStore.getState().addMessage("Gained ¥1000!", "success");
            useFlagStore.getState().setFlag("tookMoney", true);
          },
        },
        {
          text: "Leave it there",
          nextSceneId: "leave_money_scene",
          onSelect: () => {
            useToastStore.getState().addMessage("You decided to be honest", "info");
            useFlagStore.getState().setFlag("tookMoney", false);
          },
        },
      ],
    },

    take_money_scene: {
      id: "take_money_scene",
      sceneBackground: backgrounds.street,
      playSoundOnStart: soundEffects.coins_falling_on_counter,
      dialog: [
        {
          characterId: "protagonist",
          text: "Well... finder's keepers!",
        },
        {
          characterId: "narrator",
          text: "You put the money in your pocket, feeling a bit guilty.",
        },
      ],
      onSceneFinish: () => {
        useGameStore.getState().goToNextScene("cat_scene");
      },
    },

    leave_money_scene: {
      id: "leave_money_scene",
      sceneBackground: backgrounds.street,
      dialog: [
        {
          characterId: "protagonist",
          text: "Someone might really need this money...",
          onFinish: () => {
            useGameStore.getState().setFlag("catJumpscareStart", true);
          },
        },
        {
          characterId: "narrator",
          text: "You leave the money where you found it, feeling good about your decision.",
        },
      ],
      onSceneFinish: () => {
        useGameStore.getState().goToNextScene("cat_scene");
      },
    },

    cat_scene: {
      id: "cat_scene",
      sceneBackground: backgrounds.street,
      characters: [
        {
          characterId: "cat",
          emotion: "box",
          effects: {
            animation: "fadeIn",
            duration: 1000,
          },
        },
      ],
      dialog: [
        {
          characterId: "narrator",
          text: "As you continue walking, you hear a soft meow...",
        },
        {
          characterId: "cat",
          text: "AAAAAAAAAAAAAAAAAAAAAAAAAAA!",
        },
        {
          characterId: "narrator",
          text: "A small cat is sitting in a cardboard box, looking hungry.",
        },
        {
          characterId: "cat",
          text: "AAAAAAAAAAAAAAAAAAAAAAAAAAA!",
        },
      ],
      choices: [
        {
          text: "Help the cat",
          nextSceneId: "help_cat",
          onSelect: () => {
            useGameStore.getState().setFlag("savedCat", true);
            useFlagStore.getState().changeRelationship("cat", 50);
            useToastStore.getState().addMessage("The cat seems grateful!", "success");
          },
        },
        {
          text: "Ignore and continue to school",
          nextSceneId: "school_entrance",
          onSelect: () => {
            useToastStore.getState().addMessage("You left the cat behind", "info");
          },
        },
      ],
    },

    help_cat: {
      id: "help_cat",
      sceneBackground: backgrounds.street,
      characters: [
        {
          characterId: "cat",
          emotion: "happy",
          effects: {
            animation: "bounce",
            duration: 500,
          },
        },
      ],
      dialog: [
        {
          characterId: "protagonist",
          text: "Here kitty... I have some food for you.",
        },
        {
          characterId: "narrator",
          text: "The cat happily accepts your offering.",
        },
        {
          characterId: "cat",
          text: "Meow! (Thank you!)",
        },
      ],
      onSceneFinish: () => {
        useGameStore.getState().goToNextScene("school_entrance");
      },
    },

    school_entrance: {
      id: "school_entrance",
      sceneBackground: backgrounds.school,
      playSoundOnStart: soundEffects.school_bell,
      characters: [
        {
          characterId: "friend1",
          emotion: "neutral",
          effects: {
            animation: "fadeIn",
            duration: 500,
          },
        },
        {
          characterId: "friend2",
          emotion: "neutral",
          effects: {
            animation: "fadeIn",
            duration: 500,
          },
        },
      ],
      dialog: [
        {
          characterId: "narrator",
          text: "You arrive at school and see your friends at the entrance.",
        },
        {
          characterId: "friend1",
          text: "Hey! Good morning!",
        },
      ],
      choices: [
        {
          text: "Good morning!",
          nextSceneId: "friendly_response",
          onSelect: () => {
            useFlagStore.getState().changeRelationship("friend1", 10);
            useFlagStore.getState().changeRelationship("friend2", 10);
            useToastStore.getState().addMessage("Friends appreciated your greeting!", "success");
          },
        },
        {
          text: "Whatever... (be rude)",
          nextSceneId: "rude_response",
          onSelect: () => {
            useFlagStore.getState().changeRelationship("friend1", -20);
            useFlagStore.getState().changeRelationship("friend2", -20);
            useToastStore.getState().addMessage("Friends disliked your attitude", "error");
          },
        },
      ],
    },

    friendly_response: {
      id: "friendly_response",
      sceneBackground: backgrounds.school,
      characters: [
        {
          characterId: "friend1",
          emotion: "happy",
        },
        {
          characterId: "friend2",
          emotion: "happy",
        },
      ],
      dialog: [
        {
          characterId: "friend1",
          text: "You seem in a good mood today!",
        },
        {
          characterId: "friend2",
          text: "Let's have lunch together later!",
        },
        {
          characterId: "protagonist",
          text: "Sure, that would be great!",
        },
      ],
      onSceneFinish: () => {
        useGameStore.getState().completePhase();
      },
    },

    rude_response: {
      id: "rude_response",
      sceneBackground: backgrounds.school,
      characters: [
        {
          characterId: "friend1",
          emotion: "angry",
        },
        {
          characterId: "friend2",
          emotion: "angry",
        },
      ],
      dialog: [
        {
          characterId: "friend1",
          text: "What's your problem?",
        },
        {
          characterId: "friend2",
          text: "Just ignore them...",
        },
        {
          characterId: "narrator",
          text: "Your friends walk away, clearly upset.",
        },
      ],
      onSceneFinish: () => {
        useGameStore.getState().completePhase();
      },
    },
  },
};
