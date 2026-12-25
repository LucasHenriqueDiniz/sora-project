import React, { useState } from "react";
import { View, StyleSheet, TouchableOpacity, Modal, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";

interface GameHUDProps {
  onPause: () => void;
  onAutoMode: () => void;
  isAutoMode: boolean;
}

export default function GameHUD({ onPause, onAutoMode, isAutoMode }: GameHUDProps) {
  return (
    <View style={styles.hudContainer}>
      <TouchableOpacity
        style={styles.hudButton}
        onPress={onPause}
      >
        <Ionicons
          name="menu-outline"
          size={24}
          color="white"
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  hudContainer: {
    position: "absolute",
    top: 40,
    right: 20,
    zIndex: 1000,
  },
  hudButton: {
    padding: 10,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    borderRadius: 25,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
  settingsPanel: {
    width: "80%",
    backgroundColor: "#333",
    borderRadius: 10,
    padding: 20,
  },
  settingOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#444",
  },
  settingText: {
    color: "white",
    marginLeft: 10,
    fontSize: 16,
  },
  closeButton: {
    position: "absolute",
    top: 10,
    right: 10,
    padding: 5,
  },
});
