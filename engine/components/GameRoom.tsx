import React from "react";
import { WebView } from "react-native-webview";

/** The page of a game, shut in a view of its own. It never leaves this page. The scene shows through what the page does not paint. */
export default function GameRoom({ page, onMessage }: { page: string; title: string; onMessage: (text: string) => void }) {
  return (
    <WebView
      source={{ html: page }}
      originWhitelist={["about:*"]}
      onMessage={(event) => onMessage(event.nativeEvent.data)}
      mediaPlaybackRequiresUserAction={false}
      setSupportMultipleWindows={false}
      style={{ flex: 1, backgroundColor: "transparent" }}
    />
  );
}
