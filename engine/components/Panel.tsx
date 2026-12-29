import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useRef } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "@/constants/theme";
import { useWords } from "@/lib/words";

interface Props {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Opens at the bottom, where the newest is. */
  fromTheEnd?: boolean;
}

/** A sheet over the game. Closes on the X, on a tap outside, on Esc and on Android's back button. */
export default function Panel({ title, onClose, children, fromTheEnd }: Props) {
  const words = useWords();
  const list = useRef<ScrollView>(null);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={words.close} />
        <View style={styles.panel}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={words.close}>
              <Ionicons name="close" size={26} color={colors.haze} />
            </Pressable>
          </View>
          <ScrollView ref={list} onContentSizeChange={() => fromTheEnd && list.current?.scrollToEnd({ animated: false })} contentContainerStyle={styles.body}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(15, 10, 32, 0.66)", alignItems: "center", justifyContent: "center", padding: 18 },
  panel: {
    width: "100%",
    maxWidth: 400,
    maxHeight: "92%",
    borderRadius: 26,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.night,
  },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 24, paddingTop: 20 },
  title: { fontFamily: fonts.title, fontSize: 24, color: colors.cream, flexShrink: 1 },
  body: { padding: 24, paddingTop: 16, gap: 12 },
});
