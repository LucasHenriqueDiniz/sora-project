import {
  ArrowDown,
  ArrowUp,
  Bell,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  DoorOpen,
  Flag,
  GitBranch,
  ImageIcon,
  Music,
  Play,
  Plus,
  SlidersHorizontal,
  StickyNote,
  Trash2,
  UserMinus,
  UserPlus,
  Vibrate,
  Volume2,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { MOVES, SPOTS, TRANSITIONS, type Condition, type Go, type Move, type Scene, type Spot, type Step, type Transition } from "@core/types.ts";
import { humanize } from "@core/script.ts";
import { nameOf, peopleOptions } from "./art";
import { frameAt, Picture } from "./Picture";
import { freeName, slug, useStudio } from "./store";
import { ConditionFields, FacePick, Field, NumberInput, Pick, PlacePick, sceneOptions, SoundPick, TextArea, TextInput, ValueInput, ValuePick } from "./ui";

type Change = (apply: (scene: Scene) => void, key?: string) => void;

/** The panel on the right: the picture on top, and everything about the scene under it. */
export default function Inspector() {
  const { project, scene: id, edit } = useStudio();
  const scene = project.story.scenes[id];
  if (!scene) {
    return (
      <aside className="inspector empty">
        <p>Pick a scene to edit it.</p>
      </aside>
    );
  }
  /** Typing in the same field counts as one step to undo. */
  const change: Change = (apply, key) => edit((draft) => apply(draft.scenes[id]), key && `${id}:${key}`);
  return (
    <aside className="inspector">
      <Preview />
      <div className="inspector-body" key={id}>
        <Head id={id} scene={scene} change={change} />
        <Steps id={id} scene={scene} change={change} />
        <After id={id} scene={scene} change={change} />
      </div>
    </aside>
  );
}

export function Preview() {
  const { project, scene: id, step, select, play, setView, view } = useStudio();
  const scene = project.story.scenes[id];
  if (!scene) return null;
  const { all, index, frame } = frameAt(scene, step);
  return (
    <div className="preview">
      <Picture frame={frame} choices={index === all.length - 1 ? scene.choices : undefined} />
      <div className="preview-bar">
        <button className="icon-button" aria-label="Line before" disabled={index <= 0} onClick={() => select(id, all[index - 1].step)}>
          <ChevronLeft size={16} />
        </button>
        <span>{all.length ? `Line ${index + 1} of ${all.length}` : "Only decides where to go"}</span>
        <button className="icon-button" aria-label="Line after" disabled={index >= all.length - 1} onClick={() => select(id, all[index + 1].step)}>
          <ChevronRight size={16} />
        </button>
        <div className="spacer" />
        {view !== "script" && (
          <button className="link quiet" onClick={() => setView("script")}>
            <Code2 size={14} /> Script
          </button>
        )}
        <button className="link" onClick={() => play({ scene: id, step: frame?.step ?? 0 })}>
          <Play size={13} fill="currentColor" /> Play from here
        </button>
      </div>
    </div>
  );
}

interface SectionProps {
  id: string;
  scene: Scene;
  change: Change;
}

function Head({ id, scene, change }: SectionProps) {
  const { project, edit, removeScene, renameScene } = useStudio();
  const first = project.story.start === id;
  return (
    <>
      <div className="scene-head">
        <TextInput
          className="scene-name"
          aria-label="Name of the scene"
          value={scene.name}
          onFocus={(event) => scene.name === "New scene" && event.target.select()}
          onChange={(event) => change((draft) => (draft.name = event.target.value.replaceAll('"', "'")), "name")}
          onBlur={() => {
            // The script calls the scene by a name too. A new one takes it from here.
            const better = slug(scene.name);
            if (/^new_scene/.test(id) && better && better !== id && better !== "new_scene") renameScene(id, freeName(better, Object.keys(project.story.scenes)));
          }}
        />
        <button className="icon-button" disabled={first} title={first ? "The story starts here" : "Start the story here"} aria-label="Start the story here" onClick={() => edit((draft) => (draft.start = id))}>
          <Flag size={16} fill={first ? "currentColor" : "none"} />
        </button>
        <button className="icon-button" disabled={first} title={first ? "The first scene cannot be deleted" : "Delete the scene"} aria-label="Delete the scene" onClick={() => removeScene(id)}>
          <Trash2 size={16} />
        </button>
      </div>
      <p className="hint">
        <code>{id}</code> in {scene.file}.vn
      </p>
      <Field label="Opens a chapter">
        <TextInput
          value={scene.chapter ?? ""}
          placeholder="Chapter 1: Morning"
          onChange={(event) =>
            change((draft) => {
              if (event.target.value.trim()) draft.chapter = event.target.value;
              else delete draft.chapter;
            }, "chapter")
          }
        />
      </Field>
    </>
  );
}

/** The steps someone can add, in the order they tend to be needed. */
const KINDS: Record<Step["do"], { label: string; icon: ReactNode; make: () => Step }> = {
  say: { label: "A line", icon: null, make: () => ({ do: "say", text: "" }) },
  place: { label: "Change the place", icon: <ImageIcon size={15} />, make: () => ({ do: "place", place: Object.keys(useStudio.getState().project.library.places)[0] ?? "somewhere" }) },
  show: { label: "Someone comes in", icon: <UserPlus size={15} />, make: () => ({ do: "show", who: peopleOptions()[0]?.[0] ?? "someone", move: "fade" }) },
  hide: { label: "Someone leaves", icon: <UserMinus size={15} />, make: () => ({ do: "hide", who: "all" }) },
  music: { label: "Music", icon: <Music size={15} />, make: () => ({ do: "music", name: Object.keys(useStudio.getState().project.library.music)[0] ?? "" }) },
  sound: { label: "Sound", icon: <Volume2 size={15} />, make: () => ({ do: "sound", name: Object.keys(useStudio.getState().project.library.sounds)[0] ?? "sound" }) },
  set: { label: "Change a value", icon: <SlidersHorizontal size={15} />, make: newSet },
  notice: { label: "Notice on screen", icon: <Bell size={15} />, make: () => ({ do: "notice", text: "Something changed" }) },
  shake: { label: "Shake the screen", icon: <Vibrate size={15} />, make: () => ({ do: "shake" }) },
  flash: { label: "Flash the screen", icon: <Zap size={15} />, make: () => ({ do: "flash" }) },
  later: { label: "A scene cuts in later", icon: <Clock size={15} />, make: () => ({ do: "later", lines: 3, scene: sceneOptions()[0]?.[0] ?? "scene" }) },
  note: { label: "Note to self", icon: <StickyNote size={15} />, make: () => ({ do: "note", text: "..." }) },
};

function newSet(): Step {
  const [name, info] = Object.entries(useStudio.getState().project.story.values)[0] ?? ["value", { start: 0 }];
  return typeof info.start === "number" ? { do: "set", name, how: "+", value: 1 } : { do: "set", name, how: "=", value: typeof info.start === "boolean" ? true : "" };
}

function AddStep({ kinds, onAdd }: { kinds: Step["do"][]; onAdd: (step: Step) => void }) {
  return (
    <select className="add-step" aria-label="Add something else" value="" onChange={(event) => onAdd(KINDS[event.target.value as Step["do"]].make())}>
      <option value="">+ Something else</option>
      {kinds.map((kind) => (
        <option key={kind} value={kind}>
          {KINDS[kind].label}
        </option>
      ))}
    </select>
  );
}

function Steps({ id, scene, change }: SectionProps) {
  const { step: current, select } = useStudio();
  const [focus, setFocus] = useState<number | null>(null);

  const add = (at: number, step: Step) => {
    change((draft) => draft.steps.splice(at, 0, step));
    select(id, at);
    setFocus(step.do === "say" ? at : null);
  };
  const addLine = (at: number) => {
    // A conversation usually goes back and forth, so the new line takes the voice of the one before last.
    const said = scene.steps.slice(0, at).filter((step) => step.do === "say");
    const who = (said.at(-2) ?? said.at(-1))?.who;
    add(at, { do: "say", ...(who && { who }), text: "" });
  };
  const next = scene.steps.length ? Math.min(current, scene.steps.length - 1) + 1 : 0;

  return (
    <section>
      <h3>What happens</h3>
      <ol className="steps">
        {scene.steps.map((step, index) => (
          <StepRow
            key={index}
            step={step}
            current={index === current}
            focus={focus === index}
            first={index === 0}
            last={index === scene.steps.length - 1}
            onFocus={() => {
              if (index !== current) select(id, index);
              if (focus !== index) setFocus(null);
            }}
            onChange={(next, key) => change((draft) => (draft.steps[index] = next), key && `step-${index}-${key}`)}
            onMove={(by) => {
              change((draft) => draft.steps.splice(index + by, 0, ...draft.steps.splice(index, 1)));
              select(id, index + by);
            }}
            onRemove={() => {
              change((draft) => draft.steps.splice(index, 1));
              select(id, Math.max(0, index - 1));
            }}
            onEnter={() => addLine(index + 1)}
          />
        ))}
      </ol>
      <div className="row">
        <button className="button add" onClick={() => addLine(next)}>
          <Plus size={16} /> Line
        </button>
        <AddStep kinds={(Object.keys(KINDS) as Step["do"][]).filter((kind) => kind !== "say")} onAdd={(step) => add(next, step)} />
      </div>
    </section>
  );
}

interface StepRowProps {
  step: Step;
  current?: boolean;
  focus?: boolean;
  first?: boolean;
  last?: boolean;
  onFocus?: () => void;
  onChange: (step: Step, key?: string) => void;
  onMove?: (by: number) => void;
  onRemove: () => void;
  onEnter?: () => void;
}

/** Takes out what is empty, so the script only says what matters. */
const clean = <T extends object>(step: T): T => Object.fromEntries(Object.entries(step).filter(([, value]) => value !== undefined)) as T;

function StepRow({ step, current, focus, first, last, onFocus, onChange, onMove, onRemove, onEnter }: StepRowProps) {
  const text = useRef<HTMLTextAreaElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    if (focus) text.current?.focus();
  }, [focus]);

  const set = (part: Partial<Step>, key?: string) => onChange(clean({ ...step, ...part }) as Step, key);
  const tools = (
    <span className="tools">
      {onMove && (
        <>
          <button className="icon-button" aria-label="Move up" disabled={first} onClick={() => onMove(-1)}>
            <ArrowUp size={14} />
          </button>
          <button className="icon-button" aria-label="Move down" disabled={last} onClick={() => onMove(1)}>
            <ArrowDown size={14} />
          </button>
        </>
      )}
      {step.do !== "note" && (
        <button className={step.if || (step.do === "say" && step.voice) ? "icon-button on" : "icon-button"} aria-label="More" title={step.do === "say" ? "Voice and condition" : "Condition"} aria-expanded={more} onClick={() => setMore(!more)}>
          <GitBranch size={14} />
        </button>
      )}
      <button className="icon-button" aria-label="Remove" onClick={onRemove}>
        <X size={14} />
      </button>
    </span>
  );
  const extra = (more || step.if) && (
    <div className="step-more">
      {step.do === "say" && more && <SoundPick kind="voices" label="Voice" none="No voice" value={step.voice} onChange={(voice) => set({ voice })} />}
      {step.if ? (
        <ConditionFields value={step.if} onChange={(condition) => set({ if: condition }, "if")} />
      ) : (
        <button className="link small" onClick={() => set({ if: newCondition() })}>
          <Plus size={13} /> Only if...
        </button>
      )}
    </div>
  );

  if (step.do === "say") {
    return (
      <li className={current ? "step line current" : "step line"} onFocusCapture={onFocus}>
        <div className="row">
          <Pick label="Who talks" value={step.who} none="Narrator" options={peopleOptions()} onChange={(who) => set({ who, face: undefined })} />
          {step.who && <FacePick who={step.who} value={step.face} none="Same face" onChange={(face) => set({ face })} />}
          <div className="spacer" />
          {tools}
        </div>
        <div className="grow" data-text={`${step.text} `}>
          <TextArea
            ref={text}
            rows={1}
            aria-label="Line"
            value={step.text}
            placeholder={step.who ? `What ${nameOf(step.who)} says` : "What the narrator says"}
            onChange={(event) => set({ text: event.target.value.replace(/\n/g, " ") }, "text")}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              onEnter?.();
            }}
          />
        </div>
        {extra}
      </li>
    );
  }
  return (
    <li className={current ? "step current" : "step"} onFocusCapture={onFocus} onClick={onFocus}>
      <div className="row">
        <span className="step-icon" title={KINDS[step.do].label}>
          {KINDS[step.do].icon}
        </span>
        <StepFields step={step} set={set} />
        <div className="spacer" />
        {tools}
      </div>
      {extra}
    </li>
  );
}

