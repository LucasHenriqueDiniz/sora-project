import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "@/constants/theme";
import { click } from "@/lib/audio";

interface Props {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  /** The one action the screen is for. */
  main?: boolean;
}

export default function Button({ label, onPress, icon, main }: Props) {
  const tint = main ? colors.ink : colors.cream;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        click();
        onPress();
      }}
      style={(state) => {
        const hovered = (state as { hovered?: boolean }).hovered;
        return [styles.button, !icon && styles.plain, main && styles.main, (state.pressed || hovered) && (main ? styles.mainActive : styles.active)];
      }}
    >
      {icon && (
        <View style={styles.icon}>
          <Ionicons name={icon} size={19} color={main ? colors.ink : colors.coral} />
        </View>
      )}
      <Text style={[styles.label, { color: tint }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
    flexDirection: "row",
    alignItems: "center",
  },
  plain: { justifyContent: "center" },
  active: { backgroundColor: colors.dusk },
  main: { backgroundColor: colors.coral, borderColor: colors.coral },
  mainActive: { backgroundColor: "#ffb394" },
  icon: { width: 32 },
  label: { fontFamily: fonts.strong, fontSize: 17, flexShrink: 1 },
});
