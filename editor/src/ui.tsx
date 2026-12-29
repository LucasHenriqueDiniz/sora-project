import { Play, Plus, Trash2, X } from "lucide-react";
import { forwardRef, useEffect, useId, useRef, useState, type ChangeEvent, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { BUILT_IN } from "@core/games.ts";
import { origins } from "@core/merge.ts";
import { humanize, slug } from "@core/script.ts";
import type { Compare, Condition, Library, Test, Value, ValueInfo } from "@core/types.ts";
import { faceUrl, library, listen, nameOf, peopleOptions, placesNow, placeUrl } from "./art";
import { feelingsOf, sameFeeling } from "./feelings";
import { useStudio } from "./store";

/** The dialogs that are open, from the first to the one on top. */
const stack: string[] = [];

export function Dialog({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const id = useId();
  useEffect(() => {
    stack.push(id);
    return () => void stack.splice(stack.indexOf(id), 1);
  }, [id]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && stack[stack.length - 1] === id && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [id, onClose]);
  // Out of whatever asked for it: a click in here is not a click there.
  return createPortal(
    <div className="overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className={wide ? "dialog wide" : "dialog"} role="dialog" aria-modal="true" aria-labelledby={id}>
        <div className="dialog-head">
          <h2 id={id}>{title}</h2>
          <button className="icon-button" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.querySelector(".studio")!
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

/**
 * The story is read again on every key, and reading tidies it: a space at the end goes away.
 * So a field shows what was typed, until someone leaves it or the story changes by other means.
 */
function useTyped<T extends HTMLInputElement | HTMLTextAreaElement>(value: string, onChange: (event: ChangeEvent<T>) => void, onBlur?: (event: React.FocusEvent<T>) => void) {
  const [typed, setTyped] = useState<string | null>(null);
  /** What the story made of what was typed. Undefined until it answers. */
  const answer = useRef<string>();
  if (typed !== null && answer.current === undefined) answer.current = value;
  return {
    value: typed !== null && answer.current === value ? typed : value,
    onChange: (event: ChangeEvent<T>) => {
      answer.current = undefined;
      setTyped(event.target.value);
      onChange(event);
    },
    onBlur: (event: React.FocusEvent<T>) => {
      setTyped(null);
      onBlur?.(event);
    },
  };
}

/** A key for each thing of a list that stays with it. Without it, the field someone is typing in could turn into another when the list changes around it. */
export function useKeys<T extends object>(list: T[]): number[] {
  const last = useRef<{ list: T[]; texts: string[]; keys: number[]; next: number }>({ list: [], texts: [], keys: [], next: 0 });
  const texts = list.map((one) => JSON.stringify(one));
  const { list: old, texts: before, keys } = last.current;
  if (texts.length !== before.length || texts.some((text, at) => text !== before[at])) {
    const kind = (one: T) => (one as { do?: string }).do;
    let { next } = last.current;
    last.current = { list, texts, keys: origins(before, texts, (one, other) => kind(old[one]) === kind(list[other])).map((from) => (from === undefined ? next++ : keys[from])), next };
  }
  return last.current.keys;
}

type TextProps<P, T extends HTMLInputElement | HTMLTextAreaElement> = Omit<P, "value" | "onChange"> & { value: string; onChange: (event: ChangeEvent<T>) => void };

export function TextInput({ value, onChange, onBlur, ...props }: TextProps<InputHTMLAttributes<HTMLInputElement>, HTMLInputElement>) {
  return <input {...props} {...useTyped(value, onChange, onBlur)} />;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextProps<TextareaHTMLAttributes<HTMLTextAreaElement>, HTMLTextAreaElement>>(function TextArea({ value, onChange, onBlur, ...props }, ref) {
  return <textarea {...props} {...useTyped(value, onChange, onBlur)} ref={ref} />;
});

interface PickProps {
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  options: [value: string, label: string][];
  /** What it says when nothing is picked. Without it, something always is. */
  none?: string;
  label: string;
}

export function Pick({ value, onChange, options, none, label }: PickProps) {
  const known = !value || options.some(([option]) => option === value);
  return (
    <select aria-label={label} value={value ?? ""} onChange={(event) => onChange(event.target.value || undefined)}>
      {(none !== undefined || !value) && <option value="">{none ?? "Choose..."}</option>}
      {!known && <option value={value}>{value} (missing)</option>}
      {options.map(([option, text]) => (
        <option key={option} value={option}>
          {text}
        </option>
      ))}
    </select>
  );
}

interface GalleryProps {
  title: string;
  items: { id: string; label: string; url?: string; icon?: string }[];
  value?: string;
  onPick: (id: string) => void;
  onClose: () => void;
  /** Makes something that is not here yet. */
  make?: { label: string; open: () => void };
}

/** Picks something by looking at it. */
export function Gallery({ title, items, value, onPick, onClose, make }: GalleryProps) {
  return (
    <Dialog title={title} wide onClose={onClose}>
      <div className="gallery">
        {items.map(({ id, label, url, icon }) => (
          <button key={id} aria-pressed={id === value} onClick={() => (onPick(id), onClose())}>
            {url ? <img src={url} alt="" /> : <span className="gallery-icon">{icon}</span>}
            <span>{label}</span>
          </button>
        ))}
        {make && (
          <button className="gallery-new" onClick={make.open}>
            <span className="gallery-icon">
              <Plus size={26} />
            </span>
            <span>{make.label}</span>
          </button>
        )}
      </div>
    </Dialog>
  );
}

/** Someone, a place or a sound that the story can already use. Its file comes whenever it comes. */
export function NewThing({ folder, title, example, onMade, onClose }: { folder: "places" | "music" | "sounds" | "voices" | "games" | "videos"; title: string; example: string; onMade: (id: string) => void; onClose: () => void }) {
  const { edit } = useStudio();
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const id = slug(name, folder === "places" || folder === "games" ? "_" : "-");
  return (
    <Dialog title={title} onClose={onClose}>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (!id) return;
          if (!library()[folder][id]) edit((draft) => (draft.wanted = { ...draft.wanted, [`${folder}/${id}`]: about.trim() || draft.wanted?.[`${folder}/${id}`] || "" }));
          onMade(id);
          onClose();
        }}
      >
        <Field label="Name">
          <input autoFocus value={name} placeholder={example} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="What it should be, for whoever makes it">
          <textarea rows={2} value={about} onChange={(event) => setAbout(event.target.value)} />
        </Field>
        <p className="hint">{folder === "places" ? "Until it has a picture, the game shows a plain one with this name." : "The story can use it before the file is there."}</p>
        <div className="actions">
          <button className="button main" disabled={!id}>
            Create
          </button>
        </div>
      </form>
    </Dialog>
  );
}

const COLORS = ["#ffb59a", "#9fd8ff", "#c9a7ff", "#a9e4dd", "#ffd48a", "#ffb0c8", "#b8e29a"];

export function NewPerson({ onMade, onClose }: { onMade?: (id: string) => void; onClose: () => void }) {
  const { project, edit } = useStudio();
  const { people } = project.story;
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [color, setColor] = useState(COLORS[Object.keys(people).length % COLORS.length]);
  const id = slug(name);
  const taken = id in people || id === "all";
  return (
    <Dialog title="Someone new" onClose={onClose}>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (!id || taken) return;
          edit((draft) => {
            draft.people[id] = { name: name.trim(), color };
            if (about.trim()) draft.wanted = { ...draft.wanted, [`people/${id}`]: about.trim() };
          });
          onMade?.(id);
          onClose();
        }}
      >
        <div className="row">
          <Field label="Name">
            <input autoFocus value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="Colour">
            <input type="color" value={color} onChange={(event) => setColor(event.target.value)} />
          </Field>
        </div>
        <Field label="How they look, for whoever draws them">
          <textarea rows={2} value={about} placeholder="Short hair, headphones, always tired" onChange={(event) => setAbout(event.target.value)} />
        </Field>
        {taken ? (
          <p className="form-error">Someone is already called {id}.</p>
        ) : (
          <p className="hint">
            {id ? (
              <>
                The script calls them <code>{id}</code>.{" "}
              </>
            ) : null}
            They can go on stage right away. Pictures come later, in Art.
          </p>
        )}
        <div className="actions">
          <button className="button main" disabled={!id || taken}>
            Create
          </button>
        </div>
      </form>
    </Dialog>
  );
}

const NEW = "+";

/** Picks someone, or makes someone up. `only` leaves out whoever is not in it. */
export function PersonPick({ others = [], only, ...pick }: Omit<PickProps, "options"> & { others?: [string, string][]; only?: string[] }) {
  const [making, setMaking] = useState(false);
  const people = peopleOptions().filter(([id]) => !only || only.includes(id));
  return (
    <>
      <Pick {...pick} options={[...others, ...people, [NEW, "Someone new..."]]} onChange={(who) => (who === NEW ? setMaking(true) : pick.onChange(who))} />
      {making && <NewPerson onClose={() => setMaking(false)} onMade={pick.onChange} />}
    </>
  );
}

export function PlacePick({ value, onChange, label = "Place" }: { value?: string; onChange: (place: string) => void; label?: string }) {
  const [open, setOpen] = useState<"gallery" | "new" | null>(null);
  return (
    <>
      <button type="button" className="picture-pick" aria-label={label} title={label} onClick={() => setOpen("gallery")}>
        {value ? <img src={placeUrl(value)} alt="" /> : <span className="no-picture" />}
        {value ? humanize(value) : "Choose a place"}
      </button>
      {open === "gallery" && <Gallery title="Places" items={placesNow()} value={value} onPick={onChange} onClose={() => setOpen((now) => (now === "new" ? now : null))} make={{ label: "New place", open: () => setOpen("new") }} />}
      {open === "new" && <NewThing folder="places" title="New place" example="School gate" onMade={onChange} onClose={() => setOpen(null)} />}
    </>
  );
}

export function FacePick({ who, value, onChange, none }: { who: string; value?: string; onChange: (face: string | undefined) => void; none: string }) {
  const [open, setOpen] = useState(false);
  const feelings = feelingsOf(who);
  const now = value ? feelings.find((one) => sameFeeling(one.face, value)) : undefined;
  return (
    <>
      <button type="button" className="picture-pick face" aria-label={`What ${nameOf(who)} feels`} onClick={() => setOpen(true)}>
        {now?.icon && !now.url ? <span className="face-icon">{now.icon}</span> : <img src={faceUrl(who, value)} alt="" />}
        {value ? humanize(value) : none}
      </button>
      {open && (
        <Gallery
          title={`What ${nameOf(who)} feels`}
          items={[{ id: "", label: none, icon: "–" }, ...feelings.map(({ face, label, icon, url }) => ({ id: face, label, icon, url }))]}
          value={now?.face ?? value ?? ""}
          onPick={(face) => onChange(face || undefined)}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

type SoundKind = "music" | "sounds" | "voices";
const EXAMPLES: Record<SoundKind, string> = { music: "Calm afternoon", sounds: "School bell", voices: "Hello" };

/** Picks a sound, with a button to hear it. */
export function SoundPick({ kind, others = [], ...pick }: Omit<PickProps, "options"> & { kind: SoundKind; others?: [string, string][] }) {
  const files = library()[kind] as Library[SoundKind];
  const [making, setMaking] = useState(false);
  const names = wantedNames(kind, Object.keys(files));
  return (
    <div className="row grow-row">
      <Pick {...pick} options={[...others, ...names.map((id): [string, string] => [id, humanize(id)]), [NEW, "Something new..."]]} onChange={(name) => (name === NEW ? setMaking(true) : pick.onChange(name))} />
      {pick.value && files[pick.value] && (
        <button type="button" className="icon-button" aria-label={`Listen to ${humanize(pick.value)}`} onClick={() => listen(files[pick.value!])}>
          <Play size={14} />
        </button>
      )}
      {making && <NewThing folder={kind} title={kind === "music" ? "New music" : kind === "sounds" ? "New sound" : "New voice"} example={EXAMPLES[kind]} onMade={pick.onChange} onClose={() => setMaking(false)} />}
    </div>
  );
}

/** The names of a folder: the files there are, and the ones the story asked for. */
const wantedNames = (folder: string, there: string[]) => [...new Set([...there, ...Object.keys(useStudio.getState().project.story.wanted ?? {}).flatMap((path) => (path.startsWith(`${folder}/`) ? path.slice(folder.length + 1) : []))])];

/** The script plays a video the way it plays a game. */
export const isVideo = (name: string) => wantedNames("videos", Object.keys(library().videos)).includes(name);

/** Picks a game: one that comes with the engine, one of the story, or one that somebody will make. Or a video. */
export function GamePick(pick: Omit<PickProps, "options">) {
  const [making, setMaking] = useState(false);
  const names = [...wantedNames("games", [...Object.keys(BUILT_IN), ...Object.keys(library().games)]), ...wantedNames("videos", Object.keys(library().videos))];
  return (
    <>
      <Pick {...pick} options={[...names.map((id): [string, string] => [id, humanize(id)]), [NEW, "A new game..."]]} onChange={(game) => (game === NEW ? setMaking(true) : pick.onChange(game))} />
      {making && <NewThing folder="games" title="New game" example="Fishing" onMade={pick.onChange} onClose={() => setMaking(false)} />}
    </>
  );
}

export const sceneOptions = (except?: string) =>
  Object.entries(useStudio.getState().project.story.scenes)
    .filter(([id]) => id !== except)
    .map(([id, scene]): [string, string] => [id, scene.name]);

/** Picks one of the story's values, or makes one. */
export function ValuePick({ value, onChange, none, label = "Value", kind }: { value: string; onChange: (name: string, start: Value) => void; none?: string; label?: string; kind?: "string" }) {
  const { values } = useStudio((state) => state.project.story);
  const [making, setMaking] = useState(false);
  return (
    <>
      <Pick
        label={label}
        value={value || undefined}
        none={none}
        options={[
          ...Object.entries(values)
            .filter(([, info]) => !kind || typeof info.start === kind)
            .map(([name, info]): [string, string] => [name, info.label ?? humanize(name)]),
          [NEW, "New value..."],
        ]}
        onChange={(name) => (name === NEW ? setMaking(true) : name ? onChange(name, values[name].start) : none !== undefined && onChange("", false))}
      />
      {making && <NewValue first={kind === "string" ? "text" : "yes"} onClose={() => setMaking(false)} onMade={onChange} />}
    </>
  );
}

/** As the calendar on the wall has it, and not the one of the clock of the world. */
export function today(): string {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
}

/** What someone may want a story to remember, and how each one starts. */
const KINDS_OF_VALUE: { id: string; label: string; example: string; info: ValueInfo }[] = [
  { id: "yes", label: "Yes or no", example: "Saved the cat", info: { start: false } },
  { id: "number", label: "A number", example: "Days left", info: { start: 0 } },
  { id: "item", label: "Something they carry", example: "Old key", info: { start: false, show: "item" } },
  { id: "money", label: "Money", example: "Coins", info: { start: 0, show: "money", always: true } },
  { id: "friend", label: "A friendship", example: "Rin's friendship", info: { start: 0, show: "friend" } },
  { id: "bar", label: "A bar", example: "Energy", info: { start: 5, show: "bar", max: 10 } },
  { id: "date", label: "The day it is", example: "Day", info: { start: 1, show: "date", from: today(), always: true } },
  { id: "text", label: "Something the player writes", example: "Player name", info: { start: "" } },
];

export function NewValue({ first = "yes", onClose, onMade }: { first?: string; onClose: () => void; onMade?: (name: string, start: Value) => void }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState(first);
  const [who, setWho] = useState<string>();
  const { project, edit } = useStudio();
  const id = slug(name);
  const taken = id in project.story.values;
  const { info, example } = KINDS_OF_VALUE.find((one) => one.id === kind)!;
  const ready = id && !taken && (kind !== "friend" || who);
  return (
    <Dialog title="Something to remember" onClose={onClose}>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (!ready) return;
          edit((draft) => (draft.values[id] = { ...info, ...(info.show && humanize(id) !== name.trim() && { label: name.trim() }), ...(who && kind === "friend" && { who }) }));
          onMade?.(id, info.start);
          onClose();
        }}
      >
        <Field label="What it is">
          <Pick label="What it is" value={kind} options={KINDS_OF_VALUE.map((one) => [one.id, one.label])} onChange={(picked) => picked && setKind(picked)} />
        </Field>
        <Field label="Name">
          <input autoFocus value={name} placeholder={example} onChange={(event) => setName(event.target.value)} />
        </Field>
        {kind === "friend" && (
          <Field label="With whom">
            <PersonPick label="With whom" value={who} onChange={setWho} />
          </Field>
        )}
        {taken && <p className="form-error">There is already a value called {id}.</p>}
        <div className="actions">
          <button type="button" className="button quiet" onClick={onClose}>
            Cancel
          </button>
          <button className="button main" disabled={!ready}>
            Create
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** Edits what a value is, following its kind. */
export function ValueInput({ value, onChange, label = "Value" }: { value: Value; onChange: (value: Value) => void; label?: string }) {
  if (typeof value === "boolean") {
    return (
      <Pick
        label={label}
        value={value ? "yes" : "no"}
        options={[
          ["yes", "Yes"],
          ["no", "No"],
        ]}
        onChange={(picked) => onChange(picked === "yes")}
      />
    );
  }
  if (typeof value === "string") return <TextInput aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} />;
  return <NumberInput label={label} value={value} onChange={onChange} />;
}

/** A number that can be empty, or just a minus, while someone types it. */
export function NumberInput({ value, onChange, label, min }: { value: number; onChange: (value: number) => void; label: string; min?: number }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText((now) => (Number(now) === value && now !== "" ? now : String(value))), [value]);
  return (
    <input
      type="number"
      min={min}
      aria-label={label}
      value={text}
      onChange={(event) => {
        setText(event.target.value);
        if (event.target.value !== "" && Number.isFinite(event.target.valueAsNumber)) onChange(event.target.valueAsNumber);
      }}
      onBlur={() => setText(String(value))}
    />
  );
}

const COMPARE: [Compare, string][] = [
  [">=", "at least"],
  ["<=", "at most"],
  [">", "more than"],
  ["<", "less than"],
  ["==", "exactly"],
  ["!=", "not"],
];

/** "Only if": one row for each thing that has to hold. */
export function ConditionFields({ value, onChange }: { value: Condition; onChange: (condition: Condition | undefined) => void }) {
  const set = (index: number, test: Partial<Test>) => onChange(value.map((one, at) => (at === index ? { ...one, ...test } : one)));
  return (
    <div className="condition">
      {value.map((test, index) => (
        <div className="row" key={index}>
          <span className="row-label">{index ? "and" : "Only if"}</span>
          <ValuePick
            value={test.name}
            onChange={(name, start) => set(index, { name, is: typeof start === "number" ? ">=" : "==", value: typeof start === "number" ? 1 : typeof start === "boolean" ? true : "" })}
          />
          {typeof test.value === "number" && <Pick label="Compare" value={test.is} options={COMPARE} onChange={(is) => set(index, { is: is as Compare })} />}
          <ValueInput value={test.value} onChange={(next) => set(index, { value: next })} />
          <button className="icon-button" aria-label="Remove this condition" onClick={() => onChange(value.length > 1 ? value.filter((_, at) => at !== index) : undefined)}>
            <Trash2 size={14} />
          </button>
        </div>
      ))}
      {value.length > 0 && value[value.length - 1].name && (
        <button className="link small" onClick={() => onChange([...value, { name: "", is: "==", value: true }])}>
          <Plus size={13} /> and...
        </button>
      )}
    </div>
  );
}
