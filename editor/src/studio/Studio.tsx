import { useEffect, useState } from "react";
import CodeView from "./CodeView";
import Dialog from "./Dialog";
import Header from "./Header";
import Inspector from "./Inspector";
import NodesView from "./NodesView";
import PlayOverlay, { keepPage } from "./PlayOverlay";
import Problems from "./Problems";
import { desktop } from "./storage";
import { useStudio } from "./store";
import Welcome from "./Welcome";
import "./studio.css";

export default function Studio() {
  const project = useStudio((state) => state.project);
  const view = useStudio((state) => state.view);
  const playing = useStudio((state) => state.playing);
  const { leaving, ask, cancel, discard, saveAndLeave } = useUnsavedGuard();
  useShortcuts();

  return (
    <div className="studio">
      <Header onLeave={ask} />
      {project ? (
        <>
          <main className="workspace">
            <div className="canvas">{view === "nodes" ? <NodesView /> : <CodeView />}</div>
            <Inspector />
          </main>
          <Problems />
        </>
      ) : (
        <Welcome />
      )}
      {playing && <PlayOverlay from={playing.from} />}
      {leaving && (
        <Dialog title="Save before leaving?" onClose={cancel}>
          <p>“{project?.name}” has changes that are not saved yet.</p>
          <div className="actions">
            <button className="button quiet" onClick={discard}>
              Leave without saving
            </button>
            <button className="button main" onClick={saveAndLeave} autoFocus>
              Save and leave
            </button>
          </div>
        </Dialog>
      )}
      <Toast />
    </div>
  );
}

const isDirty = () => {
  const { project, story, saved } = useStudio.getState();
  return Boolean(project) && story !== saved;
};

/** Every way out, from closing the project to closing the window, asks first when something is not saved. */
function useUnsavedGuard() {
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const ask = (leave: () => void) => (isDirty() ? setLeaving(() => leave) : leave());

  useEffect(() => {
    if (!desktop) {
      const warn = (event: BeforeUnloadEvent) => isDirty() && event.preventDefault();
      window.addEventListener("beforeunload", warn);
      return () => window.removeEventListener("beforeunload", warn);
    }
    const listening = import("@tauri-apps/api/window").then(({ getCurrentWindow }) => {
      const current = getCurrentWindow();
      return current.onCloseRequested((event) => {
        if (!isDirty()) return;
        event.preventDefault();
        setLeaving(() => () => current.destroy());
      });
    });
    return () => void listening.then((stop) => stop());
  }, []);

  return {
    leaving,
    ask,
    cancel: () => setLeaving(null),
    discard: () => {
      leaving?.();
      setLeaving(null);
    },
    saveAndLeave: async () => {
      if (await useStudio.getState().save()) leaving?.();
      setLeaving(null);
    },
  };
}

function useShortcuts() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { project, playing, view, save, undo, redo, play } = useStudio.getState();
      if (!project) return;
      keepPage(event);
      if (playing) return;
      const key = event.key.toLowerCase();
      const control = event.ctrlKey || event.metaKey;
      if (control && key === "s") save();
      else if (event.key === "F5") play();
      // The code view has its own undo while the text is being typed.
      else if (control && key === "z" && view === "nodes") event.shiftKey ? redo() : undo();
      else if (control && key === "y" && view === "nodes") redo();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

function Toast() {
  const { error, message, clear } = useStudio();
  useEffect(() => {
    if (!message || error) return;
    const timer = setTimeout(clear, 1800);
    return () => clearTimeout(timer);
  }, [message, error, clear]);

  if (!error && !message) return null;
  return (
    <div className={error ? "toast error" : "toast"} role={error ? "alert" : "status"}>
      <span>{error ?? message}</span>
      {error && (
        <button className="link" onClick={clear}>
          Close
        </button>
      )}
    </div>
  );
}
