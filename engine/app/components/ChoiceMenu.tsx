import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { Choice } from "@/lib/types/game";

interface Props {
  choices: Choice[];
  onSelect: (choice: Choice) => void;
}

export default function ChoiceMenu({ choices, onSelect }: Props) {
  return (
    <View style={styles.container}>
      {choices.map((choice, index) => (
        <Pressable
          key={index}
          style={({ pressed }) => [styles.choiceButton, pressed && styles.choiceButtonPressed]}
          onPress={() => onSelect(choice)}
        >
          <Text style={styles.choiceText}>{choice.text}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    bottom: 200,
    left: 20,
    right: 20,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    borderRadius: 10,
    padding: 20,
  },
  choiceButton: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    padding: 15,
    borderRadius: 8,
    marginVertical: 5,
  },
  choiceButtonPressed: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
  choiceText: {
    color: "white",
    fontSize: 16,
    textAlign: "center",
  },
});
