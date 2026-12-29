import { ArrowDown, ArrowUp, Flag, Plus, Settings2, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Branch, Choice, Line, Scene, SceneCharacter } from "@engine/lib/story/types";
import { backgroundUrl, library, nameOf } from "./assets";
import EffectsFields from "./EffectsFields";
import { characterOptions, ConditionFields, emotionOptions, Field, Pick, sceneOptions, SoundPick, useFlags } from "./fields";
import Preview from "./Preview";
import { useStudio } from "./store";

/** The panel on the right: everything about the selected scene. */
export default function Inspector() {
  const { story, selected, edit } = useStudio();
  const flags = useFlags();
  const scene = selected ? story.scenes[selected] : undefined;

  if (!selected || !scene) {
    return (
      <aside className="inspector empty">
        <p>Pick a scene to edit it.</p>
      </aside>
    );
  }

  /** Edits the scene. Typing in the same field counts as one step to undo. */
  const change = (apply: (scene: Scene) => void, key?: string) =>
    edit((draft) => apply(draft.scenes[selected]), key && `${selected}:${key}`);

  return (
    <aside className="inspector" key={selected}>
      <Preview id={selected} scene={scene} />
      <datalist id="story-flags">
        {flags.map((flag) => (
          <option key={flag} value={flag} />
        ))}
      </datalist>
      <div className="inspector-body">
        <SceneHead id={selected} scene={scene} change={change} />
        <Lines scene={scene} change={change} />
        <Next id={selected} scene={scene} change={change} />
        <Place scene={scene} change={change} />
        <People scene={scene} change={change} />
        <section>
          <h3>When the scene starts</h3>
          <Field label="Opens a chapter">
            <input
              value={scene.chapter ?? ""}
              placeholder="Chapter 1: Morning Journey"
              onChange={(event) => change((draft) => assign(draft, "chapter", event.target.value || undefined), "chapter")}
            />
          </Field>
          <EffectsFields value={scene.effects} onChange={(effects) => change((draft) => assign(draft, "effects", effects), "effects")} />
        </section>
      </div>
    </aside>
  );
}

type Change = (apply: (scene: Scene) => void, key?: string) => void;
interface SectionProps {
  scene: Scene;
  change: Change;
}

/** Sets a field, or takes it out of the file when it has nothing to say. */
function assign<T extends object, K extends keyof T>(target: T, key: K, value: T[K] | undefined) {
  if (value === undefined || value === false) delete target[key];
  else target[key] = value;
}

function move<T>(list: T[], from: number, by: number) {
  const [item] = list.splice(from, 1);
  list.splice(from + by, 0, item);
}