const named = (list: readonly string[]) => list.map((id): [string, string] => [id, humanize(id)]);

function StepFields({ step, set }: { step: Step; set: (part: Partial<Step>, key?: string) => void }) {
  switch (step.do) {
    case "place":
      return (
        <>
          <PlacePick value={step.place} onChange={(place) => set({ place })} />
          <Pick label="How it changes" value={step.with ?? "fade"} options={named(TRANSITIONS)} onChange={(how) => set({ with: how === "fade" ? undefined : (how as Transition) })} />
        </>
      );
    case "show":
      return (
        <>
          <Pick label="Who comes in" value={step.who} options={peopleOptions()} onChange={(who) => who && set({ who, face: undefined })} />
          <FacePick who={step.who} value={step.face} none="Usual face" onChange={(face) => set({ face })} />
          <Pick label="Where" value={step.at} none="Anywhere" options={named(SPOTS)} onChange={(at) => set({ at: at as Spot | undefined })} />
          <Pick label="How" value={step.move} none="Just there" options={named(MOVES).filter(([id]) => id !== "cut")} onChange={(move) => set({ move: move as Move | undefined })} />
        </>
      );
    case "hide":
      return <Pick label="Who leaves" value={step.who} options={[["all", "Everyone"], ...peopleOptions()]} onChange={(who) => who && set({ who })} />;
    case "music":
      return <SoundPick kind="music" label="Music" none="Stop the music" value={step.name || undefined} onChange={(name) => set({ name: name ?? "" })} />;
    case "sound":
      return <SoundPick kind="sounds" label="Sound" value={step.name} onChange={(name) => name && set({ name })} />;
    case "set":
      return (
        <>
          <ValuePick
            value={step.name}
            onChange={(name, start) => set({ name, how: typeof start === "number" ? "+" : "=", value: typeof start === "number" ? 1 : typeof start === "boolean" ? true : "" })}
          />
          {typeof step.value === "number" && (
            <Pick
              label="What to do"
              value={step.how}
              options={[
                ["+", "plus"],
                ["-", "minus"],
                ["=", "becomes"],
              ]}
              onChange={(how) => set({ how: how as "+" | "-" | "=" })}
            />
          )}
          <ValueInput value={step.value} onChange={(value) => set({ value }, "value")} />
        </>
      );
    case "notice":
    case "note":
      return <TextInput aria-label={KINDS[step.do].label} value={step.text} onChange={(event) => set({ text: event.target.value }, "text")} />;
    case "later":
      return (
        <>
          <NumberInput label="Lines until it cuts in" min={0} value={step.lines} onChange={(lines) => set({ lines }, "lines")} />
          <span className="hint">lines later</span>
          <Pick label="Scene that cuts in" value={step.scene} options={sceneOptions()} onChange={(scene) => scene && set({ scene })} />
        </>
      );
    default:
      return <span>{KINDS[step.do].label}</span>;
  }
}

