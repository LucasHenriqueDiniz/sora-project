import { ClipboardCopy, Play, Plus, Trash2 } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { listArt, type Folder, type Piece } from "@core/art.ts";
import { writeGameBrief } from "@core/brief.ts";
import { BUILT_IN } from "@core/games.ts";
import { MOODS, moodOf } from "@core/moods.ts";
import { FOLDERS } from "@core/project.ts";
import { everyStep } from "@core/run.ts";
import { humanize, slug } from "@core/script.ts";
import type { Person, Story } from "@core/types.ts";
import { addressOf, faceUrl, itemUrl, listen, placeUrl } from "./art";
import { freeName, useStudio } from "./store";
import { Field, NewPerson, NewThing, TextInput } from "./ui";

const kindOf = (name: string) => name.split(".").pop()!.toLowerCase();
const lastOf = (path: string) => path.split("/").pop()!;
const times = (uses: number) => (uses ? `used ${uses === 1 ? "once" : `${uses}×`}` : "not used yet");
const accept = (kinds: readonly string[]) => kinds.map((kind) => `.${kind}`).join(",");

/** All the art and sound of the story: what there is, and what still has to be made. */
export default function ArtView() {
  const { project, say } = useStudio();
  const { story, library } = project;
  const [making, setMaking] = useState<"people" | "places" | "games" | "videos" | null>(null);
  const all = listArt(project);
  const inside = (folder: Folder) => all.filter((piece) => piece.folder === folder);
  const missing = all.filter((piece) => !piece.file && !piece.spare);
  const people = [...new Set([...Object.keys(story.people), ...inside("people").map((piece) => piece.path.split("/")[1])])];

  return (
    <main className="page">
      <div className={missing.length ? "to-make" : "to-make done"}>
        {missing.length ? (
          <>
            <p>
              <b>{missing.length === 1 ? "One thing" : `${missing.length} things`} still to make.</b> The story plays without them: the game draws something in their place.
            </p>
            <button
              className="button"
              onClick={() =>
                void navigator.clipboard
                  .writeText(missing.map(({ path, about }) => `${path}${about ? `: ${about}` : ""}`).join("\n"))
                  .then(() => say("The list is copied, with the name each file should have"))
              }
            >
              <ClipboardCopy size={15} /> Copy the list
            </button>
          </>
        ) : (
          <p>Everything the story asks for is here.</p>
        )}
      </div>

      <Section title="People" add={<AddNew label="Someone new" onClick={() => setMaking("people")} />}>
        {people.map((who) => (
          <PersonCard key={who} who={who} pieces={all.filter((piece) => piece.path.startsWith(`people/${who}/`))} />
        ))}
        {!people.length && <p className="hint">Nobody yet. A name is enough to put someone in the story: they can be drawn later.</p>}
      </Section>

      <Section title="Places" add={<><AddFiles folder="places" label="Places" /> <AddNew label="Only a name" onClick={() => setMaking("places")} /></>}>
        <div className="gallery places">
          {inside("places").map((piece) => (
            <PieceCard key={piece.path} piece={piece} url={placeUrl(lastOf(piece.path))} />
          ))}
        </div>
      </Section>

      <Section title="Things" add={<AddFiles folder="items" label="Things" />} hint="What the player can carry. A value of the story shown as an item gets its picture from here, by its name.">
        <div className="gallery things">
          {inside("items").map((piece) => (
            <PieceCard key={piece.path} piece={piece} url={itemUrl(lastOf(piece.path))} />
          ))}
        </div>
      </Section>

      <Section title="Games" add={<><AddFiles folder="games" label="Games" /> <AddNew label="Only a name" onClick={() => setMaking("games")} /></>} hint="Each one is a web page in a single file. Three come with the engine, and an AI can write others from what is copied here.">
        <ul className="sounds games">
          {inside("games").map((piece) => (
            <li key={piece.path}>
              <b>{humanize(lastOf(piece.path))}</b>
              <Status piece={piece} />
              <div className="spacer" />
              <button className="link" onClick={() => void navigator.clipboard.writeText(writeGameBrief(project, lastOf(piece.path))).then(() => say("Copied. Paste it to an AI, and save what it answers"))}>
                <ClipboardCopy size={14} /> Copy for an AI
              </button>
              <AddFile piece={piece} />
            </li>
          ))}
          {Object.entries(BUILT_IN)
            .filter(([name]) => !library.games[name])
            .map(([name, { about }]) => (
              <li key={name}>
                <b>{humanize(name)}</b>
                <small>Comes with the engine. {about}</small>
              </li>
            ))}
        </ul>
      </Section>

      <Section title="Videos" add={<><AddFiles folder="videos" label="Videos" /> <AddNew label="Only a name" onClick={() => setMaking("videos")} /></>} hint="An opening, or a scene in motion. The story plays one the way it plays a game, and the player can skip it.">
        <div className="gallery places">
          {inside("videos").map((piece) => (
            <figure key={piece.path} className={piece.file ? "" : "missing"}>
              {piece.file ? <video src={addressOf(piece.file)} controls preload="metadata" /> : <span className="gallery-icon">▶</span>}
              <figcaption>
                <b>{humanize(lastOf(piece.path))}</b>
                <Status piece={piece} />
                {!piece.file && <Wanted path={piece.path} label={`What ${humanize(lastOf(piece.path))} should look like`} keep={!piece.uses} />}
                {!piece.file && <AddFile piece={piece} />}
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <div className="sound-columns">
        {(["music", "sounds", "voices"] as const).map((folder) => (
          <Section key={folder} title={humanize(folder)} add={<AddFiles folder={folder} label={humanize(folder)} />}>
            <ul className="sounds">
              {inside(folder).map((piece) => (
                <li key={piece.path}>
                  {piece.file ? (
                    <button className="icon-button" aria-label={`Listen to ${humanize(lastOf(piece.path))}`} onClick={() => listen(piece.file)}>
                      <Play size={14} />
                    </button>
                  ) : (
                    <AddFile piece={piece} />
                  )}
                  <span>{humanize(lastOf(piece.path))}</span>
                  <Status piece={piece} />
                </li>
              ))}
              {!inside(folder).length && <li className="hint">None yet.</li>}
            </ul>
          </Section>
        ))}
      </div>

      {making === "people" && <NewPerson onClose={() => setMaking(null)} />}
      {making === "places" && <NewThing folder="places" title="New place" example="School gate" onMade={() => {}} onClose={() => setMaking(null)} />}
      {making === "videos" && <NewThing folder="videos" title="New video" example="Opening" onMade={() => {}} onClose={() => setMaking(null)} />}
      {making === "games" && <NewThing folder="games" title="New game" example="Fishing" onMade={() => {}} onClose={() => setMaking(null)} />}
    </main>
  );
}

function Section({ title, add, hint, children }: { title: string; add: ReactNode; hint?: string; children: ReactNode }) {
  return (
    <section>
      <div className="section-head">
        <h2>{title}</h2>
        {add}
      </div>
      {hint && <p className="hint">{hint}</p>}
      {children}
    </section>
  );
}

const AddNew = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button className="button" onClick={onClick}>
    <Plus size={16} /> {label}
  </button>
);

function Status({ piece, body }: { piece: Piece; body?: boolean }) {
  const mark = piece.spare && MOODS[moodOf(lastOf(piece.path)) ?? ""]?.mark;
  const how = piece.file ? times(piece.uses) : piece.spare ? (body || !mark ? "made by the 3D body" : `shown by ${mark}`) : piece.uses ? `to make, ${times(piece.uses)}` : "to make";
  return <small className={piece.file || piece.spare ? "" : "missing"}>{how}</small>;
}

/** A picture with its name. One that is not there yet says what it should be. */
function PieceCard({ piece, url, body }: { piece: Piece; url: string; body?: boolean }) {
  const name = lastOf(piece.path);
  return (
    <figure className={piece.file || piece.spare ? "" : "missing"}>
      <img src={url} alt="" loading="lazy" onLoad={({ currentTarget: image }) => image.classList.toggle("small", image.naturalWidth >= image.naturalHeight)} />
      <figcaption>
        <b>{humanize(name)}</b>
        <Status piece={piece} body={body} />
        {!piece.file && !piece.spare && piece.folder !== "people" && <Wanted path={piece.path} label={`What ${humanize(name)} should look like`} keep={!piece.uses} />}
        {!piece.file && <AddFile piece={piece} />}
      </figcaption>
    </figure>
  );
}

/** What something should be, for whoever makes it. When only this list has its name, it stays there even with nothing to say. */
function Wanted({ path, label, keep }: { path: string; label: string; keep?: boolean }) {
  const { project, edit } = useStudio();
  return (
    <TextInput
      aria-label={label}
      placeholder="What it should look like"
      value={project.story.wanted?.[path] ?? ""}
      onChange={(event) =>
        edit((draft) => {
          draft.wanted = { ...draft.wanted, [path]: event.target.value };
          if (!event.target.value && !keep) delete draft.wanted[path];
          if (!Object.keys(draft.wanted).length) delete draft.wanted;
        }, `wanted-${path}`)
      }
    />
  );
}

/** Whether anything in the story mentions them. */
const isUsed = (story: Story, who: string) =>
  everyStep(story).some((step) => ("who" in step && step.who === who) || (step.do === "chat" && step.name === who)) || Object.values(story.values).some((value) => value.who === who);

function PersonCard({ who, pieces }: { who: string; pieces: Piece[] }) {
  const { project, edit } = useStudio();
  const { story, library } = project;
  const person: Person = story.people[who] ?? { name: who };
  const body = library.models[who];
  const change = (part: Partial<Person>, key?: string) =>
    edit((draft) => {
      const next = { ...person, ...part };
      if (!next.you) delete next.you;
      if (!next.about) delete next.about;
      draft.people[who] = next;
    }, key && `person-${who}-${key}`);

  return (
    <article className="person">
      <div className="person-head">
        <input type="color" aria-label={`Colour of ${person.name}`} value={person.color ?? "#ff9b73"} onChange={(event) => change({ color: event.target.value }, "color")} />
        <TextInput aria-label={`Name of ${who}`} value={person.name} onChange={(event) => change({ name: event.target.value }, "name")} />
        <code title="What the script calls them">{who}</code>
        <label className="check" title="Their messages go on the right side of a chat">
          <input type="checkbox" checked={Boolean(person.you)} onChange={(event) => change({ you: event.target.checked })} /> Is the player
        </label>
        <div className="spacer" />
        <AddFiles folder="people" who={who} label={`Pictures of ${person.name}`} text="Pictures" />
        <AddFiles folder="people" who={who} label={`3D body of ${person.name}`} text={body ? "Another 3D body" : "3D body"} models />
        {!isUsed(story, who) && !pieces.some((piece) => piece.file) && !body && (
          <button className="icon-button" aria-label={`Take ${person.name} out`} title={`Take ${person.name} out. Nothing uses them`} onClick={() => edit((draft) => {
            delete draft.people[who];
            for (const path of Object.keys(draft.wanted ?? {})) if (path === `people/${who}` || path.startsWith(`people/${who}/`)) delete draft.wanted![path];
          })}>
            <Trash2 size={15} />
          </button>
        )}
      </div>
      <div className="person-about">
        {!person.you && (
          <Field label="What they look like, for whoever draws them">
            <Wanted path={`people/${who}`} label={`How ${person.name} looks`} />
          </Field>
        )}
        <Field label="Who they are, for the notes of the player">
          <TextInput aria-label={`Who ${person.name} is`} value={person.about ?? ""} onChange={(event) => change({ about: event.target.value }, "about")} />
        </Field>
      </div>
      {body && <p className="hint">Has a 3D body, so every feeling makes its own face. No picture is needed.</p>}
      <div className="faces">
        {(pieces.length || person.you ? pieces : [{ folder: "people", path: `people/${who}/neutral`, uses: 0 } as Piece]).map((piece) => (
          <PieceCard key={piece.path} piece={piece} url={faceUrl(who, lastOf(piece.path))} body={Boolean(body)} />
        ))}
      </div>
    </article>
  );
}

const kindsOf = (folder: Folder, models = false): readonly string[] => FOLDERS[folder].kinds.filter((kind) => folder !== "people" || (kind === "vrm") === models);

/** Brings files into the story's folder, named so the script can call them. */
function AddFiles({ folder, who, label, text = "Add", models }: { folder: Folder; who?: string; label: string; text?: string; models?: boolean }) {
  const { project, bring, fail, say } = useStudio();
  const input = useRef<HTMLInputElement>(null);
  const kinds = kindsOf(folder, models);

  const take = async (files: File[]) => {
    const names: string[] = [];
    try {
      for (const file of files) {
        const kind = kindOf(file.name);
        if (!kinds.includes(kind)) throw new Error(`${file.name} is not one of: ${kinds.join(", ")}.`);
        const there = folder === "people" ? project.library.people[who!] ?? {} : project.library[folder];
        const id = models ? "model" : freeName(slug(file.name.slice(0, -kind.length - 1), folder === "places" || folder === "items" || folder === "games" ? "_" : "-") || "file", [...Object.keys(there), ...names], "-");
        await bring([folder, who, `${id}.${kind}`].filter(Boolean).join("/"), new Uint8Array(await file.arrayBuffer()));
        names.push(id);
      }
      say(models ? "The body is in. Its faces show up in a moment" : `Added ${names.join(", ")}`);
    } catch (error) {
      fail(error);
    }
  };

  return (
    <>
      <button className="button" title={label} onClick={() => input.current?.click()}>
        <Plus size={16} /> {text}
      </button>
      <input
        ref={input}
        type="file"
        multiple={!models}
        hidden
        aria-label={`Add to ${label}`}
        accept={accept(kinds)}
        onChange={(event) => {
          void take([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
    </>
  );
}

/** Brings the one file that something still to make is waiting for, whatever name it came with. */
function AddFile({ piece }: { piece: Piece }) {
  const { bring, fail, say } = useStudio();
  const kinds = kindsOf(piece.folder);
  const name = humanize(lastOf(piece.path));
  const had = piece.file && kindOf(piece.file);
  return (
    <label className="link small add-file">
      <Plus size={13} /> {piece.file ? "Replace" : piece.folder === "games" ? "Add the page" : piece.folder === "places" || piece.folder === "people" || piece.folder === "items" ? "Add the picture" : "Add the file"}
      <input
        type="file"
        aria-label={`Add ${name}`}
        accept={accept(had ? [had] : kinds)}
        onChange={async (event) => {
          const [file] = event.target.files ?? [];
          event.target.value = "";
          if (!file) return;
          try {
            const kind = kindOf(file.name);
            if (!(had ? [had] : kinds).includes(kind)) throw new Error(`${file.name} is not one of: ${(had ? [had] : kinds).join(", ")}.`);
            await bring(`${piece.path}.${kind}`, new Uint8Array(await file.arrayBuffer()));
            say(`${name} is in`);
          } catch (error) {
            fail(error);
          }
        }}
      />
    </label>
  );
}
