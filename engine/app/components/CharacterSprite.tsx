import React, { useEffect, useRef } from "react";
import { Image, StyleSheet, Animated, View } from "react-native";
import { characters } from "../../data/characters";
import { CharacterEffect, SceneCharacter } from "@/lib/types/game";

interface Props {
  character: SceneCharacter;
}

export default function CharacterSprite({ character }: Props) {
  const characterData = characters[character.characterId];
  const animation = useRef(new Animated.Value(0)).current;

  console.log("CharacterSprite:", {
    characterId: character.characterId,
    emotion: character.emotion,
    characterData: characterData,
    availableEmotions: characterData?.emotions,
    effects: character.effects,
  });

  // Verificações de segurança
  if (!characterData) {
    console.error(`Character not found: ${character.characterId}`);
    return null;
  }

  const emotion = character.emotion || characterData.defaultEmotion;
  const emotionData = characterData.emotions[emotion];

  if (!emotionData) {
    console.error(`Emotion not found: ${emotion} for character ${character.characterId}`);
    const defaultEmotionData = characterData.emotions[characterData.defaultEmotion];
    if (!defaultEmotionData) {
      return null;
    }
  }

  useEffect(() => {
    if (character.effects) {
      playAnimation(character.effects);
    }
  }, [character.effects]);

  const playAnimation = (effect: CharacterEffect) => {
    animation.setValue(0);

    switch (effect.animation) {
      case "bounce":
        Animated.sequence([
          Animated.spring(animation, {
            toValue: -30,
            tension: 200,
            friction: 2,
            useNativeDriver: true,
          }),
          Animated.spring(animation, {
            toValue: 0,
            tension: 200,
            friction: 2,
            useNativeDriver: true,
          }),
        ]).start();
        break;

      case "shake":
        Animated.sequence([
          Animated.timing(animation, {
            toValue: 10,
            duration: 100,
            useNativeDriver: true,
          }),
          Animated.timing(animation, {
            toValue: -10,
            duration: 100,
            useNativeDriver: true,
          }),
          Animated.timing(animation, {
            toValue: 0,
            duration: 100,
            useNativeDriver: true,
          }),
        ]).start();
        break;

      case "pulse":
        Animated.sequence([
          Animated.timing(animation, {
            toValue: 1.1,
            duration: 200,
            useNativeDriver: true,
          }),
          Animated.timing(animation, {
            toValue: 1,
            duration: 200,
            useNativeDriver: true,
          }),
        ]).start();
        break;

      case "fadeIn":
        Animated.timing(animation, {
          toValue: 1,
          duration: effect.duration || 500,
          useNativeDriver: true,
        }).start();
        break;

      case "fadeOut":
        Animated.timing(animation, {
          toValue: 0,
          duration: effect.duration || 500,
          useNativeDriver: true,
        }).start();
        break;

      case "swing":
        Animated.loop(
          Animated.sequence([
            Animated.timing(animation, {
              toValue: 1,
              duration: 1000,
              useNativeDriver: true,
            }),
            Animated.timing(animation, {
              toValue: -1,
              duration: 1000,
              useNativeDriver: true,
            }),
          ])
        ).start();
        break;
    }
  };

  const getAnimationStyle = () => {
    if (!character.effects) return {};

    switch (character.effects.animation) {
      case "bounce":
      case "shake":
        return { transform: [{ translateX: animation }] };
      case "pulse":
        return { transform: [{ scale: animation }] };
      case "fadeIn":
      case "fadeOut":
        return { opacity: animation };
      case "swing":
        return {
          transform: [
            {
              rotate: animation.interpolate({
                inputRange: [-1, 1],
                outputRange: ["-5deg", "5deg"],
              }),
            },
          ],
        };
      default:
        return {};
    }
  };

  return (
    <Animated.View style={[styles.container, getAnimationStyle()]}>
      <Image
        source={emotionData.image}
        style={styles.image}
        resizeMode="contain"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    height: "80%",
    justifyContent: "center",
    alignItems: "center",
  },
  image: {
    width: "80%",
    height: "100%",
  },
});
