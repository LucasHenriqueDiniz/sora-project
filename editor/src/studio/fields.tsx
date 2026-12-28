import { Volume2 } from "lucide-react";
import type { ReactNode } from "react";
import type { Condition, Story } from "@engine/lib/story/types";
import { library, listen, type SoundKind } from "./assets";
import { useStudio } from "./store";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

interface PickProps {
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  options: [value: string, label: string][];
  /** What it says when nothing is picked. Without it, something always is. */
  none?: string;
  label: string;
}

export function Pick({ value, onChange, options, none, label }: PickProps) {
  const known = value === undefined || options.some(([option]) => option === value);
  return (
    <select aria-label={label} value={value ?? ""} onChange={(event) => onChange(event.target.value || undefined)}>
      {(none !== undefined || !value) && <option value="">{none ?? "Choose..."}</option>}
      {!known && value && <option value={value}>{value} (missing)</option>}
      {options.map(([option, text]) => (
        <option key={option} value={option}>
          {text}
        </option>
      ))}
    </select>
  );
}

export const characterOptions = Object.entries(library.characters).map(([id, { name }]): [string, string] => [id, name]);

export const emotionOptions = (id: string | undefined) =>
  Object.keys((id && library.characters[id]?.emotions) || {}).map((emotion): [string, string] => [
    emotion,
    emotion[0].toUpperCase() + emotion.slice(1),
  ]);

export const sceneOptions = (story: Story, except?: string) =>
  Object.entries(story.scenes)
    .filter(([id]) => id !== except)
    .map(([id, scene]): [string, string] => [id, scene.name]);

interface SoundPickProps {
  kind: SoundKind;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  none: string;
  label: string;
}

/** A sound, with a button to hear it. */
export function SoundPick({ kind, value, onChange, none, label }: SoundPickProps) {
  return (
    <div className="with-button">
      <Pick
        label={label}
        value={value}
        none={none}
        options={Object.entries(library[kind]).map(([id, sound]) => [id, sound.label])}
        onChange={(id) => {
          listen();
          onChange(id);
        }}
      />
      <button type="button" className="icon-button" disabled={!value} title="Listen" aria-label={`Listen to ${label}`} onClick={() => listen(kind, value)}>
        <Volume2 size={16} />
      </button>
    </div>
  );
}

/** Every flag the story sets, to suggest while typing one. */
export function useFlags(): string[] {
  const story = useStudio((state) => state.story);
  const sets = Object.values(story.scenes).flatMap((scene) => [scene.effects, ...(scene.choices ?? []).map((choice) => choice.effects)]);
  return [...new Set(sets.flatMap((effects) => Object.keys(effects?.flags ?? {})))].sort();
}

/** Players never read a flag, so it takes the simplest shape: lower case and underscores. */
export const asFlag = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "_");

export function FlagInput({ value, onChange }: { value: string; onChange: (flag: string) => void }) {
  return <input aria-label="Fact" list="story-flags" value={value} placeholder="saved_cat" onChange={(event) => onChange(asFlag(event.target.value))} />;
}

export function NumberInput({ label, value, onChange, min }: { label: string; value: number; onChange: (value: number) => void; min?: number }) {
  return (
    <input
      aria-label={label}
      type="number"
      min={min}
      value={value}
      onChange={(event) => onChange(Math.trunc(Number(event.target.value)) || 0)}
    />
  );
}

/** "Only if": a fact the story remembers, a friendship or the money. */
export function ConditionFields({ value, onChange }: { value: Condition; onChange: (condition: Condition) => void }) {
  return (
    <div className="row condition">
      <Pick
        label="Kind of condition"
        value={value.kind}
        options={[
          ["flag", "Fact"],
          ["friendship", "Friendship"],
          ["money", "Money"],
        ]}
        onChange={(kind) =>
          onChange(
            kind === "money"
              ? { kind, atLeast: 1 }
              : kind === "friendship"
                ? { kind, character: "friend1", atLeast: 1 }
                : { kind: "flag", flag: "", is: true }
          )
        }
      />
      {value.kind === "flag" && (
        <>
          <FlagInput value={value.flag} onChange={(flag) => onChange({ ...value, flag })} />
          <Pick
            label="Answer"
            value={value.is ? "yes" : "no"}
            options={[
              ["yes", "Yes"],
              ["no", "No"],
            ]}
            onChange={(answer) => onChange({ ...value, is: answer === "yes" })}
          />
        </>
      )}
      {value.kind === "friendship" && (
        <Pick label="Friend" value={value.character} options={characterOptions} onChange={(character) => character && onChange({ ...value, character })} />
      )}
      {value.kind !== "flag" && (
        <>
          <span className="hint">at least</span>
          <NumberInput label="At least" value={value.atLeast} onChange={(atLeast) => onChange({ ...value, atLeast })} />
        </>
      )}
    </div>
  );
}
