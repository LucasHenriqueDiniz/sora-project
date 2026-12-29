import { ResizeMode, Video, type AVPlaybackStatus } from "expo-av";
import React, { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { humanize } from "@core/script.ts";
import { colors, fonts } from "@/constants/theme";
import { source, type Bundle } from "@/lib/bundle";
import { usePlayer } from "@/lib/player";
import { useSettings } from "@/lib/settings";
import { useWords } from "@/lib/words";
import Button from "./Button";

/** What the script plays is a video, and not a game. One that nobody made yet says what it will be. */
export const isFilm = ({ story, library }: Bundle, name: string) => library.videos?.[name] !== undefined || story.wanted?.[`videos/${name}`] !== undefined;

/** A browser that refuses to start a video says nothing. After this long, in milliseconds, the player gets a button. */
const PATIENCE = 1500;

/** A video over everything. The story goes on when it ends. */
export default function Film({ name, top }: { name: string; top: number }) {
  const { bundle, answer } = usePlayer();
  const words = useWords();
  const file = bundle.files[bundle.library.videos?.[name]];
  const volume = useSettings(({ muted, music }) => (muted ? 0 : music / 5));
  const video = useRef<Video>(null);
  const [still, setStill] = useState(false);
  const moved = useRef(false);
  const over = useRef(false);
  const leave = () => {
    if (over.current) return;
    over.current = true;
    answer();
  };

  useEffect(() => void video.current?.setVolumeAsync(volume).catch(() => {}), [volume]);
  useEffect(() => {
    const timer = setTimeout(() => setStill(!moved.current), PATIENCE);
    return () => clearTimeout(timer);
  }, []);
  // A phone already stops the video of an app nobody is looking at. A browser does not.
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onAway = () => void (document.hidden ? video.current?.pauseAsync() : video.current?.playAsync())?.catch(() => {});
    document.addEventListener("visibilitychange", onAway);
    return () => document.removeEventListener("visibilitychange", onAway);
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKeyUp = (event: KeyboardEvent) => event.key === "Escape" && leave();
    // Words that stand in for a video are read as any other line.
    const onKey = (event: KeyboardEvent) => file === undefined && !event.repeat && [" ", "Enter"].includes(event.key) && leave();
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("keydown", onKey);
    };
  });

  const follow = (status: AVPlaybackStatus) => {
    if (!status.isLoaded) return;
    if (status.positionMillis > 0) {
      moved.current = true;
      setStill(false);
    }
    if (status.didJustFinish) leave();
  };

  if (file === undefined) {
    return (
      <View testID="room" style={[styles.room, styles.empty]}>
        <Text style={styles.name}>{humanize(name)}</Text>
        <Text style={styles.about}>{bundle.story.wanted?.[`videos/${name}`]}</Text>
        <Button main label={words.goOn} onPress={leave} />
      </View>
    );
  }
  return (
    <View testID="room" style={styles.room}>
      <Video
        ref={video}
        source={source(file) as { uri: string } | number}
        style={StyleSheet.absoluteFill}
        videoStyle={styles.video}
        resizeMode={ResizeMode.CONTAIN}
        shouldPlay
        volume={volume}
        isMuted={volume === 0}
        onLoad={() => void video.current?.setVolumeAsync(volume).catch(() => {})}
        onPlaybackStatusUpdate={follow}
        // A video this phone cannot open never holds the story.
        onError={leave}
      />
      {still && (
        <View style={[StyleSheet.absoluteFill, styles.empty]}>
          <Button main icon="play" label={words.playVideo} onPress={() => void video.current?.playAsync().catch(leave)} />
        </View>
      )}
      <View style={[styles.leave, { top }]}>
        <Button label={words.leaveVideo} icon="play-skip-forward-outline" onPress={leave} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { ...StyleSheet.absoluteFillObject, backgroundColor: "#000", zIndex: 7 },
  video: { width: "100%", height: "100%" },
  empty: { alignItems: "center", justifyContent: "center", gap: 16, padding: 28 },
  name: { fontFamily: fonts.title, fontSize: 30, lineHeight: 40, color: colors.cream },
  about: { fontFamily: fonts.text, fontSize: 17, lineHeight: 25, color: colors.haze, textAlign: "center", maxWidth: 460 },
  leave: { position: "absolute", right: 14 },
});
