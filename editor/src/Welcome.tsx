import { FolderOpen, Plus, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { desktop, disk, forget, openSample, pickFolder, SAMPLES, storiesFolder, type Known } from "./disk";
import { openStory, useStudio } from "./store";
import { Dialog, Field } from "./ui";
import sky from "../../stories/a-day-with-rin/places/sunset-sky.webp";

export default function Welcome() {
  const [known, setKnown] = useState<Known[]>([]);
  const [creating, setCreating] = useState(false);
  const { fail } = useStudio();
  const refresh = () => void disk.list().then(setKnown).catch(fail);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(refresh, []);

  const openFolder = async () => {
    const folder = await pickFolder("Open the folder of a story");
    if (folder) await openStory(folder);
  };
  const sample = async (name: keyof typeof SAMPLES) => {
    try {
      await openStory(await openSample(name, await storiesFolder()));
    } catch (error) {
      fail(error);
    }
  };

  return (
    <main className="welcome" style={{ backgroundImage: `url(${sky})` }}>
      <div className="welcome-shade" />
      <div className="welcome-content">
        <h1>Sora Engine</h1>
        <p className="lead">Write a visual novel scene by scene, then press play.</p>
        <div className="welcome-actions">
          <button className="button main big" onClick={() => setCreating(true)}>
            <Plus size={18} /> New story
          </button>
          {desktop && (
            <>
              <button className="button big" onClick={() => void openFolder()}>
                <FolderOpen size={18} /> Open a story
              </button>
            </>
          )}
        </div>
        {desktop && (
          <div className="welcome-samples">
            {Object.entries(SAMPLES).map(([name, label]) => (
              <button key={name} className="link" onClick={() => void sample(name as keyof typeof SAMPLES)}>
                <Sparkles size={15} /> {label}
              </button>
            ))}
          </div>
        )}
        {known.length > 0 && (
          <section className="recent">
            <h2>{desktop ? "Recent stories" : "Your stories"}</h2>
            <ul>
              {known.map(({ path, title }) => (
                <li key={path}>
                  <button className="recent-open" onClick={() => void openStory(path).then(refresh)}>
                    <strong>{title}</strong>
                    <span>{desktop ? path : `stories/${path}`}</span>
                  </button>
                  {desktop && (
                    <button className="icon-button" aria-label={`Take ${title} off this list`} onClick={() => (forget(path), refresh())}>
                      <X size={16} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {creating && <NewStory onClose={() => setCreating(false)} />}
    </main>
  );
}

function NewStory({ onClose }: { onClose: () => void }) {
  const { create } = useStudio();
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [folder, setFolder] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (desktop) void storiesFolder().then(setFolder);
  }, []);

  return (
    <Dialog title="New story" onClose={onClose}>
      <form
        className="form"
        onSubmit={async (event) => {
          event.preventDefault();
          try {
            await create(title.trim(), author.trim(), folder);
          } catch (problem) {
            setError((problem as Error).message);
          }
        }}
      >
        <Field label="Title">
          <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <Field label="Author">
          <input value={author} placeholder="Shown under the title" onChange={(event) => setAuthor(event.target.value)} />
        </Field>
        {desktop && (
          <Field label="Where to keep it">
            <div className="row">
              <input value={folder} onChange={(event) => setFolder(event.target.value)} />
              <button type="button" className="button" onClick={() => void pickFolder("Where to keep the story", folder).then((picked) => picked && setFolder(picked))}>
                Browse
              </button>
            </div>
          </Field>
        )}
        {error && <p className="form-error">{error}</p>}
        <div className="actions">
          <button type="button" className="button quiet" onClick={onClose}>
            Cancel
          </button>
          <button className="button main" disabled={!title.trim()}>
            Create
          </button>
        </div>
      </form>
    </Dialog>
  );
}
