import { Play, Plus, Trash2, X } from "lucide-react";
import { forwardRef, useEffect, useId, useRef, useState, type ChangeEvent, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { humanize } from "@core/script.ts";
import type { Compare, Condition, Library, Test, Value } from "@core/types.ts";
import { faceOptions, faceUrl, library, listen, nameOf, placeUrl } from "./art";
import { slug, useStudio } from "./store";

export function Dialog({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const id = useId();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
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
    </div>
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

/** Picks a picture by looking at it. */
export function Gallery({ title, items, value, onPick, onClose }: { title: string; items: { id: string; label: string; url?: string }[]; value?: string; onPick: (id: string) => void; onClose: () => void }) {
  return (
    <Dialog title={title} wide onClose={onClose}>
      {!items.length && <p className="hint">There are no pictures yet. Add them in Art.</p>}
      <div className="gallery">
        {items.map(({ id, label, url }) => (
          <button key={id} aria-pressed={id === value} onClick={() => (onPick(id), onClose())}>
            <img src={url} alt="" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}

export function PlacePick({ value, onChange, label = "Place" }: { value?: string; onChange: (place: string) => void; label?: string }) {
  const [open, setOpen] = useState(false);
  const items = Object.keys(library().places).map((id) => ({ id, label: humanize(id), url: placeUrl(id) }));
  return (
    <>
      <button className="picture-pick" aria-label={label} onClick={() => setOpen(true)}>
        {placeUrl(value) ? <img src={placeUrl(value)} alt="" /> : <span className="no-picture" />}
        {value ? humanize(value) : "Choose a place"}
      </button>
      {open && <Gallery title="Places" items={items} value={value} onPick={onChange} onClose={() => setOpen(false)} />}
    </>
  );
}

export function FacePick({ who, value, onChange, none }: { who: string; value?: string; onChange: (face: string | undefined) => void; none: string }) {
  const [open, setOpen] = useState(false);
  const items = [{ id: "", label: none, url: faceUrl(who) }, ...faceOptions(who).map(([id, label]) => ({ id, label, url: faceUrl(who, id) }))];
  return (
    <>
      <button className="picture-pick face" aria-label={`Face of ${nameOf(who)}`} onClick={() => setOpen(true)}>
        {faceUrl(who) && <img src={faceUrl(who, value)} alt="" />}
        {value ? humanize(value) : none}
      </button>
      {open && <Gallery title={`${nameOf(who)}'s faces`} items={items} value={value ?? ""} onPick={(face) => onChange(face || undefined)} onClose={() => setOpen(false)} />}
    </>
  );
}

type SoundKind = "music" | "sounds" | "voices";

/** Picks a sound, with a button to hear it. */
export function SoundPick({ kind, ...pick }: Omit<PickProps, "options"> & { kind: SoundKind }) {
  const files = library()[kind] as Library[SoundKind];
  return (
    <div className="row grow-row">
      <Pick {...pick} options={Object.keys(files).map((id) => [id, humanize(id)])} />
      {pick.value && files[pick.value] && (
        <button className="icon-button" aria-label={`Listen to ${humanize(pick.value)}`} onClick={() => listen(files[pick.value!])}>
          <Play size={14} />
        </button>
      )}
    </div>
  );
}

export const sceneOptions = (except?: string) =>
  Object.entries(useStudio.getState().project.story.scenes)
    .filter(([id]) => id !== except)
    .map(([id, scene]): [string, string] => [id, scene.name]);

/** Picks one of the story's values, or makes one. */
export function ValuePick({ value, onChange }: { value: string; onChange: (name: string, start: Value) => void }) {
  const { values } = useStudio((state) => state.project.story);
  const [making, setMaking] = useState(false);
  return (
    <>
      <Pick
        label="Value"
        value={value || undefined}
        options={[...Object.entries(values).map(([name, info]): [string, string] => [name, info.label ?? humanize(name)]), ["+", "New value..."]]}
        onChange={(name) => (name === "+" ? setMaking(true) : name && onChange(name, values[name].start))}
      />
      {making && <NewValue onClose={() => setMaking(false)} onMade={onChange} />}
    </>
  );
}

export function NewValue({ onClose, onMade }: { onClose: () => void; onMade?: (name: string, start: Value) => void }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState("yes");
  const { project, edit } = useStudio();
  const id = slug(name);
  const taken = id in project.story.values;
  return (
    <Dialog title="New value" onClose={onClose}>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!id || taken) return;
          const start = kind === "yes" ? false : 0;
          edit((draft) => (draft.values[id] = { start }));
          onMade?.(id, start);
          onClose();
        }}
      >
        <Field label="What the story remembers">
          <input autoFocus value={name} placeholder="Saved the cat" onChange={(event) => setName(event.target.value)} />
        </Field>
        <div className="switch wide" role="radiogroup" aria-label="Kind">
          {[
            ["yes", "Yes or no"],
            ["number", "A number"],
          ].map(([value, label]) => (
            <button key={value} type="button" role="radio" aria-checked={kind === value} onClick={() => setKind(value)}>
              {label}
            </button>
          ))}
        </div>
        {taken && <p className="form-error">There is already a value called {id}.</p>}
        <div className="actions">
          <button type="button" className="button quiet" onClick={onClose}>
            Cancel
          </button>
          <button className="button main" disabled={!id || taken}>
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
