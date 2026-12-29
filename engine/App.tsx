import Ionicons from "@expo/vector-icons/Ionicons";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import EndingScreen from "@/components/EndingScreen";
import Screen from "@/components/Screen";
import Stage from "@/components/Stage";
import TitleScreen from "@/components/TitleScreen";
import { colors } from "@/constants/theme";
import { initAudio } from "@/lib/audio";
import { initPad } from "@/lib/pad";
import { usePlayer } from "@/lib/player";

export default function App() {
  const [fonts, failed] = useFonts({
    KiwiMaru: require("./assets/fonts/KiwiMaru-Medium.ttf"),
    Nunito: require("./assets/fonts/Nunito-SemiBold.ttf"),
    NunitoBold: require("./assets/fonts/Nunito-ExtraBold.ttf"),
    ...Ionicons.font,
  });
  const { ready, screen, progress, load } = usePlayer();

  useEffect(() => {
    load();
    const stops = [initAudio(), initPad()];
    return () => stops.forEach((stop) => stop());
  }, [load]);

  return (
    <SafeAreaProvider style={{ backgroundColor: colors.ink }}>
      <StatusBar style="light" />
      <Screen>
        {!ready || !(fonts || failed) ? (
          <View />
        ) : screen === "title" || !progress ? (
          <TitleScreen />
        ) : progress.ended ? (
          <EndingScreen progress={progress} />
        ) : (
          <Stage progress={progress} />
        )}
      </Screen>
    </SafeAreaProvider>
  );
}
