import { moodOf } from "./moods.ts";
import { isStop, pose } from "./run.ts";
import { slug } from "./script.ts";
import type { Light, Person, Say, Scene, Spot, Stage, Step, Transition, Weather } from "./types.ts";

/**
 * Directing a scene by pointing at it. Each function changes what is on stage at one
 * moment, the line, game or question at `at`, and writes it as whoever types the script
 * would: the step that already says it changes, one that says nothing goes away, and only
 * then a new one comes in. All of them give back where the moment is now.
 */

/** What is on the way to a moment starts right after the moment before it. The end of the scene, one past its last step, is a moment too. */
export function wayTo(scene: Scene, at: number): number {
  let from = at;
  while (from > 0 && !isStop(scene.steps[from - 1])) from--;
  return from;
}

type People = Record<string, Person>;
const stageUntil = (scene: Scene, end: number, people: People = {}): Stage => scene.steps.slice(0, end).reduce((stage, step) => pose(stage, step, people), { place: null, people: [] } as Stage);
/** What is on stage at a moment. */
export const stageAt = (scene: Scene, at: number, people: People): Stage => stageUntil(scene, at + 1, people);
const isOn = (stage: Stage, who: string | undefined) => stage.people.some((actor) => actor.who === who);

/** The last step on the way that does something without conditions, and where it is. */
function onTheWay<Kind extends Step["do"]>(scene: Scene, at: number, kind: Kind, fits: (step: Extract<Step, { do: Kind }>) => boolean = () => true) {
  for (let index = at - 1; index >= wayTo(scene, at); index--) {
    const step = scene.steps[index];
    if (step.do === kind && !step.if && fits(step as Extract<Step, { do: Kind }>)) return { index, step: step as Extract<Step, { do: Kind }> };
  }
  return null;
}

function put(scene: Scene, index: number, step: Step, at: number): number {
  scene.steps.splice(index, 0, clean(step));
  return at + 1;
}
function drop(scene: Scene, index: number, at: number): number {
  scene.steps.splice(index, 1);
  return at - 1;
}
const clean = <T extends object>(step: T): T => Object.fromEntries(Object.entries(step).filter(([, value]) => value !== undefined)) as T;

interface Scenery {
  place?: string;
  light?: Light;
  weather?: Weather;
  how?: Transition;
}

/** Goes somewhere else, or changes the light or the weather there. A part that is not given stays, and `undefined` takes it away. */
export function setScenery(scene: Scene, at: number, change: Scenery): number {
  const before = stageUntil(scene, wayTo(scene, at));
  const there = onTheWay(scene, at, "place");
  const now = there?.step ?? (before.place ? { place: before.place, light: before.light, weather: before.weather } : null);
  const place = change.place ?? now?.place;
  if (!place) return at;
  // Another place has its own light. Nobody wants the rain to follow them inside.
  const step = clean({ do: "place" as const, ...(change.place && change.place !== now?.place ? { how: now && "how" in now ? now.how : undefined } : now), ...change, place });
  const same = step.place === before.place && step.light === before.light && step.weather === before.weather;
  if (there) {
    if (same) return drop(scene, there.index, at);
    scene.steps[there.index] = step;
    return at;
  }
  return same ? at : put(scene, wayTo(scene, at), step, at);
}

/** Makes someone feel something. Whoever is talking feels it in the line itself. */
export function setFeeling(scene: Scene, at: number, who: string, face: string): number {
  const moment = scene.steps[at] as Step | undefined;
  if (moment?.do === "say" && moment.who === who) {
    scene.steps[at] = { ...moment, face };
    return at;
  }
  const there = onTheWay(scene, at, "show", (step) => step.who === who);
  if (!there) return put(scene, at, { do: "show", who, face }, at);
  scene.steps[there.index] = { ...there.step, face };
  return at;
}

/** Brings someone in, or moves whoever is already there. */
export function bringIn(scene: Scene, at: number, who: string, people: People, spot?: Spot): number {
  const there = onTheWay(scene, at, "show", (step) => step.who === who);
  if (there) {
    scene.steps[there.index] = clean({ ...there.step, at: spot });
    return at;
  }
  const gone = onTheWay(scene, at, "hide", (step) => step.who === who);
  if (gone) return bringIn(scene, drop(scene, gone.index, at), who, people, spot);
  const already = stageAt(scene, at, people).people.find((actor) => actor.who === who);
  return already && already.at === spot ? at : put(scene, at, { do: "show", who, at: spot }, at);
}

/** Takes someone off the stage. If they came in for this very moment, they never came. */
export function sendAway(scene: Scene, at: number, who: string, people: People): number {
  const moment = scene.steps[at] as Step | undefined;
  // Their words stay, as a voice from somewhere else. What they feel would bring them back.
  if (moment?.do === "say" && moment.who === who) scene.steps[at] = clean({ ...moment, face: undefined });
  const wasThere = isOn(stageUntil(scene, wayTo(scene, at), people), who);
  const there = onTheWay(scene, at, "show", (step) => step.who === who);
  const now = there ? drop(scene, there.index, at) : at;
  return wasThere ? put(scene, now, { do: "hide", who }, now) : now;
}