function SceneHead({ id, scene, change }: SectionProps & { id: string }) {
  const { story, edit, removeScene } = useStudio();
  const first = story.start === id;
  return (
    <div className="scene-head">
      <input className="scene-name" aria-label="Name of the scene" value={scene.name} onChange={(event) => change((draft) => (draft.name = event.target.value), "name")} />
      <button
        className="icon-button"
        disabled={first}
        title={first ? "The story starts here" : "Start the story here"}
        aria-label="Start the story here"
        onClick={() => edit((draft) => (draft.start = id))}
      >
        <Flag size={16} fill={first ? "currentColor" : "none"} />
      </button>
      <button
        className="icon-button"
        disabled={first}
        title={first ? "The first scene cannot be deleted" : "Delete the scene"}
        aria-label="Delete the scene"
        onClick={() => removeScene(id)}
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}

function Lines({ scene, change }: SectionProps) {
  const { line: current, setLine } = useStudio();
  const [focus, setFocus] = useState<number | null>(null);

  const add = (at: number) => {
    // A conversation usually goes back and forth, so the new line takes the voice of the one before last.
    const speaker = scene.lines[at - 2]?.speaker ?? scene.lines[at - 1]?.speaker;
    change((draft) => draft.lines.splice(at, 0, speaker ? { speaker, text: "" } : { text: "" }));
    setLine(at);
    setFocus(at);
  };

  return (
    <section>
      <h3>Lines</h3>
      <ol className="lines">
        {scene.lines.map((line, index) => (
          <LineCard
            key={index}
            line={line}
            index={index}
            last={index === scene.lines.length - 1}
            current={index === current}
            focus={focus === index}
            onFocus={() => {
              setLine(index);
              if (focus !== index) setFocus(null);
            }}
            onChange={(apply, key) => change((draft) => apply(draft.lines[index]), key && `line-${index}-${key}`)}
            onMove={(by) => {
              change((draft) => move(draft.lines, index, by));
              setLine(index + by);
            }}
            onRemove={() => {
              change((draft) => draft.lines.splice(index, 1));
              setLine(Math.max(0, index - 1));
            }}
            onEnter={() => add(index + 1)}
          />
        ))}
      </ol>
      <button className="button add" onClick={() => add(scene.lines.length)}>
        <Plus size={16} /> Add a line
      </button>
    </section>
  );
}

interface LineCardProps {
  line: Line;
  index: number;
  last: boolean;
  current: boolean;
  focus: boolean;
  onFocus: () => void;
  onChange: (apply: (line: Line) => void, key?: string) => void;
  onMove: (by: number) => void;
  onRemove: () => void;
  onEnter: () => void;
}

function LineCard({ line, index, last, current, focus, onFocus, onChange, onMove, onRemove, onEnter }: LineCardProps) {
  const extras = Boolean(line.voice || line.sound || line.background || line.shake || line.if);
  const [open, setOpen] = useState(false);
  const text = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (focus) text.current?.focus();
  }, [focus]);

  return (
    <li className={current ? "line current" : "line"} onFocusCapture={onFocus}>
      <div className="row">
        <Pick
          label="Who talks"
          value={line.speaker}
          none="Narrator"
          options={characterOptions}
          onChange={(speaker) =>
            onChange((draft) => {
              assign(draft, "speaker", speaker);
              delete draft.emotion;
            })
          }
        />
        {line.speaker && (
          <Pick
            label="Face"
            value={line.emotion}
            none="Same face"
            options={emotionOptions(line.speaker)}
            onChange={(emotion) => onChange((draft) => assign(draft, "emotion", emotion))}
          />
        )}
        <div className="spacer" />
        <button className="icon-button" aria-label="Move up" disabled={index === 0} onClick={() => onMove(-1)}>
          <ArrowUp size={15} />
        </button>
        <button className="icon-button" aria-label="Move down" disabled={last} onClick={() => onMove(1)}>
          <ArrowDown size={15} />
        </button>
        <button className={extras ? "icon-button on" : "icon-button"} aria-label="More about this line" title="Sound, background, condition" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Settings2 size={15} />
        </button>
        <button className="icon-button" aria-label="Delete the line" onClick={onRemove}>
          <X size={15} />
        </button>
      </div>
      <div className="grow" data-text={line.text + " "}>
        <textarea
          ref={text}
          rows={1}
          aria-label={`Line ${index + 1}`}
          value={line.text}
          placeholder={line.speaker ? `What ${nameOf(line.speaker)} says` : "What the narrator says"}
          onChange={(event) => onChange((draft) => (draft.text = event.target.value.replace(/\n/g, " ")), "text")}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            event.preventDefault();
            onEnter();
          }}
        />
      </div>
      {open && (
        <div className="line-more">
          <Field label="Voice">
            <SoundPick kind="voices" label="Voice" none="No voice" value={line.voice} onChange={(voice) => onChange((draft) => assign(draft, "voice", voice))} />
          </Field>
          <Field label="Sound">
            <SoundPick kind="sounds" label="Sound" none="No sound" value={line.sound} onChange={(sound) => onChange((draft) => assign(draft, "sound", sound))} />
          </Field>
          <Field label="Changes the background to">
            <Pick
              label="Background"
              none="Stays the same"
              value={line.background}
              options={Object.entries(library.backgrounds).map(([id, { label }]) => [id, label])}
              onChange={(background) => onChange((draft) => assign(draft, "background", background))}
            />
          </Field>
          <label className="check">
            <input type="checkbox" checked={Boolean(line.shake)} onChange={(event) => onChange((draft) => assign(draft, "shake", event.target.checked || undefined))} />
            Shake the text
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={Boolean(line.if)}
              onChange={(event) => onChange((draft) => assign(draft, "if", event.target.checked ? { kind: "flag", flag: "", is: true } : undefined))}
            />
            Only show it if...
          </label>
          {line.if && <ConditionFields value={line.if} onChange={(condition) => onChange((draft) => (draft.if = condition), "if")} />}
        </div>
      )}
    </li>
  );
}

