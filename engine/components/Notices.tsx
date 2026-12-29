import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text } from "react-native";
import { colors, fonts } from "@/constants/theme";
import { usePlayer } from "@/lib/player";

/** Short messages that come and go by themselves. */
export default function Notices() {
  const notices = usePlayer((state) => state.notices);
  return notices.map((notice) => <Notice key={notice.id} id={notice.id} text={notice.text} />);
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
  notice: { backgroundColor: colors.sky, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 9 },
  text: { fontFamily: fonts.strong, fontSize: 15, color: colors.ink, textAlign: "center" },
});