/** Gets close to someone, or back from them with no name. */
export function zoomOn(scene: Scene, at: number, who = ""): number {
  const before = stageUntil(scene, wayTo(scene, at)).zoom ?? "";
  const there = onTheWay(scene, at, "zoom");
  if (there && before === who) return drop(scene, there.index, at);
  if (there) {
    scene.steps[there.index] = { do: "zoom", who };
    return at;
  }
  return before === who ? at : put(scene, at, { do: "zoom", who }, at);
}

/** Shakes the screen or flashes it on the way here, or does not any more. */
export function toggleEffect(scene: Scene, at: number, effect: "shake" | "flash"): number {
  const there = onTheWay(scene, at, effect);
  return there ? drop(scene, there.index, at) : put(scene, at, { do: effect }, at);
}

/** What the player hears from here on. An empty name is silence, and none lets the music from before go on. */
export function setMusic(scene: Scene, at: number, name: string | undefined): number {
  const there = onTheWay(scene, at, "music");
  if (name === undefined) return there ? drop(scene, there.index, at) : at;
  if (!there) return put(scene, at, { do: "music", name }, at);
  scene.steps[there.index] = clean({ ...there.step, name, loop: name ? there.step.loop : undefined });
  return at;
}

/**
 * Makes a way out of the scene lead somewhere. `key` is the one from `exitsOf`, and without it
 * the scene just goes on. With nowhere to go, the way closes, and only a choice stays to be told.
 */
export function setExit(scene: Scene, to: string, key = "") {
  const [kind, ...at] = key.split("-");
  const index = Number(at[0]);
  if (kind === "choice") {
    const choice = scene.choices?.[index];
    if (choice) choice.to = to;
  } else if (kind === "late") {
    if (to && scene.late) scene.late.to = to;
    else delete scene.late;
  } else if (kind === "later") {
    const steps = at.length > 1 ? scene.choices?.[index]?.steps : scene.steps;
    const step = steps?.[Number(at[at.length - 1])];
    if (step?.do !== "later") return;
    if (to) step.scene = to;
    else steps!.splice(steps!.indexOf(step), 1);
  } else {
    if (scene.choices?.length) return;
    const go = kind === "go" ? scene.go?.[index] : scene.go?.find((one) => !one.if);
    if (go && to) go.to = to;
    else if (go) scene.go = scene.go!.filter((one) => one !== go);
    else if (to) scene.go = [...(scene.go ?? []), { to }];
    if (to) delete scene.ending;
    if (!scene.go?.length) delete scene.go;
  }
}

/** One more moment right after this one. */
export function addMoment(scene: Scene, at: number, step: Step): number {
  scene.steps.splice(at + 1, 0, step);
  return at + 1;
}

/** Someone else says the line. */
export function setSpeaker(scene: Scene, at: number, who: string | undefined, people: People): number {
  const line = scene.steps[at] as Step | undefined;
  if (line?.do !== "say") return at;
  scene.steps[at] = clean({ ...line, who, face: undefined });
  return meet(scene, at, people);
}

/** Puts lines after a moment, or in the place of one still to be written. Gives back where the last one is. */
export function addLines(scene: Scene, at: number, lines: Say[], people: People): number {
  const here = scene.steps[at] as Step | undefined;
  let last = here?.do === "say" && !here.text ? drop(scene, at, at) : at;
  for (const line of lines) last = meet(scene, addMoment(scene, last, line), people);
  return last;
}

/** Whoever talks for the first time comes in. Not the player, nor someone at the other end of a phone. */
function meet(scene: Scene, at: number, people: People): number {
  const { who } = scene.steps[at] as Say;
  const known = scene.steps.slice(0, at).some((step) => (step.do === "show" || step.do === "hide") && step.who === who);
  return !who || known || people[who]?.you || stageAt(scene, at, people).chat ? at : bringIn(scene, at, who, people);
}

/**
 * Lines written somewhere else, one in each row: `Rin: Hi!`, `Rin (happy): Hi!`, `rin happy: Hi!`.
 * What nobody in the story says is told by the narrator.
 */
export function readLines(text: string, people: People): Say[] {
  const known = new Map(Object.entries(people).flatMap(([id, { name }]) => [id, name].map((word) => [slug(word), id])));
  return text
    .split(/\r?\n/)
    .map((row) => row.trim())
    .filter(Boolean)
    .map((row): Say => {
      const [, name, inside, said] = /^([^:()[\]]{1,40}?)\s*(?:[([]([^)\]]+)[)\]])?\s*:\s+(.+)$/.exec(row) ?? [];
      if (!name) return { do: "say", text: row };
      const [, before, last] = /^(.+?)\s+(\S+)$/.exec(name) ?? [];
      const who = known.get(slug(name)) ?? (moodOf(last) ? known.get(slug(before)) : undefined);
      if (!who) return { do: "say", text: row };
      const face = inside ? slug(inside, "-") : known.has(slug(name)) ? undefined : last.toLowerCase();
      return { do: "say", who, ...(face && { face }), text: said };
    });
}

/** The next to talk is whoever was talking with this one. Alone, they go on, and so does the narrator. */
export function nextSpeaker(scene: Scene, at: number, people: People): string | undefined {
  const until = scene.steps.slice(0, at + 1);
  const [now, before, ...rest] = until.filter((step) => step.do === "say").reverse();
  if (!now?.who) return before?.who;
  const other = [before, ...rest].find((line) => line?.who)?.who;
  const left = until.some((_, index) => isOn(stageUntil(scene, index, people), other)) && !isOn(stageAt(scene, at, people), other);
  return left ? now.who : other ?? now.who;
}
