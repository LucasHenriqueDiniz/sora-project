import React, { useEffect } from "react";
import { Platform, type StyleProp, type ViewStyle } from "react-native";
import { isTyping } from "@/lib/keys";
import { useSettings } from "@/lib/settings";
import { useWords } from "@/lib/words";
import RoundButton from "./RoundButton";

const toggle = () => useSettings.setState(({ muted }) => ({ muted: !muted }));

/** Turns every sound off and on with one tap, or with M. The volumes stay as they were. */
export default function MuteButton({ style }: { style?: StyleProp<ViewStyle> }) {
  const muted = useSettings((state) => state.muted);
  const words = useWords();
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "m" && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !isTyping(event)) toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return <RoundButton icon={muted ? "volume-mute" : "volume-high"} label={muted ? words.soundOn : words.soundOff} onPress={toggle} style={style} />;
}
