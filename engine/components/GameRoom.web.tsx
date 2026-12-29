import React, { useEffect, useRef } from "react";

/** The page of a game, shut in a frame: it cannot reach the story, the saves or the editor. */
export default function GameRoom({ page, title, onMessage }: { page: string; title: string; onMessage: (text: string) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const listen = useRef(onMessage);
  listen.current = onMessage;
  useEffect(() => {
    const hear = (event: MessageEvent) => event.source === frame.current?.contentWindow && typeof event.data === "string" && listen.current(event.data);
    window.addEventListener("message", hear);
    return () => window.removeEventListener("message", hear);
  }, []);
  return (
    <iframe
      ref={frame}
      title={title}
      srcDoc={page}
      sandbox="allow-scripts"
      allow="autoplay"
      onLoad={() => frame.current?.focus()}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
    />
  );
}
