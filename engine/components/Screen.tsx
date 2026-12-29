import React from "react";
import { StyleSheet, View } from "react-native";
import { useScreen } from "@/lib/screen";

/** Where everything is drawn, and each sheet over it. On a big screen it grows as a whole. */
export default function Screen({ children }: { children: React.ReactNode }) {
  const { width, height, unit } = useScreen();
  return <View style={unit === 1 ? styles.whole : { width, height, transform: [{ scale: unit }], transformOrigin: "top left" }}>{children}</View>;
}

const styles = StyleSheet.create({
  whole: { flex: 1 },
});
