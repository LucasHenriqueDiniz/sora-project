import {
  ArrowDown,
  ArrowUp,
  Bell,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock,
  DoorOpen,
  Flag,
  Gamepad2,
  GitBranch,
  ImageIcon,
  MapPin,
  MessageCircle,
  Music,
  PencilLine,
  Play,
  Plus,
  SlidersHorizontal,
  StickyNote,
  Timer,
  Trash2,
  UserMinus,
  UserPlus,
  Vibrate,
  Volume2,
  X,
  Zap,
  ZoomIn,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { nextSpeaker } from "@core/direct.ts";
import { BUILT_IN } from "@core/games.ts";
import { humanize, parseScript, slug, writeStep } from "@core/script.ts";
import { LIGHTS, MOVES, SPOTS, TRANSITIONS, WEATHERS, type Choice, type Condition, type Go, type Light, type Move, type Play as PlayStep, type Scene, type Spot, type Step, type Transition, type Weather } from "@core/types.ts";
import { library, nameOf, peopleOptions, placesNow } from "./art";
import { Moment, momentAt } from "./Moment";
import { freeName, useStudio } from "./store";
import { ConditionFields, FacePick, Field, GamePick, isVideo, NumberInput, PersonPick, Pick, PlacePick, sceneOptions, SoundPick, TextArea, TextInput, useKeys, ValueInput, ValuePick } from "./ui";

type Change = (apply: (scene: Scene) => void, key?: string) => void;

/** The panel on the right: everything about the scene, with the picture on top when nothing else shows it. */
export default function Inspector({ picture }: { picture?: boolean }) {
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
      {picture && <Preview />}
      <div className="inspector-body" key={id}>
        <Head id={id} scene={scene} change={change} />
        <Steps id={id} scene={scene} change={change} />
        <After id={id} scene={scene} change={change} />
      </div>
    </aside>
  );
}

export function Preview() {
  const { project, scene: id, step, select, play, setView } = useStudio();
  const scene = project.story.scenes[id];
  if (!scene) return null;
  const { all, index, frame, at, stage } = momentAt(scene, step, project.story.people);
  const line = frame?.on.do === "say" ? frame.on : undefined;
  return (
    <div className="preview">
      <Moment stage={stage} on={frame?.on} choices={frame ? undefined : scene.choices} />
      {line && !stage.chat && (
        <div className="picture-line">
          {line.who && <b style={{ background: project.story.people[line.who]?.color }}>{nameOf(line.who)}</b>}
          <p>{line.text}</p>
        </div>
      )}
      {!frame && scene.choices && (
        <div className="picture-choices">
          {scene.choices.map((choice, one) => !choice.spot && <span key={one}>{choice.text || "Empty choice"}</span>)}
        </div>
      )}
      <div className="preview-bar">
        <button className="icon-button" aria-label="Moment before" disabled={index <= 0} onClick={() => select(id, all[index - 1].step)}>
          <ChevronLeft size={16} />
        </button>
        <span>{frame ? `${index + 1} of ${all.length}` : "The end of the scene"}</span>
        <button className="icon-button" aria-label="Moment after" disabled={!frame} onClick={() => select(id, all[index + 1]?.step ?? scene.steps.length)}>
          <ChevronRight size={16} />
        </button>
        <div className="spacer" />
        <button className="link quiet" onClick={() => setView("stage")}>
          <Clapperboard size={14} /> Direct
        </button>
        <button className="link" onClick={() => play({ scene: id, step: at })}>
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
      {[...(scene.above ?? []), ...(scene.below ?? [])].map((note, index) => (
        <p key={index} className="hint scene-note">
          <StickyNote size={13} /> {note}
        </p>
      ))}
      <div className="row pair">
        {(
          [
            ["chapter", "Opens a chapter", "Chapter 1: Morning"],
            ["timeline", "In another time", "Ten years ago"],
          ] as const
        ).map(([key, label, example]) => (
          <Field key={key} label={label}>
            <TextInput
              value={scene[key] ?? ""}
              placeholder={example}
              onChange={(event) =>
                change((draft) => {
                  if (event.target.value.trim()) draft[key] = event.target.value;
                  else delete draft[key];
                }, key)
              }
            />
          </Field>
        ))}
      </div>
    </>
  );
}

