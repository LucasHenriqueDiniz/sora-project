import { ArrowRight, Flag, MessageCircleQuestion, Play, Plus, UserMinus, Vibrate, X, Zap, ZoomIn } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { exits } from "@core/check.ts";
import { addLines, addMoment, bringIn, nextSpeaker, readLines, sendAway, setFeeling, setMusic, setScenery, setSpeaker, stageAt, toggleEffect, wayTo, zoomOn } from "@core/direct.ts";
import { describeStep } from "@core/draw.ts";
import { moveOf, signOf } from "@core/moods.ts";
import { FIRST_LINE } from "@core/project.ts";
import { shots, SPOT } from "@core/run.ts";
import { humanize, writeCondition } from "@core/script.ts";
import { SPOTS, type Light, type Move, type Scene, type Spot, type Stage, type Step, type Weather } from "@core/types.ts";
import { nameOf } from "./art";
import { feelingsOf, sameFeeling } from "./feelings";
import { AddStep, modeOf, setMode, StepFields } from "./Inspector";
import { Moment, momentAt } from "./Moment";
import { useStudio } from "./store";
import { PersonPick, Pick, PlacePick, sceneOptions, SoundPick, TextArea, TextInput, useKeys } from "./ui";

/** Where a scene is directed: point at someone and say what they feel, pick the place, type the line. */
export default function StageView() {
  const { project, scene: id } = useStudio();
  const scene = project.story.scenes[id];
  if (!scene) return <div className="directing" />;
  return <Directing key={id} id={id} scene={scene} />;
}

const LIGHT: [Light, string][] = [
  ["morning", "🌅 Morning"],
  ["sunset", "🌇 Sunset"],
  ["night", "🌙 Night"],
  ["dark", "🌑 Dark"],
  ["memory", "🎞️ Memory"],
];
const WEATHER: [Weather, string][] = [
  ["rain", "🌧️ Rain"],
  ["storm", "⛈️ Storm"],
  ["snow", "❄️ Snow"],
  ["petals", "🌸 Petals"],
  ["leaves", "🍂 Leaves"],
  ["fog", "🌫️ Fog"],
  ["fireflies", "✨ Fireflies"],
];
/** What the bar on top already shows. */
const IN_THE_BAR = ["music", "shake", "flash"];

type Direct = (change: (draft: Scene, at: number) => number | void, key?: string) => void;

