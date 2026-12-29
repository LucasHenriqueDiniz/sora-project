import { ExternalLink, FolderOpen, PackageCheck, Share } from "lucide-react";
import { useState } from "react";
import { buildGame, gameName } from "@core/export.ts";
import { addressOf } from "./art";
import { disk } from "./disk";
import { useStudio } from "./store";
import { Dialog } from "./ui";

type State = { at: "ready" } | { at: "working" } | { at: "done"; file: string; size: number } | { at: "failed"; why: string };

/** Reads a file by its address. The server answers with a page when there is none, so the type is checked too. */
async function read(address: string | undefined): Promise<Uint8Array> {
  const response = await fetch(address ?? "");
  if (!response.ok) throw new Error(`Could not read ${address}.`);
  return new Uint8Array(await response.arrayBuffer());
}

/** Turns the open story into one file that plays on its own. */
export default function Export({ onClose }: { onClose: () => void }) {
  const { project, problems } = useStudio();
  const [state, setState] = useState<State>({ at: "ready" });
  const errors = problems.filter((problem) => problem.level === "error").length;
  const name = gameName(project.story.title);

  const make = async () => {
    setState({ at: "working" });
    try {
      const built = await fetch("/player/player.json").then((response) => response.json()).catch(() => null);
      if (!built) throw new Error("The engine is not built yet. Run npm run build:player inside editor/, then try again.");
      const game = await buildGame(project, read, (file) => read(addressOf(file)));
      setState({ at: "done", file: await disk.saveGame(name, game), size: game.length });
    } catch (error) {
      setState({ at: "failed", why: (error as Error).message });
    }
  };
  const show = (file: string, how: "folder" | "game") =>
    void disk.showGame(file, how).catch((error: Error) => setState({ at: "failed", why: error.message }));

  if (state.at === "done") {
    return (
      <Dialog title="The game is ready" onClose={onClose}>
        <div className="form export-done">
          <PackageCheck size={40} />
          <p>
            <strong>{state.file.split(/[\\/]/).pop()}</strong>
            <span>{(state.size / 1e6).toFixed(1)} MB</span>
          </p>
          <p className="hint">
            It is in <code>{state.file}</code>
          </p>
          <p className="hint">Send this file to someone, or put it on a site. It opens in the browser.</p>
          <div className="actions">
            <button className="button" onClick={() => show(state.file, "game")}>
              <ExternalLink size={16} /> Open the game
            </button>
            <button className="button main" autoFocus onClick={() => show(state.file, "folder")}>
              <FolderOpen size={16} /> Show in the folder
            </button>
          </div>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog title="Export the game" onClose={onClose}>
      <div className="form">
        <p>The whole game in one file: the story, the art and the sound. Whoever gets it only has to open it.</p>
        <p className="hint">
          It goes to your Downloads folder as <code>{name}</code>
        </p>
        {errors > 0 && <p className="form-error">The story still has {errors === 1 ? "an error" : `${errors} errors`}. The game opens, but it can stop halfway.</p>}
        {state.at === "failed" && (
          <p className="form-error" role="alert">
            {state.why}
          </p>
        )}
        <div className="actions">
          <button className="button quiet" onClick={onClose}>
            Cancel
          </button>
          <button className="button main" autoFocus disabled={state.at === "working"} onClick={() => void make()}>
            <Share size={16} /> {state.at === "working" ? "Putting it together..." : errors ? "Export anyway" : "Export"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
