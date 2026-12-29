import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "@/constants/theme";
import { letGo } from "@/lib/keys";

interface Props {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

/** The buttons in the corners of the screen. */
export default function RoundButton({ icon, label, onPress, style }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        letGo();
        onPress();
      }}
      style={(state) => [styles.button, (state.pressed || (state as { hovered?: boolean }).hovered) && styles.active, style]}
    >
      <Ionicons name={icon} size={22} color={colors.cream} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
  },
  active: { backgroundColor: colors.dusk },
});
