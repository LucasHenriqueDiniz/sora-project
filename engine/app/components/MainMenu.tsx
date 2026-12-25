import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, View, Text, Pressable, ImageBackground, Animated, Dimensions, Modal } from "react-native";
import { router } from "expo-router";
import { backgrounds } from "../../data/backgrounds";
import { THEME } from "../../data/phases/config";
import { useGameStore } from "@/lib/stores/gameStore";
import { useFlagStore } from "@/lib/stores/flagStore";
import { useResourceStore } from "@/lib/stores/resourceStore";
import { useTimerStore } from "@/lib/stores/timerStore";
import Settings from "./Settings";

export default function MainMenu() {
  const [showSettings, setShowSettings] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const handleResetProgress = () => {
    useGameStore.getState().resetProgress();
    useFlagStore.getState().resetProgress();
    useResourceStore.getState().resetProgress();
    useTimerStore.getState().clearAllEvents();
    router.replace("/(tabs)");
  };

  const menuItems = [
    {
      id: "play",
      label: "Play",
      icon: "🎮",
      action: () => router.replace("/(tabs)/game"),
    },
    {
      id: "continue",
      label: "Continue",
      icon: "💾",
      action: () => {
        // Implement load game logic
        router.replace("/(tabs)/game");
      },
    },
    {
      id: "settings",
      label: "Settings",
      icon: "⚙️",
      action: () => setShowSettings(true),
    },
    {
      id: "debug",
      label: "Reset Progress",
      icon: "🔄",
      action: handleResetProgress,
    },
  ];

  return (
    <ImageBackground
      source={backgrounds.title}
      style={styles.container}
    >
      <View style={styles.gradient}>
        <Animated.View
          style={[
            styles.contentContainer,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <Text style={styles.title}>Visual Novel</Text>
          <View style={styles.menuContainer}>
            {menuItems.map((item) => (
              <Pressable
                key={item.id}
                style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
                onPress={item.action}
              >
                <Text style={styles.menuIcon}>{item.icon}</Text>
                <Text style={styles.menuText}>{item.label}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.version}>v1.0.0</Text>
        </Animated.View>

        <Modal
          visible={showSettings}
          transparent
          animationType="slide"
          onRequestClose={() => setShowSettings(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Settings</Text>
                <Pressable
                  style={styles.closeButton}
                  onPress={() => setShowSettings(false)}
                >
                  <Text style={styles.closeButtonText}>✕</Text>
                </Pressable>
              </View>
              <Settings />
            </View>
          </View>
        </Modal>
      </View>
    </ImageBackground>
  );
}

const { width, height } = Dimensions.get("window");

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: width,
    height: height,
  },
  gradient: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  contentContainer: {
    width: "100%",
    alignItems: "center",
  },
  title: {
    fontSize: 48,
    color: THEME.colors.text.light,
    marginBottom: 50,
    fontWeight: "bold",
    textShadowColor: "rgba(0, 0, 0, 0.75)",
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 10,
  },
  menuContainer: {
    width: "80%",
    maxWidth: 300,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: THEME.colors.background.menu,
    padding: 15,
    borderRadius: 8,
    marginVertical: 10,
    borderWidth: 1,
    borderColor: THEME.colors.primary,
  },
  menuItemPressed: {
    backgroundColor: THEME.colors.primary,
    transform: [{ scale: 0.98 }],
  },
  menuIcon: {
    fontSize: 24,
    marginRight: 15,
  },
  menuText: {
    color: THEME.colors.text.light,
    fontSize: 20,
    fontFamily: THEME.fonts.menu,
  },
  version: {
    color: THEME.colors.text.muted,
    position: "absolute",
    bottom: 20,
    right: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: "80%",
    maxHeight: "80%",
    backgroundColor: THEME.colors.background.menu,
    borderRadius: 20,
    padding: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    color: THEME.colors.text.light,
    fontSize: 24,
    fontWeight: "bold",
  },
  closeButton: {
    padding: 10,
  },
  closeButtonText: {
    color: THEME.colors.text.light,
    fontSize: 24,
  },
});