function Directing({ id, scene }: { id: string; scene: Scene }) {
  const { project, step, edit, select, play } = useStudio();
  const { story } = project;
  const { all, index, frame, at, stage } = momentAt(scene, step, story.people);
  const line = frame?.on.do === "say" ? frame.on : undefined;
  const from = wayTo(scene, at);
  const way = scene.steps.slice(from, at);
  const keys = useKeys(scene.steps);

  const [picked, setPicked] = useState<string>();
  const onStage = (who: string | undefined) => (stage.people.some((one) => one.who === who) ? who : undefined);
  /** The player talks without being in the picture, and feels something all the same. */
  const player = line?.who && story.people[line.who]?.you && !onStage(line.who) ? line.who : undefined;
  const who = onStage(picked) ?? player ?? onStage(line?.who) ?? stage.people[0]?.who;

  /** The text gets the cursor when what changed came from here, and not from the panel on the right. */
  const [asked, setAsked] = useState(1);
  const writeHere = () => setAsked((times) => times + 1);
  const text = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const { current } = text;
    current?.focus({ preventScroll: true });
    // What a new story says is there to be written over.
    current?.setSelectionRange(current.value === FIRST_LINE ? 0 : current.value.length, current.value.length);
  }, [asked]);

  /** Changes the scene, and follows the moment to wherever it is now. */
  const direct: Direct = (change, key) => {
    let now = at;
    const done = edit((draft) => (now = change(draft.scenes[id], at) ?? at), key && `stage:${id}:${key}`);
    if (done && now !== step) select(id, now);
  };
  const go = (to: number) => {
    writeHere();
    setPicked(undefined);
    select(id, to);
  };
  const walk = (by: number) => {
    if (index + by >= 0 && index + by <= all.length) go(all[index + by]?.step ?? scene.steps.length);
  };
  /** The next line goes to whoever talked before this one, as conversations do. */
  const next = () => {
    const last = Math.min(at, scene.steps.length - 1);
    const speaker = nextSpeaker(scene, last, story.people);
    writeHere();
    setPicked(undefined);
    direct((draft) => addMoment(draft, last, { do: "say", ...(speaker && { who: speaker }), text: "" }));
  };
  const remove = () => {
    if (all.length < 2) return;
    writeHere();
    direct((draft) => {
      draft.steps.splice(at, 1);
      return all[index - 1]?.step ?? at;
    });
  };
  const add = (step: Step) => {
    const stops = step.do === "say" || step.do === "play" || step.do === "ask";
    if (stops) return direct((draft) => addMoment(draft, Math.min(at, scene.steps.length - 1), step));
    // It happens on the way to this moment. The panel on the right opens at it.
    if (edit((draft) => draft.scenes[id].steps.splice(at, 0, step))) select(id, at);
  };

  useArrows(walk);
  const picture = useRef<HTMLDivElement>(null);
  useMotion(picture, scene, from, at, stageAt(scene, from - 1, story.people));
  const [near, setNear] = useState<Spot | null>(null);

  /** People and the points of a map go where they are dragged. */
  const drag = (down: ReactPointerEvent<HTMLDivElement>) => {
    const target = down.target as HTMLElement;
    const actor = target.closest<HTMLElement>(".actor");
    const piece = actor ?? target.closest<HTMLElement>(".point");
    if (!piece || down.button) return;
    // The text keeps the cursor.
    down.preventDefault();
    const room = (actor ? piece.closest(".scenery") : down.currentTarget)!.getBoundingClientRect();
    const before = { left: piece.style.left, top: piece.style.top };
    const where = (event: PointerEvent) => [(event.clientX - room.left) / room.width, (event.clientY - room.top) / room.height].map((part) => Math.min(0.97, Math.max(0.03, part)));
    let moved = false;
    const onMove = (event: PointerEvent) => {
      moved ||= Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) > 5;
      if (!moved) return;
      const [x, y] = where(event);
      piece.style.left = `${x * 100}%`;
      if (actor) setNear(nearest(x));
      else piece.style.top = `${y * 100}%`;
    };
    const onUp = (event: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      Object.assign(piece.style, before);
      setNear(null);
      const [x, y] = where(event);
      const chosen = Number(piece.dataset.choice);
      if (actor) {
        setPicked(actor.dataset.who);
        if (moved) direct((draft, now) => bringIn(draft, now, actor.dataset.who!, story.people, nearest(x)));
      } else if (moved) direct((draft) => void (draft.choices![chosen].spot = { ...draft.choices![chosen].spot, x: Math.round(x * 100), y: Math.round(y * 100) }));
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const music = way.filter((step) => step.do === "music" && !step.if).at(-1) as { name: string } | undefined;
  const before = scene.steps.slice(0, from).filter((step) => step.do === "music").at(-1) as { name: string } | undefined;
  const effect = (kind: "shake" | "flash") => way.some((step) => step.do === kind && !step.if);

  return (
    <main className="directing">
      <div className="stage-bar">
        <PlacePick value={stage.place ?? undefined} onChange={(place) => direct((draft, now) => setScenery(draft, now, { place }))} />
        <Pick label="Light" value={stage.light} none="☀️ Day" options={LIGHT} onChange={(light) => direct((draft, now) => setScenery(draft, now, { light: light as Light | undefined }))} />
        <Pick label="Weather" value={stage.weather} none="Clear sky" options={WEATHER} onChange={(weather) => direct((draft, now) => setScenery(draft, now, { weather: weather as Weather | undefined }))} />
        <SoundPick
          kind="music"
          label="Music"
          value={music && (music.name || SILENCE)}
          none={before ? `♫ ${before.name ? humanize(before.name) : "Silence"} goes on` : "♫ Same music"}
          others={[[SILENCE, "Silence"]]}
          onChange={(name) => direct((draft, now) => setMusic(draft, now, name === SILENCE ? "" : name))}
        />
        {(
          [
            ["shake", "Shake the screen here", Vibrate],
            ["flash", "Flash the screen here", Zap],
          ] as const
        ).map(([kind, label, Icon]) => (
          <button key={kind} className={effect(kind) ? "icon-button on" : "icon-button"} aria-pressed={effect(kind)} aria-label={label} title={label} onClick={() => direct((draft, now) => toggleEffect(draft, now, kind))}>
            <Icon size={16} />
          </button>
        ))}
        <AddStep label="Add" kinds={["play", "ask", "chat", "sound", "set", "notice", "later", "note"]} onAdd={add} />
        <div className="spacer" />
        <button className="link" onClick={() => void play({ scene: id, step: at })}>
          <Play size={13} fill="currentColor" /> Play from here
        </button>
      </div>

      <div className="stage-room">
        <div className="stage-picture" ref={picture} onPointerDown={drag}>
          <Moment stage={stage} on={frame?.on} choices={frame ? undefined : scene.choices} />
          {near && SPOTS.map((spot) => <i key={spot} className={spot === near ? "spot-line near" : "spot-line"} style={{ left: `${SPOT[spot] * 100}%` }} />)}
          <ul className="on-the-way">
            {line?.if && <li className="only">Only if {humanize(writeCondition(line.if)).toLowerCase()}</li>}
            {way.map((step, offset) => {
              const words = IN_THE_BAR.includes(step.do) && !step.if ? null : describeStep(step);
              return (
                words && (
                  <li key={offset}>
                    <button title="Show it on the right" onClick={() => select(id, from + offset)}>
                      {words}
                    </button>
                    <button
                      aria-label={`Remove ${words}`}
                      onClick={() =>
                        direct((draft, now) => {
                          draft.steps.splice(from + offset, 1);
                          return now - 1;
                        })
                      }
                    >
                      <X size={12} />
                    </button>
                  </li>
                )
              );
            })}
          </ul>
          {!frame && <End id={id} scene={scene} />}
          {frame && (
            <div className="stage-box" key={keys[at]}>
              {line ? (
                <>
                  <div className={line.who ? "name-tag" : "name-tag nobody"} style={{ background: line.who && story.people[line.who]?.color }}>
                    <PersonPick label="Who says it" none="Narrator" value={line.who} onChange={(speaker) => (setPicked(undefined), writeHere(), direct((draft, now) => setSpeaker(draft, now, speaker, useStudio.getState().project.story.people)))} />
                    {player && signOf(line.face) && <span>{signOf(line.face)}</span>}
                  </div>
                  <div className="grow" data-text={`${line.text} `}>
                    <TextArea
                      ref={text}
                      rows={1}
                      aria-label="The line"
                      value={line.text}
                      placeholder={`${line.who ? `What ${nameOf(line.who)} says` : "What the narrator tells"}. Enter goes to the next line.`}
                      onChange={(event) => direct((draft, now) => void ((draft.steps[now] as { text: string }).text = event.target.value.replace(/\n/g, " ")), `text-${index}`)}
                      onPaste={(event) => {
                        const pasted = event.clipboardData.getData("text/plain");
                        if (!/\S\s*\n\s*\S/.test(pasted)) return;
                        event.preventDefault();
                        writeHere();
                        direct((draft, now) => addLines(draft, now, readLines(pasted, story.people), story.people));
                      }}
                      onKeyDown={(event) => {
                        if (event.nativeEvent.isComposing) return;
                        if (event.key === "Enter") next();
                        else if (event.key === "Backspace" && !event.currentTarget.value) remove();
                        else if (event.key === "PageDown") walk(1);
                        else if (event.key === "PageUp") walk(-1);
                        else return;
                        event.preventDefault();
                      }}
                    />
                  </div>
                </>
              ) : (
                <div className="row stop-fields">
                  <StepFields step={frame.on} set={(part, key) => direct((draft, now) => void (draft.steps[now] = { ...draft.steps[now], ...part } as Step), key && `stop-${index}-${key}`)} />
                  <button className="icon-button" aria-label="Remove" onClick={remove}>
                    <X size={15} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <Cast who={who} player={player} stage={stage} direct={direct} onPick={setPicked} />
      <Strip id={id} scene={scene} at={at} onGo={go} onLine={next} />
    </main>
  );
}

const SILENCE = "-";
const nearest = (x: number): Spot => SPOTS.reduce((best, spot) => (Math.abs(SPOT[spot] - x) < Math.abs(SPOT[best] - x) ? spot : best));
/** Pressing a button does not take the cursor out of the text. */
const keepCursor = (event: React.MouseEvent) => (event.target as HTMLElement).closest("button") && event.preventDefault();

/** Who is on stage, and what whoever is picked feels. */
function Cast({ who, player, stage, direct, onPick }: { who?: string; player?: string; stage: ReturnType<typeof momentAt>["stage"]; direct: Direct; onPick: (who: string | undefined) => void }) {
  const { people } = useStudio((state) => state.project.story);
  const actor = stage.people.find((one) => one.who === who);
  const face = actor ? actor.face : stage.player?.who === who ? stage.player?.face : undefined;
  const absent = Object.keys(people).filter((one) => !stage.people.some((actor) => actor.who === one));
  return (
    <div className="cast" onMouseDown={keepCursor}>
      <div className="row">
        {stage.people.map((one) => (
          <button key={one.who} className="chip" aria-pressed={one.who === who} onClick={() => onPick(one.who)}>
            <i style={{ background: people[one.who]?.color ?? "#ff9b73" }} />
            {nameOf(one.who)}
          </button>
        ))}
        {player && (
          <button className="chip" aria-pressed={player === who} title="The player is not in the picture" onClick={() => onPick(undefined)}>
            <i style={{ background: people[player]?.color ?? "#ff9b73" }} />
            {nameOf(player)}
          </button>
        )}
        <PersonPick label="Bring someone in" value={undefined} none="+ Bring someone in" only={absent} onChange={(one) => one && (onPick(one), direct((draft, at) => bringIn(draft, at, one, people)))} />
        <div className="spacer" />
        {actor && who && (
          <>
            <div className="spots" role="radiogroup" aria-label={`Where ${nameOf(who)} stands`}>
              {SPOTS.map((spot) => (
                <button key={spot} role="radio" aria-checked={actor.at === spot} aria-label={humanize(spot)} title={humanize(spot)} onClick={() => direct((draft, at) => bringIn(draft, at, who, people, actor.at === spot ? undefined : spot))} />
              ))}
            </div>
            <button className={stage.zoom === who ? "icon-button on" : "icon-button"} aria-pressed={stage.zoom === who} aria-label={`Get close to ${nameOf(who)}`} title={`Get close to ${nameOf(who)}`} onClick={() => direct((draft, at) => zoomOn(draft, at, stage.zoom === who ? "" : who))}>
              <ZoomIn size={16} />
            </button>
            <button className="icon-button" aria-label={`${nameOf(who)} leaves`} title={`${nameOf(who)} leaves`} onClick={() => direct((draft, at) => sendAway(draft, at, who, people))}>
              <UserMinus size={16} />
            </button>
          </>
        )}
      </div>
      {who ? (
        <div className="feelings" role="radiogroup" aria-label={`What ${nameOf(who)} feels`}>
          {feelingsOf(who).map((one) => (
            <button key={one.face} role="radio" aria-checked={sameFeeling(one.face, face)} aria-label={one.label} title={one.label} onClick={() => direct((draft, at) => setFeeling(draft, at, who, one.face))}>
              {one.icon ?? <img src={one.url} alt="" />}
            </button>
          ))}
          <span>
            {nameOf(who)} feels <b>{humanize(face ?? "neutral").toLowerCase()}</b>
          </span>
        </div>
      ) : (
        <p className="hint">Nobody is here. Bring someone in, or pick a name on the line and they come in by themselves.</p>
      )}
    </div>
  );
}

/** Every picture of the scene in order, with one tick for each line that happens in it. */
function Strip({ id, scene, at, onGo, onLine }: { id: string; scene: Scene; at: number; onGo: (step: number) => void; onLine: () => void }) {
  const { project, select } = useStudio();
  const { scenes, start, people } = project.story;
  const before = Object.entries(scenes).filter(([one, other]) => one !== id && exits(other).includes(id));
  const all = shots(scene, people);
  const here = all.findIndex((shot) => shot.frames.some((frame) => frame.step === at));
  const room = useRef<HTMLDivElement>(null);
  useEffect(() => {
    room.current?.querySelector("[data-here]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [here, all.length]);
  const after = modeOf(scene) === "asks" ? `${scene.choices!.length} choices` : scene.ending ? scene.ending.title : scene.go?.length ? scene.go.map((go) => scenes[go.to]?.name ?? go.to).join(", ") : "Nothing yet";
  return (
    <div className="strip-room" ref={room} onMouseDown={keepCursor}>
      <div className="strip-from">
        {before.slice(0, 3).map(([one, other]) => (
          <button key={one} className="link quiet" title={`Go back to ${other.name}`} onClick={() => select(one, other.steps.length)}>
            ← <span>{other.name}</span>
          </button>
        ))}
        {!before.length && <small>{id === start ? "The story starts here" : "Nothing leads here yet"}</small>}
        {before.length > 3 && <small>and {before.length - 3} more</small>}
      </div>
      {all.map((shot, index) => (
        <div key={index} className="shot-cell" data-here={index === here ? "" : undefined} style={{ width: Math.max(116, shot.frames.length * 13) }}>
          <button aria-label={`Picture ${index + 1}`} onClick={() => onGo(shot.frames[0].step)}>
            <Moment near stage={shot.stage} on={shot.frames.at(-1)!.on} choices={index === all.length - 1 ? scene.choices : undefined} />
          </button>
          <div className="ticks">
            {shot.frames.map(({ step, on }) => {
              const words = on.do === "play" ? `▶ ${humanize(on.game)}` : `${on.do === "say" && on.who ? `${nameOf(on.who)}: ` : ""}${on.text || "..."}`;
              return <button key={step} aria-current={step === at} aria-label={words} title={words} onClick={() => onGo(step)} />;
            })}
          </div>
        </div>
      ))}
      <button className="button add" onClick={onLine}>
        <Plus size={16} /> Line
      </button>
      <button className="strip-end" aria-current={at >= scene.steps.length} data-here={at >= scene.steps.length ? "" : undefined} onClick={() => onGo(scene.steps.length)}>
        And then <ArrowRight size={14} />
        <small>{after}</small>
      </button>
    </div>
  );
}

/** The end of a scene as the player meets it: what they can pick, or where it goes. */
function End({ id, scene }: { id: string; scene: Scene }) {
  const { project, edit, addScene, select } = useStudio();
  const { scenes } = project.story;
  const keys = useKeys(scene.choices ?? []);
  const change = (apply: (draft: Scene) => void, key?: string) => void edit((draft) => apply(draft.scenes[id]), key && `end:${id}:${key}`);
  const way = (to: string, exit: string) => (
    <button className="link" title={scenes[to] ? "Go there" : "Make this scene"} onClick={() => (scenes[to] ? select(to) : addScene({ scene: id, exit, ...(to && { called: to }) }))}>
      {scenes[to] ? scenes[to].name : to ? `New scene: ${humanize(to)}` : "New scene"} <ArrowRight size={14} />
    </button>
  );

  if (scene.choices?.length) {
    const map = scene.choices.some((choice) => choice.spot);
    return (
      <div className={map ? "stage-end map" : "stage-end"}>
        {scene.choices.map((choice, index) => (
          <div className="stage-choice" key={keys[index]}>
            <TextInput aria-label={`Choice ${index + 1}`} value={choice.text} placeholder={choice.spot ? "Name of the point" : "What the player can pick"} onChange={(event) => change((draft) => (draft.choices![index].text = event.target.value), `choice-${index}`)} />
            {way(choice.to, `choice-${index}`)}
          </div>
        ))}
        {scene.late && (
          <div className="stage-choice">
            <span>Nobody picks in {scene.late.seconds} s</span>
            {way(scene.late.to, "late")}
          </div>
        )}
        <button className="button" onClick={() => change((draft) => draft.choices!.push({ text: "", to: "", steps: [], ...(map && { spot: { x: 50, y: 40 } }) }))}>
          <Plus size={16} /> {map ? "Another point" : "Another choice"}
        </button>
      </div>
    );
  }
  if (scene.ending) {
    return (
      <div className="stage-end">
        <small>Ending</small>
        <TextInput className="ending-title" aria-label="Title of the ending" value={scene.ending.title} onChange={(event) => change((draft) => (draft.ending!.title = event.target.value.replaceAll('"', "'")), "ending")} />
        {scene.ending.text && <p>{scene.ending.text}</p>}
        <div className="row">
          <button className="button" onClick={() => addScene({ scene: id })}>
            <ArrowRight size={16} /> It goes on instead
          </button>
          <button className="button" onClick={() => change((draft) => setMode(draft, "asks"))}>
            <MessageCircleQuestion size={16} /> Ask the player instead
          </button>
        </div>
      </div>
    );
  }
  if (scene.go?.length) {
    return (
      <div className="stage-end">
        {scene.go.map((go, index) => (
          <div className="stage-choice" key={index}>
            <span>{go.if ? `If ${humanize(writeCondition(go.if)).toLowerCase()}` : scene.go!.length > 1 ? "If not" : "Goes on"}</span>
            {way(go.to, `go-${index}`)}
          </div>
        ))}
      </div>
    );
  }
  const others = sceneOptions(id);
  return (
    <div className="stage-end">
      <p>And then?</p>
      <button className="button main big" onClick={() => addScene({ scene: id })}>
        <ArrowRight size={18} /> Go on to a new scene
      </button>
      <button className="button big" onClick={() => change((draft) => setMode(draft, "asks"))}>
        <MessageCircleQuestion size={18} /> Ask the player
      </button>
      <button className="button big" onClick={() => change((draft) => setMode(draft, "ends"))}>
        <Flag size={18} /> End the story here
      </button>
      {others.length > 0 && <Pick label="Go on to a scene that is there" value={undefined} none="Or go on to..." options={others} onChange={(to) => to && change((draft) => (draft.go = [{ to }]))} />}
    </div>
  );
}

/** With the cursor out of a field, the arrows go from moment to moment. */
function useArrows(walk: (by: number) => void) {
  const latest = useRef(walk);
  latest.current = walk;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest("input, textarea, select, .dialog") || event.ctrlKey || event.altKey || event.metaKey || useStudio.getState().playing) return;
      const by = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[event.key];
      if (!by) return;
      event.preventDefault();
      latest.current(by);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** The moves of the game, in small. */
const MOTION: Record<Move, Keyframe[]> = {
  cut: [],
  fade: [{ opacity: 0 }, { opacity: 1 }],
  slide: [{ opacity: 0, translate: "-60% 0" }, { opacity: 1, translate: "0 0" }],
  bounce: [{ translate: "0 0" }, { translate: "0 -4%" }, { translate: "0 0" }, { translate: "0 -2%" }, { translate: "0 0" }],
  jump: [{ translate: "0 0" }, { translate: "0 -9%" }, { translate: "0 0" }],
  nod: [{ translate: "0 0" }, { translate: "0 2.5%" }, { translate: "0 0" }, { translate: "0 2.5%" }, { translate: "0 0" }],
  shake: [{ translate: "0 0" }, { translate: "-5% 0" }, { translate: "5% 0" }, { translate: "-4% 0" }, { translate: "4% 0" }, { translate: "0 0" }],
  tremble: Array.from({ length: 13 }, (_, index) => ({ translate: index === 12 ? "0 0" : `${index % 2 ? 1.6 : -1.6}% 0` })),
  sink: [{ translate: "0 0" }, { translate: "0 3.5%" }, { translate: "0 0" }],
};

/** Shows what moves on the way to a moment, each time it is reached or changed. Whoever was not there `before` fades in. */
function useMotion(picture: React.RefObject<HTMLElement>, scene: Scene, from: number, at: number, before: Stage) {
  const { library } = useStudio((state) => state.project);
  const steps = scene.steps.slice(from, at + 1);
  const key = `${from}:${JSON.stringify(steps.map((step) => ("text" in step ? { ...step, text: "" } : step)))}`;
  useEffect(() => {
    const room = picture.current;
    if (!room || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const here = new Set(before.people.map((one) => one.who));
    for (const step of steps) {
      const who = step.do === "show" || step.do === "say" ? step.who : undefined;
      const move = (step.do === "show" && step.move) || (who && !here.has(who) ? "fade" : who && moveOf(library, who, "face" in step ? step.face : undefined));
      if (who) here.add(who);
      if (move && "who" in step) room.querySelector(`.actor[data-who="${CSS.escape(step.who!)}"]`)?.animate(MOTION[move], { duration: move === "tremble" ? 700 : 420, easing: "ease-out" });
      if (step.do === "shake") room.querySelector(".moment")?.animate(MOTION.shake.map(({ translate }) => ({ translate: String(translate).replace(/%/g, "px") })), 420);
      if (step.do === "flash") room.querySelector(".moment")?.animate([{ filter: "brightness(6)" }, { filter: "brightness(1)" }], 380);
    }
    // The steps are in the key already.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, picture]);
}