function newCondition(): Condition {
  const [name, info] = Object.entries(useStudio.getState().project.story.values)[0] ?? ["", { start: false }];
  return typeof info.start === "number" ? [{ name, is: ">=", value: 1 }] : [{ name, is: "==", value: typeof info.start === "boolean" ? true : "" }];
}

function After(props: SectionProps) {
  const { scene, change } = props;
  const mode = scene.choices?.length ? "asks" : scene.ending ? "ends" : "goes";
  const setMode = (to: typeof mode) => {
    if (to === mode) return;
    change((draft) => {
      const onward = draft.go?.find((go) => !go.if)?.to ?? draft.choices?.[0]?.to ?? "";
      delete draft.go;
      delete draft.choices;
      delete draft.ending;
      if (to === "goes" && onward) draft.go = [{ to: onward }];
      if (to === "asks") draft.choices = [{ text: "Yes", to: onward, steps: [] }, { text: "No", to: "", steps: [] }];
      if (to === "ends") draft.ending = { title: "The End" };
    });
  };
  return (
    <section>
      <h3>And then</h3>
      <div className="switch wide" role="radiogroup" aria-label="And then">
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
      {mode === "goes" && <Exits {...props} />}
      {mode === "asks" && <Choices {...props} />}
      {mode === "ends" && scene.ending && (
        <>
          <Field label="Title of the ending">
            <TextInput value={scene.ending.title} onChange={(event) => change((draft) => (draft.ending!.title = event.target.value.replaceAll('"', "'")), "ending")} />
          </Field>
          <Field label="Last words">
            <TextArea
              rows={3}
              value={scene.ending.text ?? ""}
              onChange={(event) =>
                change((draft) => {
                  if (event.target.value) draft.ending!.text = event.target.value.replace(/\n/g, " ");
                  else delete draft.ending!.text;
                }, "ending-text")
              }
            />
          </Field>
        </>
      )}
    </section>
  );
}

