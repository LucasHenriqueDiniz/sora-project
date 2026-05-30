import React from "react";
import { Image, StyleSheet, Animated, View } from "react-native";
import { characters } from "../../data/characters";
import { CharacterPosition, SceneCharacter } from "../../lib/types/game";

interface Props {
  character: SceneCharacter;
}

const positions: { [key in CharacterPosition]: number } = {
  left: 0,
  right: 75,
  center: 37.5,
};

export default function GameCharacter({ character }: Props) {
  const characterData = characters[character.characterId];

  if (!characterData) {
    console.warn(`Character data not found for ID: ${character.characterId}`);
    return null;
  }

  const emotion = character.emotion || characterData.defaultEmotion;
  const emotionData = characterData.emotions[emotion];

  if (!emotionData) {
    console.warn(`Emotion data not found: ${emotion} for character ${character.characterId}`);
    return null;
  }

  return (
    <Animated.View style={[styles.character, { left: `${positions[character.position]}%` }]}>
      <Image
        source={emotionData.image}
        style={styles.characterImage}
        resizeMode="contain"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  character: {
    position: "absolute",
    bottom: 0,
    width: "25%",
    height: "80%",
  },
  characterImage: {
    width: "100%",
    height: "100%",
  },
});
