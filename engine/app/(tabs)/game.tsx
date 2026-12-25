import { useFlagStore } from "@/lib/stores/flagStore";
import { useGameStore } from "@/lib/stores/gameStore";
import { useResourceStore } from "@/lib/stores/resourceStore";
import { useEventStore } from "@/lib/stores/eventStore";
import { useTimerStore } from "@/lib/stores/timerStore";
import { router } from "expo-router";
import React, { useState, useEffect } from "react";
import { phases } from "../../data/phases";
import PhoneHUD from "../components/PhoneHUD";
import Scene from "../scenes/Scene";
import { Toast } from "../components/Toast";

export default function GameScreen() {
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isAutoMode, setIsAutoMode] = useState<boolean>(false);
  const [isInitialized, setIsInitialized] = useState(false);

  const { currentPhase: currentPhaseId, currentScene: currentSceneId } = useGameStore();
  const currentPhase = phases[currentPhaseId];
  const currentScene = useGameStore((state) => state.getCurrentScene());

  // Inicialização do jogo
  useEffect(() => {
    if (!isInitialized) {
      const initializeGame = async () => {
        const gameStore = useGameStore.getState();
        // Reset all stores when starting new game
        useGameStore.getState().resetProgress();
        useFlagStore.getState().resetProgress();
        useResourceStore.getState().resetProgress();
        useEventStore.getState().clearEvents();
        useTimerStore.getState().clearAllEvents();

        // Inicializar com a cena inicial da primeira fase apenas se necessário
        if (!currentSceneId && currentPhase && !gameStore.getCurrentScene()) {
          gameStore.setCurrentScene(currentPhase.initialSceneId);
        }
        setIsInitialized(true);
      };

      initializeGame();
    }
  }, [isInitialized]);

  // Game loop para timers em tempo real
  useEffect(() => {
    if (!isInitialized) return;

    let lastTime = Date.now();
    let frameId: number;

    const gameLoop = () => {
      const currentTime = Date.now();
      const deltaTime = currentTime - lastTime;
      lastTime = currentTime;

      // Atualizar timers em tempo real
      useTimerStore.getState().updateTimers(deltaTime);
      frameId = requestAnimationFrame(gameLoop);
    };

    frameId = requestAnimationFrame(gameLoop);

    return () => {
      if (frameId) {
        cancelAnimationFrame(frameId);
      }
    };
  }, [isInitialized]);

  const handleSceneComplete = (nextSceneId?: string) => {
    if (!currentScene) return;

    console.log("Scene complete:", { nextSceneId, currentPhase: currentPhaseId });

    // Atualizar contadores de eventos e timers
    useEventStore.getState().updateEventCount("dialogCount");
    useEventStore.getState().updateEventCount("sceneCount");
    useTimerStore.getState().incrementSceneCount();

    // Verificar se algum evento foi ativado
    const eventSceneId = useEventStore.getState().checkEvents();
    if (eventSceneId) {
      console.log("Event triggered, going to scene:", eventSceneId);
      // Guardar a cena atual para retornar depois
      useEventStore.getState().setReturnScene(nextSceneId || currentScene.id);
      useGameStore.getState().setCurrentScene(eventSceneId);
      return;
    }

    if (nextSceneId) {
      console.log("Setting next scene:", nextSceneId);
      useGameStore.getState().setCurrentScene(nextSceneId);
    } else if (currentScene && !currentScene.onSceneFinish) {
      console.log("No next scene and no onSceneFinish, returning to menu");
      router.replace("/(tabs)");
    }
  };

  // Log quando a cena muda - agora com verificação para evitar loops
  useEffect(() => {
    if (isInitialized) {
      console.log("Current scene changed:", {
        phaseId: currentPhaseId,
        sceneId: currentSceneId,
        scene: currentScene,
      });
    }
  }, [currentPhaseId, currentSceneId, currentScene, isInitialized]);

  if (!isInitialized || !currentScene) {
    console.log("Game not initialized or no current scene");
    return null;
  }

  return (
    <>
      <Scene
        scene={currentScene}
        onSceneComplete={handleSceneComplete}
        currentPhase={currentPhase.title}
        playerName="Player 1"
      />
      <PhoneHUD
        onPause={() => setIsPaused(true)}
        onReturnToMenu={() => {
          setIsPaused(false);
          router.replace("/(tabs)");
        }}
      />
      <Toast />
    </>
  );
}
