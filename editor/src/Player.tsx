import { Monitor, PencilLine, Smartphone, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { FOLDERS } from "@core/project.ts";
import { humanize } from "@core/script.ts";
import type { Progress } from "@core/types.ts";
import { addressOf, listen } from "./art";
import { useStudio } from "./store";

/** The keys that reload a page would close the open story. */
export function keepPage(event: KeyboardEvent) {
  if (event.key === "F5" || (event.ctrlKey && event.key.toLowerCase() === "r")) event.preventDefault();
}

/** The real engine, running on top of the editor. It follows the story as it changes. */
export default function Player() {
  const { project, files, playing, stop, select } = useStudio();
  const { story, library } = project;
  const [state, setState] = useState<"looking" | "ready" | "missing">("looking");
  const [phone, setPhone] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);

  const bundle = useMemo(() => {
    const paths = Object.keys(files).filter((file) => Object.hasOwn(FOLDERS, file.split("/")[0]));
    return JSON.stringify({ story, library, files: Object.fromEntries(paths.map((path) => [path, new URL(addressOf(path)!, location.href).href])) });
    // The addresses change with the files.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story, library, files]);
  // The engine notices when this changes, and stays on the same line. Another tab has another story.
  useMemo(() => sessionStorage.setItem("sora:preview", bundle), [bundle]);

  useEffect(() => {
    listen();
    // Without the engine, the server answers with the editor's own page, which is not JSON.
    fetch("/player/player.json")
      .then((response) => response.json())
      .then(() => setState("ready"))
      .catch(() => setState("missing"));
    const onMessage = (event: MessageEvent) => {
      if (event.origin === location.origin && event.data?.sora === "progress") setProgress(event.data.progress);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const query = playing?.scene ? `&scene=${encodeURIComponent(playing.scene)}&step=${playing.step ?? 0}` : "";
  const scene = progress && story.scenes[progress.scene];
  return (
    <div className="player">
      <div className="player-bar">
        <span>{story.title}</span>
        <div className="spacer" />
        <div className="switch">
          <button aria-pressed={!phone} onClick={() => setPhone(false)}>
            <Monitor size={15} /> Computer
          </button>
          <button aria-pressed={phone} onClick={() => setPhone(true)}>
            <Smartphone size={15} /> Phone
          </button>
        </div>
        <button className="button main" onClick={stop}>
          <X size={16} /> Back to the editor
        </button>
      </div>
      <div className="player-room">
        <div className="player-screen">
          {state === "ready" && (
            <iframe
              title="Sora Engine"
              className={phone ? "phone" : ""}
              src={`/player/index.html?preview${query}`}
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
                Run <code>npm run build:player</code> inside <code>editor/</code>, then press Play again.
              </p>
            </div>
          )}
        </div>
        {state === "ready" && (
          <aside className="player-side" aria-label="Where the story is">
            {scene ? (
              <>
                <h3>{scene.name}</h3>
                <button
                  className="button"
                  onClick={() => {
                    select(progress.scene, progress.step);
                    stop();
                  }}
                >
                  <PencilLine size={15} /> Edit this line
                </button>
                <dl>
                  {Object.entries(progress.values).map(([name, value]) => (
                    <div key={name} className={value === story.values[name]?.start ? "" : "changed"}>
                      <dt>{story.values[name]?.label ?? humanize(name)}</dt>
                      <dd>{typeof value === "boolean" ? (value ? "yes" : "no") : String(value)}</dd>
                    </div>
                  ))}
                  {progress.later.map((event, index) => (
                    <div key={index} className="changed">
                      <dt>{story.scenes[event.scene]?.name ?? event.scene}</dt>
                      <dd>{event.lines > 0 ? `in ${event.lines} lines` : "next"}</dd>
                    </div>
                  ))}
                </dl>
              </>
            ) : (
              <p className="hint">What the story remembers shows up here once it starts.</p>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
