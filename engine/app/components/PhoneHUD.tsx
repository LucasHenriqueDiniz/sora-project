import React, { useState } from "react";
import { View, StyleSheet, TouchableOpacity, Modal, Text, Dimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useResourceStore } from "@/lib/stores/resourceStore";
import { THEME } from "@/data/phases/config";
import { useRouter } from "expo-router";

interface PhoneHUDProps {
  onPause: () => void;
  onReturnToMenu: () => void;
}

type AppScreen = "bank" | "messages" | "settings" | null;

const APPS = [
  {
    id: "bank",
    name: "Bank",
    icon: "wallet-outline",
    color: "#4CAF50",
  },
  {
    id: "messages",
    name: "Messages",
    icon: "chatbubbles-outline",
    color: "#2196F3",
  },
  {
    id: "settings",
    name: "Settings",
    icon: "settings-outline",
    color: "#9E9E9E",
  },
];

export default function PhoneHUD({ onPause, onReturnToMenu }: PhoneHUDProps) {
  const [isPhoneOpen, setIsPhoneOpen] = useState(false);
  const [currentApp, setCurrentApp] = useState<AppScreen>(null);
  const money = useResourceStore((state) => state.money);
  const router = useRouter();

  const renderAppContent = () => {
    switch (currentApp) {
      case "bank":
        return (
          <View style={styles.appContent}>
            <Text style={styles.appTitle}>Bank Account</Text>
            <Text style={styles.moneyText}>¥{money}</Text>
          </View>
        );
      case "messages":
        return (
          <View style={styles.appContent}>
            <Text style={styles.appTitle}>Messages</Text>
            <Text style={styles.emptyText}>No messages yet</Text>
          </View>
        );
      case "settings":
        return (
          <View style={styles.appContent}>
            <Text style={styles.appTitle}>Settings</Text>
            <TouchableOpacity
              style={styles.settingButton}
              onPress={() => router.replace("/(tabs)/game")}
            >
              <Text style={styles.settingText}>New Game</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.settingButton}
              onPress={() => {
                router.replace("/(tabs)/game");
              }}
            >
              <Text style={styles.settingText}>Continue</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.settingButton}
              onPress={onReturnToMenu}
            >
              <Text style={styles.settingText}>Return to Title</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.settingButton}
              onPress={onPause}
            >
              <Text style={styles.settingText}>Options</Text>
            </TouchableOpacity>
          </View>
        );
      default:
        return (
          <View style={styles.appGrid}>
            {APPS.map((app) => (
              <TouchableOpacity
                key={app.id}
                style={styles.appIcon}
                onPress={() => setCurrentApp(app.id as AppScreen)}
              >
                <View style={[styles.iconCircle, { backgroundColor: app.color }]}>
                  <Ionicons
                    name={app.icon as any}
                    size={32}
                    color="white"
                  />
                </View>
                <Text style={styles.appLabel}>{app.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        );
    }
  };

  return (
    <>
      <TouchableOpacity
        style={styles.phoneButton}
        onPress={() => setIsPhoneOpen(true)}
      >
        <Ionicons
          name="phone-portrait-outline"
          size={32}
          color="white"
        />
      </TouchableOpacity>

      <Modal
        visible={isPhoneOpen}
        transparent
        animationType="slide"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.phoneContainer}>
            <View style={styles.phoneNotch} />
            {currentApp && (
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => setCurrentApp(null)}
              >
                <Ionicons
                  name="arrow-back"
                  size={24}
                  color={THEME.colors.text.light}
                />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setIsPhoneOpen(false)}
            >
              <Ionicons
                name="close"
                size={24}
                color={THEME.colors.text.light}
              />
            </TouchableOpacity>
            {renderAppContent()}
            <View style={styles.phoneHomeBar} />
          </View>
        </View>
      </Modal>
    </>
  );
}

const { width, height } = Dimensions.get("window");
const PHONE_WIDTH = Math.min(width * 0.85, 400);
const ICON_SIZE = PHONE_WIDTH * 0.18;

const styles = StyleSheet.create({
  phoneButton: {
    position: "absolute",
    top: 40,
    right: 20,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    padding: 12,
    borderRadius: 25,
    zIndex: 1000,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  phoneContainer: {
    width: PHONE_WIDTH,
    height: PHONE_WIDTH * 2,
    backgroundColor: THEME.colors.background.menu,
    borderRadius: 40,
    padding: 20,
    position: "relative",
    overflow: "hidden",
  },
  phoneNotch: {
    width: 120,
    height: 25,
    backgroundColor: "#000",
    borderBottomLeftRadius: 15,
    borderBottomRightRadius: 15,
    position: "absolute",
    top: 0,
    left: "50%",
    marginLeft: -60,
    zIndex: 2,
  },
  phoneHomeBar: {
    width: 120,
    height: 5,
    backgroundColor: "#fff",
    borderRadius: 3,
    position: "absolute",
    bottom: 10,
    left: "50%",
    marginLeft: -60,
  },
  backButton: {
    position: "absolute",
    top: 20,
    left: 20,
    zIndex: 1,
    padding: 10,
  },
  closeButton: {
    position: "absolute",
    top: 20,
    right: 20,
    zIndex: 1,
    padding: 10,
  },
  appGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingTop: 60,
    paddingHorizontal: 10,
  },
  appIcon: {
    width: ICON_SIZE,
    height: ICON_SIZE * 1.2,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  iconCircle: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_SIZE / 4,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 5,
  },
  appLabel: {
    color: THEME.colors.text.light,
    marginTop: 5,
    fontSize: 12,
  },
  appContent: {
    flex: 1,
    alignItems: "center",
    paddingTop: 60,
  },
  appTitle: {
    color: THEME.colors.text.light,
    fontSize: 24,
    marginBottom: 20,
  },
  moneyText: {
    color: THEME.colors.text.light,
    fontSize: 32,
    fontWeight: "bold",
  },
  emptyText: {
    color: THEME.colors.text.muted,
    fontSize: 16,
  },
  settingButton: {
    backgroundColor: THEME.colors.primary,
    padding: 15,
    borderRadius: 8,
    width: "100%",
    marginVertical: 10,
  },
  settingText: {
    color: THEME.colors.text.light,
    textAlign: "center",
    fontSize: 16,
  },
});