/** The steps someone can add, in the order they tend to be needed. */
export const KINDS: Record<Step["do"], { label: string; icon: ReactNode; make: () => Step }> = {
  say: { label: "A line", icon: null, make: () => ({ do: "say", text: "" }) },
  place: { label: "Another place, light or weather", icon: <ImageIcon size={15} />, make: () => ({ do: "place", place: placesNow()[0]?.id ?? "somewhere" }) },
  show: { label: "Someone comes in", icon: <UserPlus size={15} />, make: () => ({ do: "show", who: peopleOptions()[0]?.[0] ?? "someone", move: "fade" }) },
  hide: { label: "Someone leaves", icon: <UserMinus size={15} />, make: () => ({ do: "hide", who: "all" }) },
  zoom: { label: "Get close to someone", icon: <ZoomIn size={15} />, make: () => ({ do: "zoom", who: peopleOptions()[0]?.[0] ?? "" }) },
  play: { label: "A game or a video", icon: <Gamepad2 size={15} />, make: () => ({ do: "play", game: "timing" }) },
  chat: { label: "Messages on the phone", icon: <MessageCircle size={15} />, make: () => ({ do: "chat", name: peopleOptions()[0]?.[0] ?? "" }) },
  ask: { label: "Something for the player to write", icon: <PencilLine size={15} />, make: () => ({ do: "ask", name: Object.entries(useStudio.getState().project.story.values).find(([, info]) => typeof info.start === "string")?.[0] ?? "player_name", text: "What is your name?" }) },
  music: { label: "Music", icon: <Music size={15} />, make: () => ({ do: "music", name: Object.keys(library().music)[0] ?? "" }) },
  sound: { label: "Sound", icon: <Volume2 size={15} />, make: () => ({ do: "sound", name: Object.keys(library().sounds)[0] ?? "sound" }) },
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

export function AddStep({ kinds, onAdd, label = "Something else" }: { kinds: Step["do"][]; onAdd: (step: Step) => void; label?: string }) {
  return (
    <select className="add-step" aria-label={`Add: ${label}`} value="" onChange={(event) => onAdd(KINDS[event.target.value as Step["do"]].make())}>
      <option value="">+ {label}</option>
      {kinds.map((kind) => (
        <option key={kind} value={kind}>
          {KINDS[kind].label}
        </option>
      ))}
    </select>
  );
}

function Steps({ id, scene, change }: SectionProps) {
  const { project, step: current, select } = useStudio();
  const [focus, setFocus] = useState<number | null>(null);
  const keys = useKeys(scene.steps);

  const add = (at: number, step: Step) => {
    change((draft) => draft.steps.splice(at, 0, step));
    select(id, at);
    setFocus(step.do === "say" ? at : null);
  };
  const addLine = (at: number) => {
    const who = nextSpeaker(scene, at - 1, project.story.people);
    add(at, { do: "say", ...(who && { who }), text: "" });
  };
  const next = scene.steps.length ? Math.min(current, scene.steps.length - 1) + 1 : 0;

  return (
    <section>
      <h3>What happens</h3>
      <ol className="steps">
        {scene.steps.map((step, index) => (
          <StepRow
            key={keys[index]}
            step={step}
            current={index === current}
            focus={focus === index}
            first={index === 0}
            last={index === scene.steps.length - 1}
            onFocus={() => {
              if (index !== current) select(id, index);
              // Only once. Later this place in the list may be of another line.
              setFocus(null);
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
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (focus) text.current?.focus();
  }, [focus]);
  useEffect(() => {
    if (current) row.current?.scrollIntoView({ block: "nearest" });
  }, [current]);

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
      <li ref={row} className={current ? "step line current" : "step line"} onFocusCapture={onFocus}>
        <div className="row">
          <PersonPick label="Who talks" value={step.who} none="Narrator" onChange={(who) => set({ who, face: undefined })} />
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
    <li ref={row} className={current ? "step current" : "step"} onFocusCapture={onFocus} onClick={onFocus}>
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

export const named = (list: readonly string[]) => list.map((id): [string, string] => [id, humanize(id)]);

/** What follows the name of a game in the script: `level=2 hint="two words"`. */
const optionsOf = (step: PlayStep) => writeStep({ ...step, value: undefined, if: undefined }).slice(`@play ${step.game}`.length).trim();
const readOptions = (text: string) => (parseScript(`== a\n@play game ${text}`, "").scenes.a?.steps[0] as PlayStep | undefined)?.options;

export function StepFields({ step, set }: { step: Step; set: (part: Partial<Step>, key?: string) => void }) {
  switch (step.do) {
    case "place":
      return (
        <>
          <PlacePick value={step.place} onChange={(place) => set({ place })} />
          <Pick label="Light" value={step.light} none="Day" options={named(LIGHTS)} onChange={(light) => set({ light: light as Light | undefined })} />
          <Pick label="Weather" value={step.weather} none="Clear" options={named(WEATHERS)} onChange={(weather) => set({ weather: weather as Weather | undefined })} />
          <Pick label="How it changes" value={step.how ?? "fade"} options={named(TRANSITIONS)} onChange={(how) => set({ how: how === "fade" ? undefined : (how as Transition) })} />
        </>
      );
    case "show":
      return (
        <>
          <PersonPick label="Who comes in" value={step.who} onChange={(who) => who && set({ who, face: undefined })} />
          <FacePick who={step.who} value={step.face} none="Usual face" onChange={(face) => set({ face })} />
          <Pick label="Where" value={step.at} none="Anywhere" options={named(SPOTS)} onChange={(at) => set({ at: at as Spot | undefined })} />
          <Pick label="How" value={step.move === "fade" ? undefined : step.move} none="Fades in" options={named(MOVES).flatMap(([id, name]) => (id === "fade" ? [] : [[id, id === "cut" ? "All at once" : name]]))} onChange={(move) => set({ move: move as Move | undefined })} />
        </>
      );
    case "hide":
      return <Pick label="Who leaves" value={step.who} options={[["all", "Everyone"], ...peopleOptions()]} onChange={(who) => who && set({ who })} />;
    case "zoom":
      return <Pick label="Close to" value={step.who || undefined} none="Back to everyone" options={peopleOptions()} onChange={(who) => set({ who: who ?? "" })} />;
    case "chat":
      return (
        <>
          <PersonPick label="With whom" value={step.name || undefined} none="Put the phone away" others={step.name && !peopleOptions().some(([id]) => id === step.name) ? [[step.name, step.name]] : []} onChange={(name) => set({ name: name ?? "" })} />
          {step.name && (
            <Pick
              label="On what"
              value={step.on ?? "phone"}
              options={[
                ["phone", "on the phone"],
                ["computer", "on the computer"],
              ]}
              onChange={(on) => set({ on: on === "computer" ? "computer" : undefined })}
            />
          )}
        </>
      );
    case "play":
      // A video gives nothing back, and has nothing to set.
      if (isVideo(step.game)) return <GamePick label="Video" value={step.game} onChange={(game) => game && set({ game })} />;
      return (
        <>
          <GamePick label="Game" value={step.game} onChange={(game) => game && set(isVideo(game) ? { game, value: undefined, options: undefined } : { game })} />
          <span className="hint">gives</span>
          <ValuePick label="What gets the result" value={step.value ?? ""} none="nothing" onChange={(value) => set({ value: value || undefined })} />
          <TextInput aria-label="Options of the game" value={optionsOf(step)} placeholder={/Options: ([^.]*)/.exec(BUILT_IN[step.game]?.about ?? "") ? "level=2 rounds=3" : "Options, such as level=2"} title={BUILT_IN[step.game]?.about} onChange={(event) => set({ options: readOptions(event.target.value) }, "options")} />
        </>
      );
    case "ask":
      return (
        <>
          <TextInput aria-label="The question" value={step.text} onChange={(event) => set({ text: event.target.value }, "text")} />
          <span className="hint">goes to</span>
          <ValuePick label="What keeps the answer" kind="string" value={step.name} onChange={(name) => name && set({ name })} />
        </>
      );
    case "music":
      return (
        <>
          <SoundPick kind="music" label="Music" none="Stop the music" value={step.name || undefined} onChange={(name) => set({ name: name ?? "", ...(!name && { loop: undefined }) })} />
          {step.name && (
            <button className={step.loop ? "icon-button on" : "icon-button"} aria-pressed={Boolean(step.loop)} title={step.loop ? "It never rests. Good for rain or a crowd" : "It rests after a few minutes. Click to keep it on forever"} aria-label="Never rests" onClick={() => set({ loop: step.loop ? undefined : true })}>
              ∞
            </button>
          )}
        </>
      );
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
          <Pick
            label="What happens"
            value={step.lines === undefined ? "stop" : "after"}
            options={[
              ["after", "After"],
              ["stop", "Call off"],
            ]}
            onChange={(what) => set({ lines: what === "stop" ? undefined : 3 })}
          />
          {step.lines !== undefined && (
            <>
              <NumberInput label="Lines until it cuts in" min={0} value={step.lines} onChange={(lines) => set({ lines }, "lines")} />
              <span className="hint">lines:</span>
            </>
          )}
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

export type Mode = "goes" | "asks" | "ends";
export const modeOf = (scene: Scene): Mode => (scene.choices?.length ? "asks" : scene.ending ? "ends" : "goes");
/** Changes what comes after a scene, keeping where it went. */
export function setMode(scene: Scene, to: Mode) {
  if (to === modeOf(scene)) return;
  const onward = scene.go?.find((go) => !go.if)?.to ?? scene.choices?.[0]?.to ?? "";
  delete scene.go;
  delete scene.choices;
  delete scene.late;
  delete scene.ending;
  if (to === "goes" && onward) scene.go = [{ to: onward }];
  if (to === "asks") scene.choices = [{ text: "Yes", to: onward, steps: [] }, { text: "No", to: "", steps: [] }];
  if (to === "ends") scene.ending = { title: "The End" };
}

function After(props: SectionProps) {
  const { scene, change } = props;
  const mode = modeOf(scene);
  const end = useStudio((state) => state.step >= scene.steps.length);
  const room = useRef<HTMLElement>(null);
  useEffect(() => {
    if (end) room.current?.scrollIntoView({ block: "nearest" });
  }, [end]);
  return (
    <section ref={room} className={end ? "after current" : "after"}>
      <h3>And then</h3>
      <div className="switch wide" role="radiogroup" aria-label="And then">
        {(
          [
            ["goes", "Goes on"],
            ["asks", "Asks the player"],
            ["ends", "Ends the story"],
          ] as const
        ).map(([value, label]) => (
          <button key={value} role="radio" aria-checked={mode === value} onClick={() => change((draft) => setMode(draft, value))}>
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
        <div className="box" key={index}>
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

/** Puts someone at a point of the map, in the place of whoever was `at` there, or nobody. */
function setThere(spot: NonNullable<Choice["spot"]>, at: number, who: string | undefined) {
  const there = [...(spot.who ?? [])];
  there.splice(at, 1, ...(who && !there.includes(who) ? [who] : []));
  if (there.length) spot.who = there;
  else delete spot.who;
}

const QUIET: Step["do"][] = ["set", "notice", "sound", "later", "note"];

function Choices({ id, scene, change }: SectionProps) {
  const { addScene } = useStudio();
  const choices = scene.choices ?? [];
  const keys = useKeys(choices);
  return (
    <>
      {choices.map((choice, index) => (
        <div className="box" key={keys[index]}>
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
              className={choice.spot ? "icon-button on" : "icon-button"}
              aria-pressed={Boolean(choice.spot)}
              aria-label="A point on the picture"
              title={choice.spot ? "It is a point on the picture. Drag it in Stage" : "Make it a point on the picture, as on a map"}
              onClick={() =>
                change((draft) => {
                  if (choice.spot) delete draft.choices![index].spot;
                  else draft.choices![index].spot = { x: Math.min(85, 20 + index * 20), y: 45 };
                })
              }
            >
              <MapPin size={14} />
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
              <button className="link" onClick={() => addScene({ scene: id, exit: `choice-${index}` })}>
                New scene
              </button>
            )}
          </div>
          {choice.spot && (
            <div className="row">
              <span className="row-label">who is there</span>
              {[...(choice.spot.who ?? []), undefined].map((who, at) => (
                <PersonPick key={at} label="Who is there" value={who} none={at ? "and..." : "Nobody"} onChange={(next) => change((draft) => setThere(draft.choices![index].spot!, at, next))} />
              ))}
            </div>
          )}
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
      {scene.late && (
        <div className="box">
          <div className="row">
            <span className="row-label">nobody picks in</span>
            <NumberInput label="Seconds to choose" min={1} value={scene.late.seconds} onChange={(seconds) => seconds > 0 && change((draft) => (draft.late!.seconds = seconds), "late")} />
            <span className="hint">seconds</span>
            <div className="spacer" />
            <button className="icon-button" aria-label="Take all the time" title="Give the player all the time" onClick={() => change((draft) => void delete draft.late)}>
              <X size={14} />
            </button>
          </div>
          <div className="row">
            <span className="row-label">goes to</span>
            <Pick label="Goes to when the time is up" value={scene.late.to} options={sceneOptions(id)} onChange={(to) => to && change((draft) => (draft.late!.to = to))} />
            <button className="link" onClick={() => addScene({ scene: id, exit: "late" })}>
              New scene
            </button>
          </div>
        </div>
      )}
      <div className="row">
        <button className="button add" onClick={() => change((draft) => draft.choices!.push({ text: "Another choice", to: "", steps: [] }))}>
          <Plus size={16} /> Choice
        </button>
        {!scene.late && (
          <button className="button add" title="Where the story goes when nobody picks in time" disabled={!sceneOptions(id).length} onClick={() => change((draft) => (draft.late = { to: sceneOptions(id)[0][0], seconds: 6 }))}>
            <Timer size={16} /> Time to choose
          </button>
        )}
      </div>
    </>
  );
}
