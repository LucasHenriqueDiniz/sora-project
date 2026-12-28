import { getCurrentWindow } from "@tauri-apps/api/window";
import { ArrowLeft, Code2, Download, Minus, Play, Redo2, Save, Square, Undo2, Workflow, X } from "lucide-react";
import { desktop, download } from "./storage";
import { useStudio, write } from "./store";

/** The bar on top. In the desktop app it is also the window's title bar. */
export default function Header({ onLeave }: { onLeave: (leave: () => void) => void }) {
  const { project, story, saved, past, future, view, save, undo, redo, setView, play, close } = useStudio();
  const dirty = story !== saved;
  if (!project && !desktop) return null;

  return (
    <header className="header" data-tauri-drag-region>
      {project ? (
        <>
          <button className="icon-button" title="Close the project" aria-label="Close the project" onClick={() => onLeave(close)}>
            <ArrowLeft size={18} />
          </button>
          <div className="project-name" data-tauri-drag-region>
            {project.name}
            {dirty && <span className="dirty" title="Not saved yet" />}
          </div>
          <div className="switch" role="tablist">
            <button role="tab" aria-selected={view === "nodes"} onClick={() => setView("nodes")}>
              <Workflow size={15} /> Scenes
            </button>
            <button role="tab" aria-selected={view === "code"} onClick={() => setView("code")}>
              <Code2 size={15} /> Code
            </button>
          </div>
          <div className="spacer" data-tauri-drag-region />
          <button className="icon-button" title="Undo (Ctrl+Z)" aria-label="Undo" disabled={!past.length} onClick={undo}>
            <Undo2 size={17} />
          </button>
          <button className="icon-button" title="Redo (Ctrl+Y)" aria-label="Redo" disabled={!future.length} onClick={redo}>
            <Redo2 size={17} />
          </button>
          {!desktop && (
            <button className="icon-button" title="Download the story" aria-label="Download the story" onClick={() => download(project.name, write(story))}>
              <Download size={17} />
            </button>
          )}
          <button className="button" title="Save (Ctrl+S)" disabled={!dirty} onClick={save}>
            <Save size={16} /> {dirty ? "Save" : "Saved"}
          </button>
          <button className="button main" title="Play the story (F5)" onClick={() => play()}>
            <Play size={16} fill="currentColor" /> Play
          </button>
        </>
      ) : (
        <div className="spacer" data-tauri-drag-region />
      )}
      {desktop && (
        <div className="window-buttons">
          <button aria-label="Minimize" onClick={() => getCurrentWindow().minimize()}>
            <Minus size={16} />
          </button>
          <button aria-label="Maximize" onClick={() => getCurrentWindow().toggleMaximize()}>
            <Square size={13} />
          </button>
          <button aria-label="Close" className="close" onClick={() => getCurrentWindow().close()}>
            <X size={17} />
          </button>
        </div>
      )}
    </header>
  );
}
