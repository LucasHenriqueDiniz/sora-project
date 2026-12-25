import { DialogLine, Phase } from "../../lib/types/game";
import { backgrounds } from "../backgrounds";
import { musics, soundEffects, voices } from "../sounds";
import { useGameStore } from "@/lib/stores/gameStore";
import { useFlagStore } from "@/lib/stores/flagStore";
import { useTimerStore } from "@/lib/stores/timerStore";
import { useToastStore } from "@/app/components/Toast";
import { phases } from ".";
import { useEventStore } from "@/lib/stores/eventStore";

export const phase2: Phase = {
  id: "phase2",
  title: "Chapter 2: School Day",
  backgroundMusic: musics.music_b,
  initialSceneId: "morning_check",
  scenes: {
    morning_check: {
      id: "morning_check",
      sceneBackground: backgrounds.room_night,
      dialog: [],
      onSceneStart: () => {
        const savedCat = useGameStore.getState().gameFlags.savedCat;
        useGameStore.getState().goToNextScene(savedCat ? "morning_start" : "normal_morning");
      },
    },
    morning_start: {
      id: "morning_start",
      sceneBackground: backgrounds.room_day,
      requirements: [
        {
          type: "flag",
          target: "savedCat",
          value: true,
          operator: "==",
        },
      ],
      characters: [
        {
          characterId: "cat",
          emotion: "happy",
        },
      ],
      dialog: [
        {
          characterId: "cat",
          text: "Meow! (Good morning!)",
        },
      ],
      onSceneFinish: () => {
        useGameStore.getState().goToNextScene("lunch_choice");
      },
    },

    normal_morning: {
      id: "normal_morning",
      sceneBackground: backgrounds.room_day,
      requirements: [
        {
          type: "flag",
          target: "savedCat",
          value: false,
          operator: "==",
        },
      ],
      dialog: [
        {
          characterId: "narrator",
          text: "Another ordinary morning...",
        },
        {
          characterId: "protagonist",
          text: "Time to get ready for school.",
        },
      ],
      onSceneFinish: () => {
        useGameStore.getState().goToNextScene("lunch_choice");
      },
    },

    lunch_choice: {
      id: "lunch_choice",
      sceneBackground: backgrounds.kitchen_A,
      characters: [],
      dialog: [
        {
          characterId: "narrator",
          text: "Time to prepare lunch. What should you have?",
        },
      ],
      choices: [
        {
          text: "Make a milkshake",
          nextSceneId: "go_to_school",
          onSelect: () => {
            useGameStore.getState().setFlag("ateLunch", "milkshake");
            useTimerStore.getState().createDialogEvent(5, () => {
              console.log("Stomach ache event triggered");
              useGameStore.getState().setFlag("stomachAchePending", true);
            });
          },
        },
        {
          text: "Cook some eggs",
          nextSceneId: "go_to_school",
          onSelect: () => {
            useGameStore.getState().setFlag("ateLunch", "eggs");
          },
        },
      ],
    },

    go_to_school: {
      id: "go_to_school",
      sceneBackground: backgrounds.school,
      playSoundOnStart: soundEffects.school_bell,
      characters: [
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
          characterId: "narrator",
          text: "You arrive at school and see your friends...",
        },
      ],
      onSceneFinish: () => {
        const friend1Affection = useFlagStore.getState().getRelationship("friend1");
        const friend2Affection = useFlagStore.getState().getRelationship("friend2");

        console.log("Checking friend relationships:", {
          friend1: friend1Affection,
          friend2: friend2Affection,
        });

        if (friend1Affection > 0 && friend2Affection > 0) {
          console.log("Going to friendly greeting");
          useGameStore.getState().goToNextScene("friendly_greeting");
        } else {
          console.log("Going to hostile greeting");
          useGameStore.getState().goToNextScene("hostile_greeting");
        }
      },
    },

    friendly_greeting: {
      id: "friendly_greeting",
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
          text: "Hey! Good morning!",
          voiceover: voices.aiko_hello,
        },
        {
          characterId: "friend2",
          text: "Nice to see you!",
          voiceover: voices.aiko_actually,
        },
      ],
      onSceneFinish: () => {
        const state = useGameStore.getState();
        if (state.gameFlags.stomachAchePending) {
          const countdown = (state.gameFlags.dialogCountdown ?? 0) - 1;
          console.log("Dialog countdown:", countdown);

          if (countdown <= 0) {
            console.log("Triggering stomach ache");
            useGameStore.getState().goToNextScene("stomach_ache_scene");
          } else {
            useGameStore.getState().setFlag("dialogCountdown", countdown);
            useGameStore.getState().goToNextScene("time_passes");
          }
        } else {
          useGameStore.getState().goToNextScene("time_passes");
        }
      },
    },

    hostile_greeting: {
      id: "hostile_greeting",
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
          text: "Ugh, look who's here...",
        },
        {
          characterId: "friend2",
          text: "Whatever...",
        },
      ],
      onSceneFinish: () => {
        useGameStore.getState().goToNextScene("time_passes");
      },
    },

    bathroom_rush: {
      id: "time_passes",
      sceneBackground: backgrounds.school,
      playSoundOnStart: soundEffects.door_close,
      requirements: [
        {
          type: "flag",
          target: "hadStomachAche",
          value: false,
          operator: "==",
        },
      ],
      characters: [
        {
          characterId: "protagonist",
          emotion: "sad",
          effects: {
            animation: "shake",
            duration: 500,
          },
        },
      ],
      dialog: [
        {
          characterId: "protagonist",
          text: "Made it to the bathroom!",
        },
        {
          characterId: "narrator",
          text: "*Embarrassing sounds*",
          playSoundOnStart: soundEffects.fart,
          onFinish: () => {
            useGameStore.getState().setSceneBackground(backgrounds.funeral_blank);
          },
        },
        {
          characterId: "protagonist",
          text: "I shouldn't have had that milkshake...",
        },
      ],
      onSceneFinish: () => {
        useGameStore.getState().goToNextScene("time_passes");
      },
    },

    time_passes: {
      id: "time_passes",
      sceneBackground: backgrounds.school,
      playSoundOnStart: soundEffects.school_bell,
      dialog: [
        {
          characterId: "narrator",
          text: "Time passes... It's lunch time!",
        },
      ],
      onSceneStart: () => {
        const friend1Affection = useFlagStore.getState().getRelationship("friend1");
        const friend2Affection = useFlagStore.getState().getRelationship("friend2");

        if (friend1Affection > 0 && friend2Affection > 0) {
          useGameStore.getState().goToNextScene("lunch_with_friends");
        } else {
          useGameStore.getState().goToNextScene("lunch_alone");
        }
      },
    },

    lunch_with_friends: {
      id: "lunch_with_friends",
      sceneBackground: backgrounds.cafe,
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
          text: "Let's have lunch together!",
          voiceover: voices.aiko_hello,
        },
      ],
      onSceneStart: () => {
        const state = useGameStore.getState();
        const hadStomachAche = state.gameFlags.hadStomachAche;
        const ateLunch = state.gameFlags.ateLunch;

        const newDialog: DialogLine[] = [
          {
            characterId: "friend1",
            text: "Let's have lunch together!",
            voiceover: voices.aiko_hello,
          },
        ];

        if (hadStomachAche) {
          newDialog.push({
            characterId: "friend2",
            text: "Good thing you already... you know... earlier. Now you can eat properly!",
            voiceover: voices.aiko_laugh,
          });
          newDialog.push({
            characterId: "protagonist",
            text: "Please, let's not talk about that...",
          });
        } else {
          newDialog.push({
            characterId: "friend2",
            text: "I found this great new spot in the cafeteria!",
            voiceover: voices.aiko_laugh,
          });
        }

        if (ateLunch === "milkshake") {
          newDialog.push({
            characterId: "friend1",
            text: "A milkshake for lunch? That's... interesting.",
            voiceover: voices.aiko_what,
          });
        } else if (ateLunch === "eggs") {
          newDialog.push({
            characterId: "friend1",
            text: "Those eggs smell delicious!",
            voiceover: voices.aiko_hello,
          });
        }

        // Atualizar a cena com o novo diálogo
        const currentScene = state.currentScene;
        if (currentScene) {
          const scenes = phases[state.currentPhase].scenes;
          if (scenes[currentScene]) {
            scenes[currentScene].dialog = newDialog;
          }
        }
      },
      onSceneFinish: () => {
        useGameStore.getState().goToNextScene("normal_lunch");
      },
    },

    lunch_alone: {
      id: "lunch_alone",
      sceneBackground: backgrounds.cafe,
      dialog: [
        {
          characterId: "protagonist",
          text: "Guess I'll eat alone... again.",
        },
      ],
      onSceneFinish: () => {
        useGameStore.getState().setFlag("stomachAcheTimer", Date.now() + 1000); // For testing, 1 second
        useGameStore.getState().goToNextScene("back_to_class");
      },
    },

    back_to_class: {
      id: "back_to_class",
      sceneBackground: backgrounds.school,
      dialog: [
        {
          characterId: "narrator",
          text: "Back to class...",
        },
      ],
    },

    normal_lunch: {
      id: "normal_lunch",
      sceneBackground: backgrounds.cafe,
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
          characterId: "narrator",
          text: "You enjoy a peaceful lunch with your friends...",
        },
        {
          characterId: "friend1",
          text: "These eggs look delicious! Want to try some of mine?",
        },
        {
          characterId: "protagonist",
          text: "Thanks, but I brought my own lunch today.",
        },
        {
          characterId: "friend2",
          text: "Always so prepared! That's just like you.",
          onFinish: () => {
            useGameStore.getState().setFlag("catJumpscareStart", true);
          },
        },
      ],
      onSceneFinish: () => {
        useGameStore.getState().goToNextScene("afternoon_class");
      },
    },

    return_to_class: {
      id: "return_to_class",
      sceneBackground: backgrounds.school,
      characters: [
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
          characterId: "friend1",
          text: "Are you feeling better?",
        },
        {
          characterId: "friend2",
          text: "Maybe that milkshake wasn't such a good idea...",
        },
        {
          characterId: "protagonist",
          text: "Let's... not talk about it...",
        },
      ],
      onSceneFinish: () => {
        useGameStore.getState().goToNextScene("afternoon_class");
      },
    },

    afternoon_class: {
      id: "afternoon_class",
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
          characterId: "narrator",
          text: "The afternoon classes begin...",
        },
        {
          characterId: "friend1",
          text: "Hey, want to study together after school?",
        },
        {
          characterId: "friend2",
          text: "Yeah, we could go to the library!",
        },
      ],
      choices: [
        {
          text: "Sure, sounds fun!",
          nextSceneId: "study_session",
          onSelect: () => {
            useFlagStore.getState().changeRelationship("friend1", 10);
            useFlagStore.getState().changeRelationship("friend2", 10);
            useToastStore.getState().addMessage("Friends appreciate your dedication!", "success");
          },
        },
        {
          text: "Sorry, not today...",
          nextSceneId: "go_home",
          onSelect: () => {
            useFlagStore.getState().changeRelationship("friend1", -5);
            useFlagStore.getState().changeRelationship("friend2", -5);
            useToastStore.getState().addMessage("Friends seem disappointed", "info");
          },
        },
      ],
    },

    study_session: {
      id: "study_session",
      sceneBackground: backgrounds.living_room,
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
          characterId: "narrator",
          text: "You spend a productive afternoon studying with your friends...",
        },
        {
          characterId: "friend1",
          text: "Thanks for helping me understand that math problem!",
        },
        {
          characterId: "friend2",
          text: "We should do this more often!",
        },
      ],
      onSceneFinish: () => {
        useGameStore.getState().completePhase();
      },
    },

    go_home: {
      id: "go_home",
      sceneBackground: backgrounds.street,
      dialog: [
        {
          characterId: "narrator",
          text: "You decide to head home early...",
        },
        {
          characterId: "protagonist",
          text: "Maybe I should have stayed... but I'm so tired...",
        },
      ],
      onSceneFinish: () => {
        useGameStore.getState().completePhase();
      },
    },
  },
};
