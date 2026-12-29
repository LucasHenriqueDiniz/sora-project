import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { fileAt } from "@core/export.ts";
import { artOf, BUILT_IN, gamePage, standInGame } from "@core/games.ts";
import { humanize } from "@core/script.ts";
import type { Play, Progress, Value } from "@core/types.ts";
import { colors, fonts } from "@/constants/theme";
import { readData, readText } from "@/lib/bundle";
import { usePlayer } from "@/lib/player";
import { useWords } from "@/lib/words";
import Button from "./Button";
import GameRoom from "./GameRoom";

/** A game in the middle of the story. The story waits for what it gives back. */
export default function Game({ play, progress, top }: { play: Play; progress: Progress; top: number }) {
  const { bundle, answer } = usePlayer();
  const words = useWords();
  const [page, setPage] = useState<string | null>(null);
  const [broken, setBroken] = useState<string | null>(null);

  useEffect(() => {
    let here = true;
    const { story, library, files } = bundle;
    const file = files[library.games[play.game]];
    const make = async () => {
      const html = file !== undefined ? await readText(file) : BUILT_IN[play.game]?.html ?? standInGame(story, play);
      const art = await Promise.all(
        artOf(html).map(async (path) => {
          const found = files[fileAt(library, path) ?? ""];
          return [path, found === undefined ? "" : await readData(found)];
        })
      );
      const start = story.values[play.value ?? ""]?.start;
      const wants = start === undefined ? "nothing" : (typeof start as "number" | "boolean" | "string");
      return gamePage(html, { values: progress.values, options: play.options ?? {}, wants, art: Object.fromEntries(art), language: (story.language ?? "en").slice(0, 2) });
    };
    make().then(
      (made) => here && setPage(made),
      (error: Error) => here && setBroken(error.message)
    );
    return () => {
      here = false;
    };
    // One game is one page, however many times the screen is drawn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play]);

  const onMessage = (text: string) => {
    try {
      const message = JSON.parse(text) as { sora?: string; result?: Value; error?: string };
      if (message.sora !== "game") return;
      if (message.error) setBroken(message.error);
      else answer(message.result);
    } catch {
      // Not from the game.
    }
  };
  /** Nobody gets stuck: not when they cannot win, nor when the game breaks. */
  const leave = () => answer(play.value === undefined ? undefined : typeof bundle.story.values[play.value]?.start === "boolean" ? false : typeof bundle.story.values[play.value]?.start === "number" ? 0 : "");

  return (
    <View testID="room" style={styles.room}>
      {page && !broken && <GameRoom page={page} title={humanize(play.game)} onMessage={onMessage} />}
      {broken && <Text style={styles.broken}>{broken}</Text>}
      <View style={[styles.leave, { top }]}>
        <Button label={words.leaveGame} icon="play-skip-forward-outline" onPress={leave} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(15, 10, 32, 0.5)", zIndex: 7, justifyContent: "center" },
  leave: { position: "absolute", right: 14 },
  broken: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: colors.cream, textAlign: "center", padding: 24 },
});
