import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Asset } from "expo-asset";
import { StatusBar } from "expo-status-bar";
import EndingScreen from "@/components/EndingScreen";
import Stage from "@/components/Stage";
import TitleScreen from "@/components/TitleScreen";
import { colors } from "@/constants/theme";
import { backgrounds } from "@/data/backgrounds";
import { characters } from "@/data/characters";
import { usePlayer } from "@/lib/player";
import { currentBackground, type Story } from "@/lib/story";

export default function Game() {
  const { ready, screen, story, progress, load } = usePlayer();
  const [title, setTitle] = useState(false);

  useEffect(() => {
    load();
    Asset.loadAsync(backgrounds.title)
      .catch(() => {})
      .finally(() => setTitle(true));
  }, [load]);

  // Fetches the pictures while the player reads the title, so no scene opens empty.
  useEffect(() => {
    if (ready) Asset.loadAsync(pictures(story)).catch(() => {});
  }, [ready, story]);

  if (!ready || !title) return <View style={{ flex: 1, backgroundColor: colors.ink }} />;
  return (
    <>
      <StatusBar style="light" />
      {screen === "title" || !progress ? (
        <TitleScreen />
      ) : progress.ended ? (
        <EndingScreen progress={progress} background={currentBackground(story, progress)} />
      ) : (
        <Stage progress={progress} />
      )}
    </>
  );
}

function pictures(story: Story): number[] {
  const scenes = Object.values(story.scenes);
  const places = scenes.flatMap((scene) => [scene.background, ...scene.lines.map((line) => line.background ?? "")]);
  const people = scenes.flatMap((scene) => (scene.characters ?? []).map((character) => character.id));
  return [
    ...[...new Set(places)].map((name) => backgrounds[name as keyof typeof backgrounds]),
    ...[...new Set(people)].flatMap((id) => Object.values(characters[id]?.emotions ?? {}).map((emotion) => emotion.image)),
  ].filter(Boolean);
}
