import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useRef } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, SHORT } from "@/constants/theme";
import { useScreen } from "@/lib/screen";
import { useWords } from "@/lib/words";
import Screen from "./Screen";

interface Props {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Opens at the bottom, where the newest is. */
  fromTheEnd?: boolean;
  /** Takes the room there is, for pictures. */
  wide?: boolean;
}

/** A sheet over the game. Closes on the X, on a tap outside, on Esc and on Android's back button. */
export default function Panel({ title, onClose, children, fromTheEnd, wide }: Props) {
  const words = useWords();
  const list = useRef<ScrollView>(null);
  const short = useScreen().height < SHORT;
  const insets = useSafeAreaInsets();

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Screen>
        <View style={[styles.overlay, wide && styles.high, { paddingLeft: insets.left + 18, paddingRight: insets.right + 18 }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={words.close} />
          <View style={[styles.panel, short && styles.low, wide && styles.wide]}>
            <View style={[styles.header, short && { paddingTop: 12 }]}>
              <Text style={styles.title}>{title}</Text>
              <Pressable testID="close" onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={words.close}>
                <Ionicons name="close" size={26} color={colors.haze} />
              </Pressable>
            </View>
            <ScrollView ref={list} onContentSizeChange={() => fromTheEnd && list.current?.scrollToEnd({ animated: false })} contentContainerStyle={styles.body}>
              {children}
            </ScrollView>
          </View>
        </View>
      </Screen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(15, 10, 32, 0.66)", alignItems: "center", justifyContent: "center", padding: 18 },
  // Its pages have more or less in them, and the buttons at the top have to stay where they are.
  high: { justifyContent: "flex-start", paddingTop: "4%" },
  panel: {
    width: "100%",
    maxWidth: 400,
    maxHeight: "92%",
    borderRadius: 26,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.night,
  },
  // What it lacks in height it has in width.
  low: { maxWidth: 640 },
  wide: { maxWidth: 1040 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 24, paddingTop: 20, paddingBottom: 8 },
  title: { fontFamily: fonts.title, fontSize: 24, color: colors.cream, flexShrink: 1 },
  body: { padding: 24, paddingTop: 8, gap: 12 },
});
