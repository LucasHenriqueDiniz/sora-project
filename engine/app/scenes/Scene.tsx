import React, { useState, useEffect, useRef } from "react";
import { StyleSheet, ImageBackground, View } from "react-native";
import DialogBox from "../components/DialogBox";
import ChoiceMenu from "../components/ChoiceMenu";
import { Scene as SceneType, Choice, SceneCharacter, UniversalScene } from "../../lib/types/game";
import { soundManager } from "../../lib/soundManager";
import CharacterSprite from "../components/CharacterSprite";
import { characters } from "../../data/characters";
import { soundEffects } from "@/data/sounds";
import { useEventStore } from "@/lib/stores/eventStore";
import { useGameStore } from "../../lib/stores/gameStore";
import { universalScenes } from "@/data/scenes/universalScenes";
import { useTimerStore } from "../../lib/stores/timerStore";

interface Props {
  scene: SceneType;
  onSceneComplete: (nextSceneId?: string) => void;
  currentPhase: string;
  playerName: string;
}

export default function Scene({ scene, onSceneComplete, currentPhase, playerName }: Props) {
  const [dialogIndex, setDialogIndex] = useState(0);
  const [isAutoMode, setIsAutoMode] = useState(false);
  const [currentCharacter, setCurrentCharacter] = useState<SceneCharacter | null>(null);
  const [showChoices, setShowChoices] = useState(false);
  const autoModeTimer = useRef<NodeJS.Timeout | null>(null);
  const backgroundRef = useRef<any>(null);

  console.log("Scene rendered:", {
    sceneId: scene.id,
    dialogIndex,
    showChoices,
    hasChoices: !!scene.choices,
    dialogLength: scene.dialog?.length,
  });

  useEffect(() => {
    backgroundRef.current = scene.sceneBackground;
  }, [scene.sceneBackground]);

  useEffect(() => {
    async function setupSceneAudio() {
      if (scene.backgroundMusic) {
        await soundManager.playBackgroundMusic(scene.backgroundMusic);
      }
      if (scene.playSoundOnStart) {
        await soundManager.playSound(scene.playSoundOnStart);
      }
      const currentDialogLine = scene.dialog?.[dialogIndex];
      if (currentDialogLine?.playSoundOnStart) {
        await soundManager.playSound(currentDialogLine.playSoundOnStart);
      }
    }
    setupSceneAudio();

    return () => {
      if (scene.playSoundOnEnd) {
        soundManager.playSound(scene.playSoundOnEnd);
      }
      soundManager.cleanup();
    };
  }, [scene, dialogIndex]);

  useEffect(() => {
    const currentDialogLine = scene.dialog?.[dialogIndex];
    if (currentDialogLine) {
      const speakingCharacter = scene.characters?.find((char) => char.characterId === currentDialogLine.characterId);
      setCurrentCharacter(speakingCharacter || null);
    }

    const isLastDialog = scene.dialog && dialogIndex === scene.dialog.length - 1;
    console.log("Dialog check:", { isLastDialog, hasChoices: !!scene.choices });

    if (isLastDialog && scene.choices) {
      console.log("Showing choices");
      setShowChoices(true);
    } else {
      setShowChoices(false);
    }
  }, [dialogIndex, scene.dialog, scene.characters, scene.choices]);

  useEffect(() => {
    console.log("Scene changed, resetting dialogIndex");
    setDialogIndex(0);
  }, [scene.id]);

  useEffect(() => {
    const executeSceneStart = async () => {
      console.log("Executing onSceneStart for scene:", scene.id);
      if (scene.onSceneStart) {
        try {
          await Promise.resolve(scene.onSceneStart());
        } catch (error) {
          console.error("Error in onSceneStart:", error);
        }
      }
    };
    executeSceneStart();
  }, [scene.id]);

  const handleChoice = async (choice: Choice) => {
    console.log("Choice selected:", { choice, nextSceneId: choice.nextSceneId });

    setShowChoices(false);

    if (choice.onSelect) {
      try {
        await Promise.resolve(choice.onSelect());
      } catch (error) {
        console.error("Error in choice.onSelect:", error);
      }
    }

    if (choice.nextSceneId) {
      console.log("Navigating to next scene:", choice.nextSceneId);
      onSceneComplete(choice.nextSceneId);
    } else {
      console.warn("No nextSceneId provided for choice");
    }
  };

  const handleNext = async () => {
    if (showChoices) {
      console.log("Choices are showing, ignoring next");
      return;
    }

    await soundManager.playSound(soundEffects.click);

    const isLastDialog = scene.dialog && dialogIndex === scene.dialog.length - 1;
    console.log("Handle next:", {
      dialogIndex,
      isLastDialog,
      hasChoices: !!scene.choices,
      dialogLength: scene.dialog?.length,
    });

    useEventStore.getState().updateEventCount("dialogCount");

    if (scene.dialog && dialogIndex < scene.dialog.length - 1) {
      console.log("Moving to next dialog");
      setDialogIndex(dialogIndex + 1);
    } else if (scene.choices) {
      console.log("Showing choices at end of dialog");
      setShowChoices(true);
    } else {
      console.log("Scene complete, executing finish callbacks");

      // Verificar se é uma cena universal
      const universalScene = universalScenes.find((us) => us.scene.id === scene.id);
      if (universalScene) {
        console.log("Universal scene finished");
        if (universalScene.onUniversalSceneFinish) {
          await Promise.resolve(universalScene.onUniversalSceneFinish());
        }
        // Retornar automaticamente para a cena regular
        useGameStore.getState().returnToRegularScene();
      } else if (scene.onSceneFinish) {
        await Promise.resolve(scene.onSceneFinish());
      } else {
        onSceneComplete();
      }
    }

    const currentDialogLine = scene.dialog?.[dialogIndex];
    if (currentDialogLine?.onFinish) {
      await Promise.resolve(currentDialogLine.onFinish());
    }

    // Incrementar contador de diálogos
    useTimerStore.getState().incrementDialogCount();
  };

  const currentBackground = useGameStore((state) => state.currentBackground) || scene.sceneBackground;

  return (
    <View style={styles.container}>
      <ImageBackground
        source={currentBackground}
        style={styles.background}
        resizeMode="cover"
      >
        <View style={styles.characterContainer}>
          {currentCharacter && (
            <CharacterSprite
              key={currentCharacter.characterId}
              character={currentCharacter}
            />
          )}
        </View>

        {showChoices && scene.choices ? (
          <ChoiceMenu
            choices={scene.choices}
            onSelect={handleChoice}
          />
        ) : (
          scene.dialog &&
          dialogIndex < scene.dialog.length && (
            <DialogBox
              currentDialog={scene.dialog[dialogIndex]}
              onNext={handleNext}
              characters={characters}
            />
          )
        )}
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  background: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  characterContainer: {
    flex: 1,
    position: "relative",
    justifyContent: "center",
    alignItems: "center",
  },
});