function Exits({ id, scene, change }: SectionProps) {
  const { addScene } = useStudio();
  const exits = scene.go ?? [];
  const conditional = exits.filter((go) => go.if);
  const otherwise = exits.find((go) => !go.if);
  // They are tried in order, so the exit without a condition always has to stay last.
  const setGo = (tests: Go[], open: Go | undefined, key?: string) =>
    change((draft) => {
      const go = [...tests, ...(open ? [open] : [])];
      if (go.length) draft.go = go;
      else delete draft.go;
    }, key);

  return (
    <>
      {conditional.map((go, index) => (
        <div className="card" key={index}>
          <ConditionFields
            value={go.if!}
            onChange={(condition) => setGo(condition ? conditional.map((one, at) => (at === index ? { ...one, if: condition } : one)) : conditional.filter((_, at) => at !== index), otherwise, `go-${index}`)}
          />
          <div className="row">
            <span className="row-label">goes to</span>
            <Pick label="Goes to" value={go.to} options={sceneOptions(id)} onChange={(to) => to && setGo(conditional.map((one, at) => (at === index ? { ...one, to } : one)), otherwise)} />
          </div>
        </div>
      ))}
      <Field label={conditional.length ? "Otherwise goes to" : "Goes to"}>
        <Pick label="Goes to" value={otherwise?.to} none="Nowhere" options={sceneOptions(id)} onChange={(to) => setGo(conditional, to ? { to } : undefined)} />
      </Field>
      <div className="row">
        <button className="button add" onClick={() => addScene({ scene: id })}>
          <Plus size={16} /> New scene
        </button>
        <button className="button add" disabled={!sceneOptions(id).length} onClick={() => setGo([...conditional, { if: newCondition(), to: sceneOptions(id)[0][0] }], otherwise)}>
          <DoorOpen size={16} /> Exit with a condition
        </button>
      </div>
    </>
  );
}

