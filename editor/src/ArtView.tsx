import { Pause, Play, Plus } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { FOLDERS } from "@core/project.ts";
import { humanize } from "@core/script.ts";
import type { Story } from "@core/types.ts";
import { addressOf, listen } from "./art";
import { freeName, slug, useStudio } from "./store";
import { Dialog, Field } from "./ui";

type Folder = keyof typeof FOLDERS;

/** How many times the story uses each file: `place:street`, `face:rin/happy`, `sound:bell`. */
function count(story: Story): Record<string, number> {
  const uses: Record<string, number> = {};
  const add = (key: string) => (uses[key] = (uses[key] ?? 0) + 1);
  if (story.cover) add(`place:${story.cover}`);
  if (story.theme) add(`music:${story.theme}`);
  for (const scene of Object.values(story.scenes)) {
    for (const step of [...scene.steps, ...(scene.choices ?? []).flatMap((choice) => choice.steps)]) {
      if (step.do === "place") add(`place:${step.place}`);
      if (step.do === "music" && step.name) add(`music:${step.name}`);
      if (step.do === "sound") add(`sound:${step.name}`);
      if (step.do === "say" && step.voice) add(`voice:${step.voice}`);
      if (step.do === "show") add(`face:${step.who}/${step.face ?? "neutral"}`);
      if (step.do === "say" && step.who && step.face) add(`face:${step.who}/${step.face}`);
    }
  }
  return uses;
}

const times = (number: number | undefined) => (number ? `used ${number === 1 ? "once" : `${number} times`}` : "not used yet");

/** All the art and sound of the story, to look at and to add to. */
export default function ArtView() {
  const { project } = useStudio();
  const { story, library } = project;
  const uses = count(story);
  const [meeting, setMeeting] = useState(false);
  const people = [...new Set([...Object.keys(story.people), ...Object.keys(library.people)])];

  return (
    <div className="page">
      <Section title="Places" add={<Add folder="places" label="Places" />}>
        <div className="gallery">
          {Object.entries(library.places).map(([id, file]) => (
            <figure key={id}>
              <img src={addressOf(file)} alt="" loading="lazy" />
              <figcaption>
                <b>{humanize(id)}</b> <code>{id}</code>
                <small>{times(uses[`place:${id}`])}</small>
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section
        title="People"
        add={
          <button className="button" onClick={() => setMeeting(true)}>
            <Plus size={16} /> Someone new
          </button>
        }
      >
        {people.map((who) => (
          <div className="person" key={who}>
            <div className="person-head">
              <h3>{story.people[who]?.name ?? who}</h3>
              <code>{who}</code>
              <div className="spacer" />
              <Add folder="people" who={who} label={`Faces of ${story.people[who]?.name ?? who}`} />
            </div>
            <div className="faces">
              {Object.entries(library.people[who] ?? {}).map(([face, file]) => (
                <figure key={face}>
                  <img
                    src={addressOf(file)}
                    alt=""
                    loading="lazy"
                    onLoad={({ currentTarget: image }) => image.classList.toggle("small", image.naturalWidth >= image.naturalHeight)}
                  />
                  <figcaption>
                    <b>{humanize(face)}</b>
                    <small>{times(uses[`face:${who}/${face}`])}</small>
                  </figcaption>
                </figure>
              ))}
              {!library.people[who] && <p className="hint">No pictures yet. The first one can be called neutral.</p>}
            </div>
          </div>
        ))}
      </Section>

      <div className="sound-columns">
        {(
          [
            ["music", "Music", "music"],
            ["sounds", "Sounds", "sound"],
            ["voices", "Voices", "voice"],
          ] as const
        ).map(([folder, title, key]) => (
          <Section key={folder} title={title} add={<Add folder={folder} label={title} />}>
            <ul className="sounds">
              {Object.entries(library[folder]).map(([id, file]) => (
                <li key={id}>
                  <button className="icon-button" aria-label={`Listen to ${humanize(id)}`} onClick={() => listen(file)}>
                    <Play size={14} />
                  </button>
                  <span>{humanize(id)}</span>
                  <small>{times(uses[`${key}:${id}`])}</small>
                </li>
              ))}
              {!Object.keys(library[folder]).length && <li className="hint">None yet.</li>}
            </ul>
          </Section>
        ))}
      </div>
      <button className="button quiet" onClick={() => listen()}>
        <Pause size={15} /> Stop the sound
      </button>
      {meeting && <NewPerson onClose={() => setMeeting(false)} />}
    </div>
  );
}

function Section({ title, add, children }: { title: string; add: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="section-head">
        <h2>{title}</h2>
        {add}
      </div>
      {children}
    </section>
  );
}

/** Copies files into the story's folder, named so the script can call them. */
function Add({ folder, who, label }: { folder: Folder; who?: string; label: string }) {
  const { project, bring, fail, say } = useStudio();
  const input = useRef<HTMLInputElement>(null);
  const { kinds } = FOLDERS[folder];

  const take = async (files: File[]) => {
    const names: string[] = [];
    try {
      for (const file of files) {
        const kind = file.name.split(".").pop()!.toLowerCase();
        if (!(kinds as readonly string[]).includes(kind)) throw new Error(`${file.name} is not one of: ${kinds.join(", ")}.`);
        const inside = folder === "people" ? project.library.people[who!] ?? {} : project.library[folder];
        const id = freeName(slug(file.name.slice(0, -kind.length - 1), "-") || "file", [...Object.keys(inside), ...names], "-");
        await bring([folder, who, `${id}.${kind}`].filter(Boolean).join("/"), new Uint8Array(await file.arrayBuffer()));
        names.push(id);
      }
      say(`Added ${names.join(", ")}`);
    } catch (error) {
      fail(error);
    }
  };

  return (
    <>
      <button className="button" onClick={() => input.current?.click()}>
        <Plus size={16} /> Add
      </button>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        aria-label={`Add to ${label}`}
        accept={kinds.map((kind) => `.${kind}`).join(",")}
        onChange={(event) => {
          void take([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
    </>
  );
}

function NewPerson({ onClose }: { onClose: () => void }) {
  const { project, edit } = useStudio();
  const [name, setName] = useState("");
  const id = slug(name);
  const taken = id in project.story.people;
  return (
    <Dialog title="Someone new" onClose={onClose}>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!id || taken) return;
          edit((draft) => (draft.people[id] = { name: name.trim() }));
          onClose();
        }}
      >
        <Field label="Name">
          <input autoFocus value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        {id && !taken && (
          <p className="hint">
            The script calls them <code>{id}</code>
          </p>
        )}
        {taken && <p className="form-error">Someone is already called {id}.</p>}
        <div className="actions">
          <button className="button main" disabled={!id || taken}>
            Create
          </button>
        </div>
      </form>
    </Dialog>
  );
}
