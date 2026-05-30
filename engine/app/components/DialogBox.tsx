import React, { useEffect, useState, useRef } from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { soundManager } from "../../lib/soundManager";
import { DialogLine } from "@/lib/types/game";
import AnimatedText from "./AnimatedText";
import { THEME } from "@/data/phases/config";
import { LinearGradient } from "expo-linear-gradient";
import { useDialog } from "@/lib/contexts/DialogContext";
import { useSettingsStore } from "@/lib/stores/settingsStore";

interface DialogBoxProps {
  currentDialog: DialogLine;
  onNext: () => void;
  characters: Record<string, { name: string }>;
}

export default function DialogBox({ currentDialog, onNext, characters }: DialogBoxProps) {
  const [isTextAnimating, setIsTextAnimating] = useState(true);
  const { skipCurrentAnimation } = useDialog();
  const autoSkip = useSettingsStore((state) => state.autoSkip);
  const autoSkipTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setIsTextAnimating(true);
    // Limpar qualquer timeout existente quando o diálogo muda
    if (autoSkipTimeoutRef.current) {
      clearTimeout(autoSkipTimeoutRef.current);
      autoSkipTimeoutRef.current = null;
    }
  }, [currentDialog]);

  useEffect(() => {
    if (autoSkipTimeoutRef.current) {
      clearTimeout(autoSkipTimeoutRef.current);
      autoSkipTimeoutRef.current = null;
    }

    // Se autoSkip está ativado e a animação terminou, iniciar o timer
    if (autoSkip && !isTextAnimating) {
      autoSkipTimeoutRef.current = setTimeout(() => {
        soundManager.stopVoiceover();
        onNext();
      }, 1500); // 1.5 segundos de delay
    }

    return () => {
      if (autoSkipTimeoutRef.current) {
        clearTimeout(autoSkipTimeoutRef.current);
        autoSkipTimeoutRef.current = null;
      }
    };
  }, [autoSkip, isTextAnimating]);

  useEffect(() => {
    if (currentDialog?.voiceover) {
      soundManager.playVoiceover(currentDialog.voiceover);
    }

    return () => {
      soundManager.stopVoiceover();
    };
  }, [currentDialog]);

  const handlePress = () => {
    // Cancelar qualquer auto skip pendente quando o usuário clica
    if (autoSkipTimeoutRef.current) {
      clearTimeout(autoSkipTimeoutRef.current);
      autoSkipTimeoutRef.current = null;
    }

    if (isTextAnimating) {
      skipCurrentAnimation();
    } else {
      soundManager.stopVoiceover();
      onNext();
    }
  };

  const characterName = currentDialog.characterId === "narrator" ? null : characters[currentDialog.characterId]?.name;

  return (
    <Pressable
      style={styles.container}
      onPress={handlePress}
    >
      <LinearGradient
        colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.8)", "rgba(0,0,0,0.9)"]}
        style={styles.gradient}
      >
        <View style={styles.dialogContainer}>
          <View style={styles.nameBoxContainer}>
            {characterName && (
              <View style={styles.nameBox}>
                <AnimatedText
                  id="character-name"
                  text={characterName}
                  style={styles.nameText}
                />
              </View>
            )}
          </View>
          <View style={styles.dialogBox}>
            <AnimatedText
              id="dialog-text"
              text={currentDialog.text}
              style={styles.dialogText}
              effects={currentDialog.effects ? [{ type: currentDialog.effects.animation }] : undefined}
              onFinishTyping={() => setIsTextAnimating(false)}
            />
            <View style={styles.continueIndicator}>
              <View style={styles.triangle} />
            </View>
          </View>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    minHeight: 150,
  },
  gradient: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    paddingTop: 40,
  },
  dialogContainer: {
    position: "relative",
  },
  nameBoxContainer: {
    height: 35,
    justifyContent: "flex-end",
    marginBottom: -1,
  },
  nameBox: {
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    width: "auto",
    alignSelf: "flex-start",
    marginBottom: -1,
    zIndex: 1,
  },
  nameText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
  dialogBox: {
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    padding: 20,
    borderRadius: 8,
    width: "100%",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  dialogText: {
    color: "#fff",
    fontSize: 18,
    lineHeight: 26,
  },
  continueIndicator: {
    position: "absolute",
    bottom: 10,
    right: 10,
  },
  triangle: {
    width: 0,
    height: 0,
    backgroundColor: "transparent",
    borderStyle: "solid",
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 12,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderBottomColor: "#fff",
    transform: [{ rotate: "180deg" }],
  },
});