const QUIET: Step["do"][] = ["set", "notice", "sound", "later", "note"];

function Choices({ id, scene, change }: SectionProps) {
  const { addScene } = useStudio();
  const choices = scene.choices ?? [];
  return (
    <>
      {choices.map((choice, index) => (
        <div className="card" key={index}>
          <div className="row">
            <TextInput
              aria-label={`Choice ${index + 1}`}
              value={choice.text}
              placeholder={`Choice ${index + 1}`}
              onChange={(event) => change((draft) => (draft.choices![index].text = event.target.value), `choice-${index}`)}
            />
            <button className="icon-button" aria-label="Move up" disabled={index === 0} onClick={() => change((draft) => draft.choices!.splice(index - 1, 0, ...draft.choices!.splice(index, 1)))}>
              <ArrowUp size={14} />
            </button>
            <button
              className={choice.if ? "icon-button on" : "icon-button"}
              aria-label="Only show it if..."
              title="Condition"
              onClick={() =>
                change((draft) => {
                  if (choice.if) delete draft.choices![index].if;
                  else draft.choices![index].if = newCondition();
                })
              }
            >
              <GitBranch size={14} />
            </button>
            <button className="icon-button" aria-label="Remove the choice" disabled={choices.length === 1} onClick={() => change((draft) => draft.choices!.splice(index, 1))}>
              <X size={14} />
            </button>
          </div>
          {choice.if && (
            <ConditionFields
              value={choice.if}
              onChange={(condition) =>
                change((draft) => {
                  if (condition) draft.choices![index].if = condition;
                  else delete draft.choices![index].if;
                }, `choice-if-${index}`)
              }
            />
          )}
          <div className="row">
            <span className="row-label">goes to</span>
            <Pick label="Goes to" value={choice.to || undefined} options={sceneOptions(id)} onChange={(to) => change((draft) => (draft.choices![index].to = to ?? ""))} />
            {!choice.to && (
              <button className="link" onClick={() => addScene({ scene: id, choice: index })}>
                New scene
              </button>
            )}
          </div>
          {choice.steps.length > 0 && (
            <ol className="steps">
              {choice.steps.map((step, at) => (
                <StepRow
                  key={at}
                  step={step}
                  onChange={(next, key) => change((draft) => (draft.choices![index].steps[at] = next), key && `choice-${index}-${at}-${key}`)}
                  onRemove={() => change((draft) => draft.choices![index].steps.splice(at, 1))}
                />
              ))}
            </ol>
          )}
          <AddStep kinds={QUIET} onAdd={(step) => change((draft) => draft.choices![index].steps.push(step))} />
        </div>
      ))}
      <button className="button add" onClick={() => change((draft) => draft.choices!.push({ text: "Another choice", to: "", steps: [] }))}>
        <Plus size={16} /> Choice
      </button>
    </>
  );
}
