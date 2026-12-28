import { X } from "lucide-react";
import type { ReactNode } from "react";
import type { Effects } from "@engine/lib/story/types";
import { characterOptions, FlagInput, NumberInput, Pick, sceneOptions } from "./fields";
import { useStudio } from "./store";

interface Props {
  value: Effects | undefined;
  onChange: (effects: Effects | undefined) => void;
}

/** What a choice or a scene changes: money, facts, friendships, a notice, a scene that comes back later. */
export default function EffectsFields({ value = {}, onChange }: Props) {
  const story = useStudio((state) => state.story);
  const set = (change: Partial<Effects>) => {
    const next = Object.fromEntries(Object.entries({ ...value, ...change }).filter(([, part]) => part !== undefined)) as Effects;
    onChange(Object.keys(next).length ? next : undefined);
  };
  /** Facts and friendships are lists by name: replaces one entry and drops the list when it runs out. */
  const entries = <T,>(key: "flags" | "friendship", at: number, entry: [string, T] | null) => {
    const list = Object.entries((value[key] ?? {}) as Record<string, T>);
    if (entry) list[at] = entry;
    else list.splice(at, 1);
    set({ [key]: list.length ? Object.fromEntries(list) : undefined });
  };

  const freeFriend = characterOptions.find(([id]) => !(id in (value.friendship ?? {})))?.[0];
  const canAdd: [string, string][] = [
    ...(value.money === undefined ? [["money", "Money"] as [string, string]] : []),
    ...(!("" in (value.flags ?? {})) ? [["flag", "A fact to remember"] as [string, string]] : []),
    ...(freeFriend ? [["friendship", "A friendship"] as [string, string]] : []),
    ...(value.notice === undefined ? [["notice", "A notice on screen"] as [string, string]] : []),
    ...(value.later === undefined ? [["later", "A scene later on"] as [string, string]] : []),
  ];

  const add = (kind: string | undefined) => {
    if (kind === "money") set({ money: 100 });
    if (kind === "flag") set({ flags: { ...value.flags, "": true } });
    if (kind === "friendship" && freeFriend) set({ friendship: { ...value.friendship, [freeFriend]: 10 } });
    if (kind === "notice") set({ notice: "" });
    if (kind === "later") set({ later: { lines: 3, scene: Object.keys(story.scenes)[0] } });
  };

  return (
    <div className="effects">
      {value.money !== undefined && (
        <Row label="Money" onRemove={() => set({ money: undefined })}>
          <NumberInput label="Money" value={value.money} onChange={(money) => set({ money })} />
          <span className="hint">negative takes away</span>
        </Row>
      )}
      {Object.entries(value.flags ?? {}).map(([flag, is], index) => (
        <Row key={`flag-${index}`} label="Fact" onRemove={() => entries("flags", index, null)}>
          <FlagInput value={flag} onChange={(name) => entries("flags", index, [name, is])} />
          <Pick
            label="Answer"
            value={is ? "yes" : "no"}
            options={[
              ["yes", "Yes"],
              ["no", "No"],
            ]}
            onChange={(answer) => entries("flags", index, [flag, answer === "yes"])}
          />
        </Row>
      ))}
      {Object.entries(value.friendship ?? {}).map(([id, points], index) => (
        <Row key={`friend-${index}`} label="Friendship" onRemove={() => entries("friendship", index, null)}>
          <Pick label="Friend" value={id} options={characterOptions} onChange={(who) => who && entries("friendship", index, [who, points])} />
          <NumberInput label="Points" value={points} onChange={(amount) => entries("friendship", index, [id, amount])} />
        </Row>
      ))}
      {value.notice !== undefined && (
        <Row label="Notice" onRemove={() => set({ notice: undefined })}>
          <input aria-label="Notice" value={value.notice} placeholder="The cat seems grateful" onChange={(event) => set({ notice: event.target.value })} />
        </Row>
      )}
      {value.later && (
        <Row label="Later" onRemove={() => set({ later: undefined })}>
          <span className="hint">after</span>
          <NumberInput label="Lines" min={0} value={value.later.lines} onChange={(lines) => set({ later: { ...value.later!, lines: Math.max(0, lines) } })} />
          <span className="hint">lines</span>
          <Pick label="Scene" value={value.later.scene} options={sceneOptions(story)} onChange={(scene) => scene && set({ later: { ...value.later!, scene } })} />
        </Row>
      )}
      {canAdd.length > 0 && <Pick label="Add a change" value={undefined} none="Add a change..." options={canAdd} onChange={add} />}
    </div>
  );
}

function Row({ label, onRemove, children }: { label: string; onRemove: () => void; children: ReactNode }) {
  return (
    <div className="row">
      <span className="row-label">{label}</span>
      {children}
      <button type="button" className="icon-button" aria-label={`Remove ${label.toLowerCase()}`} onClick={onRemove}>
        <X size={15} />
      </button>
    </div>
  );
}
