import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "@/constants/theme";
import { usePlayer } from "@/lib/player";

export default function Notices({ top }: { top: number }) {
  const notices = usePlayer((state) => state.notices);
  return (
    <View style={[styles.list, { top }]} pointerEvents="none">
      {notices.map((notice) => (
        <Notice key={notice.id} id={notice.id} text={notice.text} />
      ))}
    </View>
  );
}

function Notice({ id, text }: { id: number; text: string }) {
  const show = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.sequence([
      Animated.timing(show, { toValue: 1, duration: 250, useNativeDriver: true }),
      Animated.delay(2400),
      Animated.timing(show, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]);
    animation.start(({ finished }) => finished && usePlayer.getState().dismiss(id));
    return () => animation.stop();
  }, [id, show]);

  return (
    <Animated.View
      style={[styles.notice, { opacity: show, transform: [{ translateY: show.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) }] }]}
    >
      <Text style={styles.text}>{text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  list: { position: "absolute", left: 0, right: 0, alignItems: "center", gap: 8, zIndex: 5 },
  notice: { backgroundColor: colors.sky, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 9 },
  text: { fontFamily: fonts.strong, fontSize: 15, color: colors.ink },
});
