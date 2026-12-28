import React, { useEffect, useRef } from "react";
import { Animated, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts } from "@/constants/theme";
import { playMusic } from "@/lib/audio";
import { usePlayer } from "@/lib/player";
import type { Progress } from "@/lib/story";
import Backdrop from "./Backdrop";
import Button from "./Button";
import Friends from "./Friends";

export default function EndingScreen({ progress, background }: { progress: Progress; background: string }) {
  const { begin, toTitle } = usePlayer();
  const insets = useSafeAreaInsets();
  const show = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    playMusic(null);
    Animated.timing(show, { toValue: 1, duration: 1100, useNativeDriver: true }).start();
  }, [show]);

  return (
    <View style={styles.screen}>
      <Backdrop name={background} />
      <Animated.View style={[styles.veil, { opacity: show }]}>
        <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 }]}>
          <Text style={styles.kicker}>Ending</Text>
          <Text style={styles.title}>{progress.ended?.title}</Text>
          {!!progress.ended?.text && <Text style={styles.text}>{progress.ended.text}</Text>}
          <View style={styles.column}>
            <Friends progress={progress} />
            <View style={styles.actions}>
              <Button main label="Play again" icon="refresh" onPress={() => begin()} />
              <Button label="Back to the title" icon="exit-outline" onPress={toTitle} />
            </View>
          </View>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ink },
  veil: { flex: 1, backgroundColor: "rgba(23, 18, 43, 0.82)" },
  content: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  kicker: { fontFamily: fonts.strong, fontSize: 16, color: colors.coral },
  title: { fontFamily: fonts.title, fontSize: 42, lineHeight: 54, color: colors.cream, textAlign: "center", marginTop: 4 },
  text: { fontFamily: fonts.text, fontSize: 18, lineHeight: 28, color: colors.cream, textAlign: "center", maxWidth: 420, marginTop: 10 },
  column: { width: "100%", maxWidth: 360, marginTop: 30, gap: 22 },
  actions: { gap: 10 },
});
