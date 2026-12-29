import { Monitor, Smartphone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { listen } from "./assets";
import { useStudio, write } from "./store";

/** The keys that reload a page would close the open project, and what was not saved with it. */
export function keepPage(event: KeyboardEvent) {
  if (event.key === "F5" || (event.ctrlKey && event.key.toLowerCase() === "r")) event.preventDefault();
}

/** The engine, running on top of the editor with the story as it is now, saved or not. */
export default function PlayOverlay({ from }: { from?: string }) {
  const { story, stop } = useStudio();
  const [state, setState] = useState<"looking" | "ready" | "missing">("looking");
  const [phone, setPhone] = useState(false);

  useEffect(() => {
    listen();
    localStorage.setItem("sora:preview", write(story));
    // Without the engine, the dev server answers with the editor's own page, which is not JSON.
    fetch("/player/player.json")
      .then((response) => response.json())
      .then(() => setState("ready"))
      .catch(() => setState("missing"));
    // The story is handed over once, when the engine opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && stop();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stop]);

  return (
    <div className="player">
      <div className="player-bar">
        <span>{from ? `Playing from “${story.scenes[from]?.name}”` : `Playing “${story.title}”`}</span>
        <div className="spacer" />
        <div className="switch">
          <button aria-pressed={!phone} aria-selected={!phone} onClick={() => setPhone(false)}>
            <Monitor size={15} /> Computer
          </button>
          <button aria-pressed={phone} aria-selected={phone} onClick={() => setPhone(true)}>
            <Smartphone size={15} /> Phone
          </button>
        </div>
        <button className="button main" onClick={stop}>
          <X size={16} /> Back to the editor
        </button>
      </div>
      <div className="player-screen">
        {state === "ready" && (
          <iframe
            title="Sora Engine"
            className={phone ? "phone" : ""}
            src={`/player/index.html?preview${from ? `&from=${encodeURIComponent(from)}` : ""}`}
            allow="autoplay"
            onLoad={(event) => {
              const game = event.currentTarget.contentWindow;
              game?.addEventListener("keydown", keepPage);
              game?.focus();
            }}
          />
        )}
        {state === "missing" && (
          <div className="player-missing">
            <h2>The engine is not built yet</h2>
            <p>
              Run <code>npm run build:player</code> inside <code>editor/</code> once, then press play again.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
