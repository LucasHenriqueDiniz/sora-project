import { ArrowLeft, BookOpen, Clapperboard, Code2, Images, Maximize2, Minus, Play, Redo2, Share, Sparkles, Undo2, Waypoints, X } from "lucide-react";
import { Component, useEffect, useState, type ReactNode } from "react";
import { CARD_STYLE } from "@core/pages.ts";
import { takePhotos } from "./art";
import ArtView from "./ArtView";
import { desktop } from "./disk";
import Export from "./Export";
import FlowView from "./FlowView";
import Inspector from "./Inspector";
import Player, { keepPage } from "./Player";
import Problems from "./Problems";
import ScriptView from "./ScriptView";
import StageView from "./StageView";
import StoryView from "./StoryView";
import { useStudio, type View } from "./store";
import Welcome from "./Welcome";
import WithAI from "./WithAI";

const VIEWS: [View, string, typeof BookOpen, string][] = [
  ["flow", "Flow", Waypoints, "The whole story, scene by scene"],
  ["stage", "Stage", Clapperboard, "Direct a scene: who is there, what they feel, what they say"],
  ["art", "Art", Images, "Pictures, music and games: what there is and what is missing"],
  ["script", "Script", Code2, "The same story as text"],
  ["story", "Story", BookOpen, "Title screen, what the story remembers, credits"],
];

export default function App() {
  const { path, view, playing, project } = useStudio();
  useShortcuts();
  useCarefulClosing();
  useSmallPeople();
  useEffect(() => void takePhotos(project), [project]);
  return (
    <div className="studio">
      <style>{CARD_STYLE}</style>
      <Header />
      {path === null ? (
        <Welcome />
      ) : (
        <>
          <div className="workspace">
            <Safe key={view}>
              {view === "flow" && <FlowView />}
              {view === "stage" && <StageView />}
              {view === "script" && <ScriptView />}
              {view === "art" && <ArtView />}
              {view === "story" && <StoryView />}
              {(view === "flow" || view === "stage") && <Inspector picture={view === "flow"} />}
            </Safe>
          </div>
          <Problems />
        </>
      )}
      {playing && <Player />}
      <Toast />
    </div>
  );
}

/** When a view breaks, the rest of the editor stays, and says what happened. */
class Safe extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError = (error: Error) => ({ error });
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="broken" role="alert">
        <h2>This part of the editor broke</h2>
        <p>The story is safe: everything you did is already in its files.</p>
        <code>{error.message}</code>
        <button className="button main" onClick={() => this.setState({ error: undefined })}>
          Try again
        </button>
      </div>
    );
  }
}

function Header() {
  const { path, project, view, past, future, setView, undo, redo, close, play } = useStudio();
  const [open, setOpen] = useState<"export" | "ai" | null>(null);
  if (path === null && !desktop) return null;
  return (
    <header className="header" data-tauri-drag-region>
      {path !== null && (
        <>
          <button className="icon-button" aria-label="Close the story" title="Close the story" onClick={() => void close()}>
            <ArrowLeft size={18} />
          </button>
          <h1 className="project-name">{project.story.title}</h1>
          <nav className="switch" aria-label="Views">
            {VIEWS.map(([id, label, Icon, about]) => (
              <button key={id} aria-current={view === id} title={about} onClick={() => setView(id)}>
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
          <button className="button" title="Write scenes with ChatGPT, Claude or any other" onClick={() => setOpen("ai")}>
            <Sparkles size={15} /> With an AI
          </button>
          <button className="button" title="Turn the story into a game to send to someone" onClick={() => setOpen("export")}>
            <Share size={15} /> Export
          </button>
          <button className="button main" title="Play from the title (F5)" onClick={() => void play()}>
            <Play size={15} fill="currentColor" /> Play
          </button>
        </>
      )}
      {desktop && <WindowButtons />}
      {open === "export" && path !== null && <Export onClose={() => setOpen(null)} />}
      {open === "ai" && path !== null && <WithAI onClose={() => setOpen(null)} />}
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

/** A picture as wide as it is tall, such as a cat's, is not a person standing up. */
function useSmallPeople() {
  useEffect(() => {
    const onLoad = ({ target }: Event) => {
      if (target instanceof HTMLImageElement && target.parentElement?.classList.contains("actor")) target.parentElement.classList.toggle("small", target.naturalWidth >= target.naturalHeight);
    };
    document.addEventListener("load", onLoad, true);
    return () => document.removeEventListener("load", onLoad, true);
  }, []);
}

/** The last change is still on its way to the disk for a moment. Closing waits for it. */
function useCarefulClosing() {
  useEffect(() => {
    if (!desktop) {
      // A browser can only ask if that is what they want, and by then it is written.
      const onLeave = (event: Event) => useStudio.getState().save() && event.preventDefault();
      const onHide = () => document.hidden && useStudio.getState().save();
      window.addEventListener("beforeunload", onLeave);
      document.addEventListener("visibilitychange", onHide);
      return () => {
        window.removeEventListener("beforeunload", onLeave);
        document.removeEventListener("visibilitychange", onHide);
      };
    }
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
    // A longer one takes longer to read.
    const timer = setTimeout(clear, 1600 + message.length * 45);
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