function Next({ id, scene, change }: SectionProps & { id: string }) {
  const mode = scene.choices?.length ? "asks" : scene.ending ? "ends" : "goes";
  const setMode = (to: "goes" | "asks" | "ends") => {
    if (to === mode) return;
    change((draft) => {
      const onward = draft.next?.find((branch) => !branch.if)?.to ?? draft.choices?.[0]?.to ?? "";
      delete draft.next;
      delete draft.choices;
      delete draft.ending;
      if (to === "goes" && onward) draft.next = [{ to: onward }];
      if (to === "asks") draft.choices = [{ text: "", to: onward }, { text: "", to: "" }];
      if (to === "ends") draft.ending = { title: "The End" };
    });
  };

  return (
    <section>
      <h3>After the last line</h3>
      <div className="switch wide" role="radiogroup" aria-label="After the last line">
        {(
          [
            ["goes", "Goes on"],
            ["asks", "Asks the player"],
            ["ends", "Ends the story"],
          ] as const
        ).map(([value, label]) => (
          <button key={value} role="radio" aria-checked={mode === value} onClick={() => setMode(value)}>
            {label}
          </button>
        ))}
      </div>
      {mode === "goes" && <Branches id={id} scene={scene} change={change} />}
      {mode === "asks" && <Choices id={id} scene={scene} change={change} />}
      {mode === "ends" && scene.ending && (
        <>
          <Field label="Title of the ending">
            <input value={scene.ending.title} onChange={(event) => change((draft) => (draft.ending!.title = event.target.value), "ending")} />
          </Field>
          <Field label="Last words">
            <textarea
              rows={3}
              value={scene.ending.text ?? ""}
              onChange={(event) => change((draft) => assign(draft.ending!, "text", event.target.value || undefined), "ending-text")}
            />
          </Field>
        </>
      )}
    </section>
  );
}

function Branches({ id, scene, change }: SectionProps & { id: string }) {
  const { story, addScene } = useStudio();
  const branches = scene.next ?? [];
  const conditional = branches.map((branch, index) => ({ branch, index })).filter(({ branch }) => branch.if);
  const otherwise = branches.findIndex((branch) => !branch.if);

  // Conditions are tried in order, so the exit without one always has to stay last.
  const setNext = (next: Branch[], key?: string) =>
    change((draft) => {
      const sorted = [...next.filter((branch) => branch.if), ...next.filter((branch) => !branch.if)];
      assign(draft, "next", sorted.length ? sorted : undefined);
    }, key);

  return (
    <>
      {conditional.map(({ branch, index }) => (
        <div className="card" key={index}>
          <div className="row">
            <span className="row-label">Only if</span>
            <div className="spacer" />
            <button className="icon-button" aria-label="Remove this exit" onClick={() => setNext(branches.filter((_, at) => at !== index))}>
              <X size={15} />
            </button>
          </div>
          <ConditionFields value={branch.if!} onChange={(condition) => setNext(branches.map((other, at) => (at === index ? { ...other, if: condition } : other)), `next-${index}`)} />
          <Field label="Goes to">
            <Pick
              label="Goes to"
              value={branch.to || undefined}
              options={sceneOptions(story, id)}
              onChange={(to) => to && setNext(branches.map((other, at) => (at === index ? { ...other, to } : other)))}
            />
          </Field>
        </div>
      ))}
      <Field label={conditional.length ? "Otherwise goes to" : "Goes to"}>
        <Pick
          label="Goes to"
          value={branches[otherwise]?.to}
          none="Nowhere"
          options={sceneOptions(story, id)}
          onChange={(to) => setNext([...conditional.map(({ branch }) => branch), ...(to ? [{ to }] : [])])}
        />
      </Field>
      {otherwise < 0 && <p className="hint">With nowhere to go, the story ends here. If the scene interrupted another one, it goes back to it.</p>}
      <div className="row">
        <button className="button add" onClick={() => addScene({ scene: id })}>
          <Plus size={16} /> New scene
        </button>
        <button
          className="button add"
          disabled={Object.keys(story.scenes).length < 2}
          onClick={() => setNext([...branches, { if: { kind: "flag", flag: "", is: true }, to: sceneOptions(story, id)[0][0] }])}
        >
          <Plus size={16} /> Condition
        </button>
      </div>
    </>
  );
}

