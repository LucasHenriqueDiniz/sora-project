import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { colors, fonts, WIDE } from "@/constants/theme";
import { usePlayer } from "@/lib/player";

export type Sheet = "log" | "save" | "phone";

/** What a reader reaches for all the time, under the dialogue. */
export default function QuickBar({ open, hide }: { open: (sheet: Sheet) => void; hide: () => void }) {
  const wide = useWindowDimensions().width >= WIDE;
  const { past, playing, preview, back, play } = usePlayer();
  return (
    <View style={[styles.bar, !wide && styles.narrow]}>
      <Item icon="arrow-undo" label="Back" onPress={back} off={!past.length} />
      <Item icon="list" label="Log" onPress={() => open("log")} />
      <Item icon="play" label="Auto" on={playing === "auto"} onPress={() => play(playing === "auto" ? "by-hand" : "auto")} />
      <Item icon="play-forward" label="Skip" on={playing === "skip"} onPress={() => play(playing === "skip" ? "by-hand" : "skip")} />
      {!preview && <Item icon="bookmark" label="Save" onPress={() => open("save")} />}
      <Item icon="eye-off" label="Hide" onPress={hide} />
    </View>
  );
}

interface ItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  on?: boolean;
  off?: boolean;
}

function Item({ icon, label, onPress, on, off }: ItemProps) {
  const wide = useWindowDimensions().width >= WIDE;
  const color = on ? colors.ink : colors.cream;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on, disabled: off }}
      disabled={off}
      onPress={() => {
        // Otherwise the next space bar would press this button again instead of turning the page.
        if (Platform.OS === "web") (document.activeElement as HTMLElement | null)?.blur();
        onPress();
      }}
      hitSlop={{ top: 6, bottom: 6 }}
      style={(state) => [styles.item, !wide && styles.stacked, (state as { hovered?: boolean }).hovered && styles.hovered, on && styles.on, off && styles.off]}
    >
      <Ionicons name={icon} size={15} color={color} />
      <Text style={[styles.label, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", justifyContent: "center", gap: 2, marginTop: 6 },
  item: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, height: 34, paddingHorizontal: 8, borderRadius: 17 },
  narrow: { alignSelf: "stretch" },
  // On a phone the word goes under the icon, so all of them fit.
  stacked: { flex: 1, flexDirection: "column", gap: 0, height: 42, paddingHorizontal: 0, borderRadius: 12 },
  hovered: { backgroundColor: colors.panel },
  on: { backgroundColor: colors.coral },
  off: { opacity: 0.4 },
  label: { fontFamily: fonts.strong, fontSize: 13 },
});
