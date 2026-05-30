import { create } from "zustand";
import { Scene, Phase, UniversalScene, GameFlags } from "../types/game";
import { persist } from "zustand/middleware";
import { phases } from "@/data/phases";
import { universalScenes } from "@/data/scenes/universalScenes";

const DEFAULT_PHASE = phases.phase1.id;
const DEFAULT_SCENE = phases.phase1.initialSceneId;

interface GameStore {
  currentPhase: string;
  currentScene: string;
  currentBackground: any;
  isPlaying: boolean;
  universalScenes: UniversalScene[];
  gameFlags: GameFlags;
  lastRegularScene?: { phaseId: string; sceneId: string };

  // Actions
  setCurrentPhase: (phaseId: string) => void;
  setCurrentScene: (sceneId: string) => void;
  setSceneBackground: (background: any) => void;
  startGame: () => void;
  pauseGame: () => void;
  resetProgress: () => void;

  // Flag Management
  setFlag: <K extends keyof GameFlags>(flag: K, value: GameFlags[K]) => void;

  // Scene Navigation
  goToNextScene: (nextSceneId?: string) => void; // Navega para próxima cena na fase atual
  goToNextPhase: (nextPhaseId: string, startingSceneId?: string) => void; // Vai para próxima fase
  completePhase: () => void; // Termina a fase atual e vai para a próxima automaticamente
  checkSceneRequirements: (scene: Scene) => boolean;
  registerUniversalScene: (scene: UniversalScene) => void;
  checkUniversalScenes: () => UniversalScene | undefined;
  returnToRegularScene: () => void;

  getCurrentScene: () => Scene | undefined;
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      currentPhase: DEFAULT_PHASE,
      currentScene: DEFAULT_SCENE,
      currentBackground: null,
      isPlaying: false,
      universalScenes: [],
      gameFlags: {
        savedCat: false,
        ateLunch: null,
        stomachAcheTimer: undefined,
        hadStomachAche: false,
        dialogCountdown: 0,
      },
      lastRegularScene: undefined,

      setCurrentPhase: (phaseId: string) => set({ currentPhase: phaseId }),
      setCurrentScene: (sceneId: string) => {
        console.log("Setting current scene:", sceneId);
        set({ currentScene: sceneId });
      },
      setSceneBackground: (background) => {
        console.log("Setting scene background:", background);
        set({ currentBackground: background });
      },
      startGame: () => set({ isPlaying: true }),
      pauseGame: () => set({ isPlaying: false }),

      resetProgress: () =>
        set({
          currentPhase: DEFAULT_PHASE,
          currentScene: DEFAULT_SCENE,
          currentBackground: null,
          gameFlags: {
            savedCat: false,
            ateLunch: null,
            stomachAcheTimer: undefined,
          },
          lastRegularScene: undefined,
        }),

      setFlag: (flag, value) =>
        set((state) => ({
          gameFlags: { ...state.gameFlags, [flag]: value },
        })),

      registerUniversalScene: (scene) =>
        set((state) => ({
          universalScenes: [...state.universalScenes, scene],
        })),

      checkUniversalScenes: () => {
        const state = get();
        const activeUniversalScene = universalScenes.find((scene) => scene.trigger(state.gameFlags));

        console.log("Checking universal scenes:", {
          flags: state.gameFlags,
          foundScene: activeUniversalScene?.id,
        });

        return activeUniversalScene;
      },

      getCurrentScene: () => {
        const state = get();
        console.log("Getting current scene:", {
          phase: state.currentPhase,
          sceneId: state.currentScene,
          phases: Object.keys(phases),
          universalScenes: universalScenes.map((us) => us.scene.id),
        });

        // Primeiro verifica se é uma cena universal
        const universalScene = universalScenes.find((us) => us.scene.id === state.currentScene);
        if (universalScene) {
          console.log("Found universal scene:", universalScene.id);
          return universalScene.scene;
        }

        // Se não for universal, procura nas fases normais
        const currentPhase = phases[state.currentPhase];
        if (!currentPhase) {
          console.error("Phase not found:", state.currentPhase);
          return undefined;
        }

        const scene = currentPhase.scenes[state.currentScene];
        if (!scene) {
          console.error("Scene not found:", state.currentScene);
          return undefined;
        }

        return scene;
      },

      goToNextScene: (nextSceneId?: string) => {
        console.log("Going to next scene:", { nextSceneId });
        const state = get();
        const universalScene = state.checkUniversalScenes();

        if (universalScene) {
          console.log("Universal scene triggered:", universalScene.id);
          set({
            lastRegularScene: {
              phaseId: state.currentPhase,
              sceneId: nextSceneId || state.currentScene,
            },
            currentScene: universalScene.scene.id,
          });
        } else {
          console.log("Setting next scene:", nextSceneId);
          set({ currentScene: nextSceneId || "" });
        }
      },

      goToNextPhase: (nextPhaseId: string, startingSceneId?: string) => {
        console.log("Going to next phase:", { nextPhaseId, startingSceneId });
        set({
          currentPhase: nextPhaseId,
          currentScene: startingSceneId || "", // Se não especificado, a fase usará seu initialSceneId
        });
      },

      completePhase: () => {
        const state = get();
        const phasesArray = Object.values(phases);
        const currentPhaseIndex = phasesArray.findIndex((phase) => phase.id === state.currentPhase);

        console.log("Completing phase:", {
          currentPhase: state.currentPhase,
          currentIndex: currentPhaseIndex,
          totalPhases: phasesArray.length,
          availablePhases: phasesArray.map((p) => p.id),
        });

        if (currentPhaseIndex >= 0 && currentPhaseIndex < phasesArray.length - 1) {
          const nextPhase = phasesArray[currentPhaseIndex + 1];
          console.log("Going to next phase:", {
            nextPhaseId: nextPhase.id,
            initialScene: nextPhase.initialSceneId,
          });
          set({
            currentPhase: nextPhase.id,
            currentScene: nextPhase.initialSceneId,
          });
        } else {
          console.log("No more phases, game complete");
          // Aqui você pode adicionar lógica para fim do jogo
        }
      },

      returnToRegularScene: () => {
        const { lastRegularScene } = get();
        console.log("Returning to regular scene:", lastRegularScene);
        if (lastRegularScene) {
          set({
            currentPhase: lastRegularScene.phaseId,
            currentScene: lastRegularScene.sceneId,
            lastRegularScene: undefined,
          });
        }
      },

      checkSceneRequirements: (scene: Scene) => {
        // Implementation here
        return true;
      },
    }),
    {
      name: "game-storage",
    }
  )
);