function Choices({ id, scene, change }: SectionProps & { id: string }) {
  const { story, addScene } = useStudio();
  const choices = scene.choices ?? [];
  const edit = (index: number, apply: (choice: Choice) => void, key?: string) =>
    change((draft) => apply(draft.choices![index]), key && `choice-${index}-${key}`);

  return (
    <>
      {choices.map((choice, index) => (
        <div className="card" key={index}>
          <div className="row">
            <input
              aria-label={`Choice ${index + 1}`}
              value={choice.text}
              placeholder={`Choice ${index + 1}`}
              onChange={(event) => edit(index, (draft) => (draft.text = event.target.value), "text")}
            />
            <button className="icon-button" aria-label="Move up" disabled={index === 0} onClick={() => change((draft) => move(draft.choices!, index, -1))}>
              <ArrowUp size={15} />
            </button>
            <button className="icon-button" aria-label="Remove the choice" disabled={choices.length === 1} onClick={() => change((draft) => draft.choices!.splice(index, 1))}>
              <X size={15} />
            </button>
          </div>
          <div className="row">
            <span className="row-label">Goes to</span>
            <Pick label="Goes to" value={choice.to || undefined} options={sceneOptions(story, id)} onChange={(to) => edit(index, (draft) => (draft.to = to ?? ""))} />
            {!choice.to && (
              <button className="link" onClick={() => addScene({ scene: id, choice: index })}>
                New scene
              </button>
            )}
          </div>
          <EffectsFields value={choice.effects} onChange={(effects) => edit(index, (draft) => assign(draft, "effects", effects), "effects")} />
        </div>
      ))}
      <button className="button add" onClick={() => change((draft) => draft.choices!.push({ text: "", to: "" }))}>
        <Plus size={16} /> Add a choice
      </button>
    </>
  );
}

function Place({ scene, change }: SectionProps) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const chosen = strip.current?.querySelector<HTMLElement>("[aria-checked=true]");
    if (chosen && strip.current) strip.current.scrollLeft = chosen.offsetLeft - 120;
  }, []);

  return (
    <section>
      <h3>Place and music</h3>
      <div className="backgrounds" role="radiogroup" aria-label="Background" ref={strip}>
        {Object.entries(library.backgrounds).map(([id, { label }]) => (
          <button key={id} role="radio" aria-checked={scene.background === id} onClick={() => change((draft) => (draft.background = id))}>
            <img src={backgroundUrl(id)} alt="" loading="lazy" />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <Field label="Music">
        <SoundPick kind="music" label="Music" none="Keeps what was playing" value={scene.music} onChange={(music) => change((draft) => assign(draft, "music", music))} />
      </Field>
      <Field label="Sound at the start">
        <SoundPick kind="sounds" label="Sound at the start" none="No sound" value={scene.sound} onChange={(sound) => change((draft) => assign(draft, "sound", sound))} />
      </Field>
    </section>
  );
}

function People({ scene, change }: SectionProps) {
  const people = scene.characters ?? [];
  const absent = characterOptions.filter(([id]) => !people.some((person) => person.id === id));
  const setPeople = (next: SceneCharacter[]) => change((draft) => assign(draft, "characters", next.length ? next : undefined));
  const edit = (index: number, part: Partial<SceneCharacter>) =>
    setPeople(
      people.map((person, at) =>
        at === index ? (Object.fromEntries(Object.entries({ ...person, ...part }).filter(([, value]) => value !== undefined)) as unknown as SceneCharacter) : person
      )
    );

  return (
    <section>
      <h3>On stage</h3>
      {people.map((person, index) => (
        <div className="row" key={person.id}>
          <span className="row-label">{nameOf(person.id)}</span>
          <Pick label={`Face of ${nameOf(person.id)}`} value={person.emotion ?? "neutral"} options={emotionOptions(person.id)} onChange={(emotion) => edit(index, { emotion })} />
          <Pick
            label={`Entrance of ${nameOf(person.id)}`}
            value={person.motion}
            none="Just there"
            options={[
              ["fade", "Fades in"],
              ["bounce", "Jumps"],
              ["shake", "Trembles"],
            ]}
            onChange={(motion) => edit(index, { motion: motion as SceneCharacter["motion"] })}
          />
          <button className="icon-button" aria-label={`Take ${nameOf(person.id)} off stage`} onClick={() => setPeople(people.filter((_, at) => at !== index))}>
            <X size={15} />
          </button>
        </div>
      ))}
      {absent.length > 0 && <Pick label="Bring someone on stage" value={undefined} none="Bring someone on stage..." options={absent} onChange={(id) => id && setPeople([...people, { id }])} />}
    </section>
  );
}
