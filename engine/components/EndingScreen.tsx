import React, { useEffect, useRef, useState } from "react";
import { Animated, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fill } from "@core/run.ts";
import type { Progress } from "@core/types.ts";
import { colors, fonts } from "@/constants/theme";
import { playMusic } from "@/lib/audio";
import { usePlayer } from "@/lib/player";
import { useWords } from "@/lib/words";
import Album from "./Album";
import Backdrop from "./Backdrop";
import Button from "./Button";
import Values from "./Values";
import Words from "./Words";

export default function EndingScreen({ progress }: { progress: Progress }) {
  const { bundle, endings, begin, toTitle } = usePlayer();
  const total = new Set(Object.values(bundle.story.scenes).flatMap((scene) => (scene.ending ? [scene.ending.title] : []))).size;
  const insets = useSafeAreaInsets();
  const words = useWords();
  const show = useRef(new Animated.Value(0)).current;
  const [album, setAlbum] = useState(false);

  useEffect(() => {
    playMusic(undefined);
    Animated.timing(show, { toValue: 1, duration: 1100, useNativeDriver: true }).start();
  }, [show]);

  return (
    <View style={styles.screen}>
      <Backdrop stage={progress.stage} />
      <Animated.View style={[styles.veil, { opacity: show }]}>
        <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 }]}>
          <Text style={styles.kicker}>{words.ending}</Text>
          <Text style={styles.title}>{progress.ended?.title}</Text>
          {!!progress.ended?.text && (
            <Text style={styles.text}>
              <Words text={fill(progress.ended.text, progress.values)} />
            </Text>
          )}
          <View style={styles.column}>
            <Values progress={progress} />
            {total > 1 && <Text style={styles.count}>{words.endingsCount(endings.length, total)}</Text>}
            <View style={styles.actions}>
              <Button main label={words.playAgain} icon="refresh" onPress={() => begin()} />
              <Button label={words.album} icon="images-outline" onPress={() => setAlbum(true)} />
              <Button label={words.toTitle} icon="exit-outline" onPress={toTitle} />
            </View>
          </View>
        </ScrollView>
      </Animated.View>
      {album && <Album onClose={() => setAlbum(false)} />}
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
  count: { fontFamily: fonts.strong, fontSize: 15, color: colors.haze, textAlign: "center" },
  actions: { gap: 10 },
});
