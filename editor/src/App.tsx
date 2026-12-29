import { ArrowLeft, BookOpen, Code2, Images, LayoutGrid, Maximize2, Minus, Play, Redo2, Share, Undo2, Waypoints, X } from "lucide-react";
import { useEffect, useState } from "react";
import ArtView from "./ArtView";
import BoardView from "./BoardView";
import { desktop } from "./disk";
import Export from "./Export";
import Inspector from "./Inspector";
import MapView from "./MapView";
import Player, { keepPage } from "./Player";
import Problems from "./Problems";
import ScriptView from "./ScriptView";
import StoryView from "./StoryView";
import { useStudio, type View } from "./store";
import Welcome from "./Welcome";

const VIEWS: [View, string, typeof BookOpen][] = [
  ["map", "Map", Waypoints],
  ["board", "Board", LayoutGrid],
  ["script", "Script", Code2],
  ["art", "Art", Images],
  ["story", "Story", BookOpen],
];

export default function App() {
  const { path, view, playing } = useStudio();
  useShortcuts();
  useCarefulClosing();
  return (
    <div className="studio">
      <Header />
      {path === null ? (
        <Welcome />
      ) : (
        <>
          <div className="workspace">
            {view === "map" && <MapView />}
            {view === "board" && <BoardView />}
            {view === "script" && <ScriptView />}
            {view === "art" && <ArtView />}
            {view === "story" && <StoryView />}
            {(view === "map" || view === "board") && <Inspector />}
          </div>
          <Problems />
        </>
      )}
      {playing && <Player />}
      <Toast />
    </div>
  );
}

function Header() {
  const { path, project, view, past, future, setView, undo, redo, close, play } = useStudio();
  const [exporting, setExporting] = useState(false);
  if (path === null && !desktop) return null;
  return (
    <header className="header" data-tauri-drag-region>
      {path !== null && (
        <>
          <button className="icon-button" aria-label="Close the story" onClick={() => void close()}>
            <ArrowLeft size={18} />
          </button>
          <h1 className="project-name">{project.story.title}</h1>
          <nav className="switch" aria-label="Views">
            {VIEWS.map(([id, label, Icon]) => (
              <button key={id} aria-current={view === id} onClick={() => setView(id)}>
                <Icon size={15} /> {label}
              </button>
            ))}
          </nav>
        </>
      )}
      <div className="spacer" data-tauri-drag-region />
      {path !== null && (
        <>
          <button className="icon-button" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!past.length} onClick={undo}>
            <Undo2 size={17} />
          </button>
          <button className="icon-button" aria-label="Redo" title="Redo (Ctrl+Y)" disabled={!future.length} onClick={redo}>
            <Redo2 size={17} />
          </button>
          <button className="button" onClick={() => setExporting(true)}>
            <Share size={15} /> Export
          </button>
          <button className="button main" title="Play from the title (F5)" onClick={() => void play()}>
            <Play size={15} fill="currentColor" /> Play
          </button>
        </>
      )}
      {desktop && <WindowButtons />}
      {exporting && path !== null && <Export onClose={() => setExporting(false)} />}
    </header>
  );
}

function WindowButtons() {
  const act = (what: "minimize" | "toggleMaximize" | "close") => void import("@tauri-apps/api/window").then(({ getCurrentWindow }) => getCurrentWindow()[what]());
  return (
    <div className="window-buttons">
      <button aria-label="Minimize" onClick={() => act("minimize")}>
        <Minus size={15} />
      </button>
      <button aria-label="Maximize" onClick={() => act("toggleMaximize")}>
        <Maximize2 size={13} />
      </button>
      <button className="close" aria-label="Close" onClick={() => act("close")}>
        <X size={16} />
      </button>
    </div>
  );
}

function useShortcuts() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { path, playing, undo, redo, play, stop, say } = useStudio.getState();
      if (path === null) return;
      keepPage(event);
      if (playing) return void (event.key === "Escape" && stop());
      const key = event.key.toLowerCase();
      const control = event.ctrlKey || event.metaKey;
      if (event.key === "F5") void play();
      else if (control && key === "s") say("It saves by itself, on every change");
      else if (control && key === "z") event.shiftKey ? redo() : undo();
      else if (control && key === "y") redo();
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    // Before the script's own undo, so there is only one history.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
}

/** The last change is still on its way to the disk for a moment. Closing waits for it. */
function useCarefulClosing() {
  useEffect(() => {
    if (!desktop) return;
    const listening = import("@tauri-apps/api/window").then(({ getCurrentWindow }) => {
      const current = getCurrentWindow();
      return current.onCloseRequested(async (event) => {
        event.preventDefault();
        const { path, close } = useStudio.getState();
        if (path !== null) await close();
        // When the disk refused the last change, the story stays open with the reason.
        if (useStudio.getState().path === null) await current.destroy();
      });
    });
    return () => void listening.then((stop) => stop());
  }, []);
}

function Toast() {
  const { error, message, clear } = useStudio();
  useEffect(() => {
    if (!message || error) return;
    const timer = setTimeout(clear, 2200);
    return () => clearTimeout(timer);
  }, [message, error, clear]);
  if (!error && !message) return null;
  return (
    <div className={error ? "toast error" : "toast"} role={error ? "alert" : "status"}>
      {error ?? message}
      {error && (
        <button className="link" onClick={clear}>
          Close
        </button>
      )}
    </div>
  );
}
