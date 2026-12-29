import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "@/constants/theme";
import { click } from "@/lib/audio";

interface Props {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  /** What tells one app from the other on the phone. Without one it looks like the other buttons. */
  color?: string;
}

/** A small square button with its name under it, like an app on a phone. */
export default function Tile({ icon, label, onPress, color }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        click();
        onPress();
      }}
      style={(state) => [styles.tile, (state.pressed || (state as { hovered?: boolean }).hovered) && styles.active]}
    >
      <View style={[styles.icon, color ? { backgroundColor: color, borderColor: color } : null]}>
        <Ionicons name={icon} size={25} color={color ? colors.ink : colors.coral} />
      </View>
      <Text style={styles.label} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: "center", gap: 5, width: 84, paddingVertical: 6, borderRadius: 18 },
  active: { backgroundColor: colors.dusk },
  icon: { width: 54, height: 54, borderRadius: 17, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel },
  label: { fontFamily: fonts.strong, fontSize: 13, lineHeight: 17, color: colors.cream, textAlign: "center" },
});
