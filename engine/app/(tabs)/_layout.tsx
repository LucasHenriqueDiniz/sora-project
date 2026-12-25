import React from "react";
import { Tabs } from "expo-router";
import { useColorScheme } from "@/components/useColorScheme";
import Colors from "@/constants/Colors";
import { DialogProvider } from "@/lib/contexts/DialogContext";

export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    <DialogProvider>
      <Tabs
        screenOptions={{
          tabBarStyle: { display: "none" }, // Hide the tab bar
          headerShown: false, // Hide the header
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Main Menu",
          }}
        />
        <Tabs.Screen
          name="game"
          options={{
            title: "Game",
          }}
        />
      </Tabs>
    </DialogProvider>
  );
}
