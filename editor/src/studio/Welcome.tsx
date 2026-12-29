import { formatDistanceToNow } from "date-fns";
import { FolderOpen, Plus, Sparkles, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { backgroundUrl } from "./assets";
import Dialog from "./Dialog";
import { desktop, forget, pickFolder, pickProject, projectsFolder, recentProjects } from "./storage";
import { useStudio } from "./store";

export default function Welcome() {
  const { open, fail } = useStudio();
  const [creating, setCreating] = useState<"blank" | "sample" | null>(null);
  const [recent, setRecent] = useState(recentProjects);

  const attempt = (path: string) => open(path).catch(fail);
  const browse = async () => {
    try {
      const path = await pickProject();
      if (path) await open(path);
    } catch (error) {
      fail(error);
    }
  };

  return (
    <main className="welcome" style={{ backgroundImage: `url(${backgroundUrl("title")})` }}>
      <div className="welcome-shade" />
      <div className="welcome-content">
        <h1>Sora Engine</h1>
        <p className="lead">Write a visual novel scene by scene, then press play.</p>
        <div className="welcome-actions">
          <button className="button main big" onClick={() => setCreating("blank")}>
            <Plus size={18} /> New project
          </button>
          {desktop && (
            <button className="button big" onClick={browse}>
              <FolderOpen size={18} /> Open a project
            </button>
          )}
          <button className="button big" onClick={() => setCreating("sample")}>
            <Sparkles size={18} /> Start from the sample
          </button>
        </div>
        {recent.length > 0 && (
          <section className="recent">
            <h2>Recent projects</h2>
            <ul>
              {recent.map((project) => (
                <li key={project.path}>
                  <button className="recent-open" onClick={() => attempt(project.path)}>
                    <strong>{project.name}</strong>
                    <span>{desktop ? project.path : "In this browser"}</span>
                    <time>{formatDistanceToNow(project.openedAt, { addSuffix: true })}</time>
                  </button>
                  <button
                    className="icon-button"
                    title="Take it off this list. The project stays where it is."
                    aria-label={`Take ${project.name} off the list`}
                    onClick={() => {
                      forget(project.path);
                      setRecent(recentProjects());
                    }}
                  >
                    <X size={16} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {creating && <NewProject sample={creating === "sample"} onClose={() => setCreating(null)} />}
    </main>
  );
}

function NewProject({ sample, onClose }: { sample: boolean; onClose: () => void }) {
  const create = useStudio((state) => state.create);
  const [name, setName] = useState(sample ? "A Day with Rin" : "");
  const [author, setAuthor] = useState("");
  const [folder, setFolder] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    projectsFolder().then(setFolder, () => {});
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await create(folder, name.trim(), author.trim(), sample);
    } catch (problem) {
      setError((problem as Error).message);
    }
  };

  const browse = async () => {
    try {
      const picked = await pickFolder(folder);
      if (picked) setFolder(picked);
    } catch (problem) {
      setError((problem as Error).message);
    }
  };

  return (
    <Dialog title={sample ? "Start from the sample" : "New project"} onClose={onClose}>
      <form onSubmit={submit} className="form">
        <label>
          Name of the story
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="My visual novel" autoFocus required />
        </label>
        <label>
          Author
          <input value={author} onChange={(event) => setAuthor(event.target.value)} placeholder="Shown under the title" />
        </label>
        {desktop && (
          <label>
            Folder
            <div className="with-button">
              <input value={folder} onChange={(event) => setFolder(event.target.value)} required />
              <button type="button" className="button" onClick={browse}>
                Browse
              </button>
            </div>
            <small>The project gets a folder of its own in there.</small>
          </label>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="button" className="button quiet" onClick={onClose}>
            Cancel
          </button>
          <button className="button main" disabled={!name.trim()}>
            Create
          </button>
        </div>
      </form>
    </Dialog>
  );
}
