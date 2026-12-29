import type { Actor, Ask, Choice, Condition, Cue, Ending, Late, Message, Person, Play, Progress, Say, Scene, Spot, Stage, Step, Stop, Story, Test, Turn, Value, ValueInfo } from "./types.ts";

/**
 * The rules of a playthrough, as pure functions: progress in, progress out. The engine,
 * the editor, the command line and the tests all run on this, with no screen involved.
 */

const THE_END = { title: "The End" };
const EMPTY: Stage = { place: null, people: [] };

export function holds(condition: Condition | undefined, values: Record<string, Value>): boolean {
  return (condition ?? []).every(({ name, is, value }) => {
    const now = values[name] ?? (typeof value === "number" ? 0 : typeof value === "string" ? "" : false);
    switch (is) {
      case "==":
        return now === value;
      case "!=":
        return now !== value;
      case ">":
        return now > value;
      case ">=":
        return now >= value;
      case "<":
        return now < value;
      case "<=":
        return now <= value;
    }
  });
}

/** Every step of a story, the ones inside its choices too. */
export const everyStep = (story: Story): Step[] => Object.values(story.scenes).flatMap((scene) => [...scene.steps, ...(scene.choices ?? []).flatMap((choice) => choice.steps)]);

/** Everything a story ever asks about its values. */
export const everyTest = (story: Story): Test[] =>
  [...everyStep(story), ...Object.values(story.scenes).flatMap((scene) => [...(scene.choices ?? []), ...(scene.late ? [scene.late] : []), ...(scene.go ?? [])])].flatMap((one) => one.if ?? []);

type People = Record<string, Person>;

/** What the picture looks like after a step. Whoever says what they feel has to be there to show it, so they come in. */
export function pose(stage: Stage, step: Step, people: People): Stage {
  switch (step.do) {
    case "place":
      return { ...stage, place: step.place, light: step.light, weather: step.weather, how: step.how };
    case "show":
      return { ...stage, people: withActor(stage.people, step) };
    case "hide":
      return { ...stage, people: step.who === "all" ? [] : stage.people.filter((actor) => actor.who !== step.who) };
    case "zoom":
      return { ...stage, zoom: step.who || undefined };
    case "chat":
      return { ...stage, chat: step.name ? { name: step.name, on: step.on, lines: [] } : undefined };
    case "say": {
      const { who, face, text } = step;
      const chat = stage.chat && { ...stage.chat, lines: [...stage.chat.lines, { ...(who && { who }), text }] };
      const said = { ...stage, ...(chat && { chat }) };
      if (!who || !face) return said;
      if (stage.people.some((actor) => actor.who === who)) return { ...said, people: withActor(stage.people, { who, face }) };
      // The player looks through their own eyes, and a message comes from somewhere else.
      if (people[who]?.you) return { ...said, player: { who, face } };
      return chat ? said : { ...said, people: withActor(stage.people, { who, face }) };
    }
    default:
      return stage;
  }
}

/** Someone comes in, or changes in the place they have. */
function withActor(people: Actor[], { who, face, at }: Actor): Actor[] {
  const there = people.find((actor) => actor.who === who);
  const actor: Actor = { who, face: face ?? there?.face, at: at ?? there?.at };
  return there ? people.map((one) => (one === there ? actor : one)) : [...people, actor];
}

export const SPOT: Record<Spot, number> = { "far-left": 0.1, left: 0.27, center: 0.5, right: 0.73, "far-right": 0.9 };

/** Where each person stands, from 0 to 1. Whoever has no place of their own shares the widest room the others leave. */
export function placeActors(people: Actor[], spread = 0.2): { actor: Actor; x: number }[] {
  const free = people.filter((actor) => !actor.at);
  const walls = [0, ...people.flatMap((actor) => (actor.at ? SPOT[actor.at] : [])).sort(), 1];
  const [from, to] = walls.slice(1).reduce(([left, right], wall, index) => (wall - walls[index] > right - left + 0.01 ? [walls[index], wall] : [left, right]), [0, 0]);
  const step = Math.min(spread, (to - from) / free.length);
  return people.map((actor) => ({ actor, x: actor.at ? SPOT[actor.at] : (from + to) / 2 + step * (free.indexOf(actor) - (free.length - 1) / 2) }));
}

/** The story waits for the player here. */
export const isStop = (step: Step | undefined): step is Stop => step?.do === "say" || step?.do === "play" || step?.do === "ask";

export interface Frame {
  /** Its place in `scene.steps`. */
  step: number;
  on: Stop;
  stage: Stage;
}

/** Every moment of a scene, in order, as if every condition held. */
export function frames(scene: Scene, people: People): Frame[] {
  let stage = EMPTY;
  return scene.steps.flatMap((step, index) => {
    stage = pose(stage, step, people);
    return isStop(step) ? [{ step: index, on: step, stage }] : [];
  });
}

/** The moments of a scene, with the ones that share a picture together. */
export function shots(scene: Scene, people: People): { stage: Stage; frames: Frame[] }[] {
  const found: { stage: Stage; frames: Frame[] }[] = [];
  const look = ({ chat, player, ...stage }: Stage) => JSON.stringify([stage, chat?.name]);
  for (const frame of frames(scene, people)) {
    const last = found[found.length - 1];
    if (last && look(last.stage) === look(frame.stage)) {
      last.frames.push(frame);
      last.stage = frame.stage;
    } else found.push({ stage: frame.stage, frames: [frame] });
  }
  return found;
}

export function startingValues(story: Story): Record<string, Value> {
  return Object.fromEntries(Object.entries(story.values).map(([name, info]) => [name, info.start]));
}

/** Starts at a scene, or at one of its steps: the ones before it happen without stopping. */
export function start(story: Story, scene: string = story.start, step = 0, values: Record<string, Value> = {}): Turn {
  const blank: Progress = {
    scene,
    step: -1,
    chapter: null,
    music: null,
    stage: EMPTY,
    values: { ...startingValues(story), ...values },
    later: [],
    returnTo: null,
    ended: null,
  };
  const turn = go(story, { progress: blank, cues: [] }, scene);
  let { progress } = turn;
  while (progress.scene === scene && progress.step < step && !progress.ended) {
    const next = walk(story, story.scenes[scene], progress, []);
    if (!next.stopped) break;
    progress = next.progress;
  }
  return progress === turn.progress ? turn : { progress, cues: [] };
}

/** The next line, the next scene or the ending. Does nothing while the story waits for an answer. */
export function advance(story: Story, progress: Progress): Turn {
  if (progress.ended || waitingFor(story, progress) || openChoices(story, progress).length) return { progress, cues: [] };
  return onward(story, read(progress));
}

/** The game or the question that is up. */
export function waitingFor(story: Story, progress: Progress): Play | Ask | null {
  const step = story.scenes[progress.scene]?.steps[progress.step];
  return !progress.ended && (step?.do === "play" || step?.do === "ask") ? step : null;
}

/** Goes on with what a game or the player gave back. */
export function answer(story: Story, progress: Progress, given?: Value): Turn {
  const step = waitingFor(story, progress);
  if (!step) return { progress, cues: [] };
  const name = step.do === "play" ? step.value : step.name;
  return onward(story, name === undefined || given === undefined ? progress : keep(story, progress, name, given));
}

/** Goes from the step on screen to the next one that stops, in this scene or in another. */
function onward(story: Story, progress: Progress): Turn {
  const scene = story.scenes[progress.scene];
  const { stopped, ...turn } = walk(story, scene, progress, []);
  return stopped || openChoices(story, turn.progress).length ? turn : leave(story, turn, scene);
}

/** One more line went by, for the scenes that wait to cut in. */
const read = (progress: Progress): Progress => ({ ...progress, later: progress.later.map((event) => ({ ...event, lines: event.lines - 1 })) });

export function choose(story: Story, progress: Progress, choice: Choice): Turn {
  // In a conversation, what the player picks is what they send.
  const talk = progress.stage.chat?.name;
  const sent = talk ? tell(progress, talk, { text: fill(choice.text, progress.values), you: true }) : progress;
  return leaveBy(story, sent, choice.to, choice.steps);
}

/** What happens to whoever takes too long, while the choices are up. */
export function deadline(story: Story, progress: Progress): Late | null {
  const late = story.scenes[progress.scene]?.late;
  if (!late || !openChoices(story, progress).length) return null;
  return holds(late.if, walk(story, story.scenes[progress.scene], progress, []).progress.values) ? late : null;
}

/** Nobody picked in time. */
export function runOut(story: Story, progress: Progress): Turn {
  const late = deadline(story, progress);
  return late ? leaveBy(story, progress, late.to) : { progress, cues: [] };
}

/** Whatever is left of the scene still happens on the way out. There may be no line here, and then none went by. */
function leaveBy(story: Story, progress: Progress, to: string, steps: Step[] = []): Turn {
  const { stopped, ...rest } = walk(story, story.scenes[progress.scene], currentLine(story, progress) ? read(progress) : progress, []);
  return go(story, steps.reduce((turn, step) => act(story, turn, step), rest), to);
}

export function currentLine(story: Story, progress: Progress): Say | null {
  const step = story.scenes[progress.scene]?.steps[progress.step];
  return step?.do === "say" ? step : null;
}

/** The choices on screen: once the last line of the scene is up. What still changes after that line already counts. */
export function openChoices(story: Story, progress: Progress): Choice[] {
  const scene = story.scenes[progress.scene];
  if (!scene?.choices?.length || progress.ended || waitingFor(story, progress)) return [];
  const { stopped, progress: end } = walk(story, scene, progress, []);
  return stopped ? [] : scene.choices.filter((choice) => holds(choice.if, end.values));
}

/** Puts the values into a text: "You have {money} left". */
export const fill = (text: string, values: Record<string, Value>) =>
  text.replace(/\{([A-Za-z][\w-]*)\}/g, (whole, name) => (name in values ? String(values[name]) : whole));

/** The text without the marks of `*italics*` and `**bold**`. */
export const plain = (text: string) => styled(text).map((part) => part.text).join("");

export interface Part {
  text: string;
  style?: "italic" | "bold";
  /** The one of the `words` that this is. */
  word?: string;
}

/** A text in parts, by how each one is written. The `words` that the story explains are parts of their own. */
export function styled(text: string, words: string[] = []): Part[] {
  return text
    .split(/(\*\*[^\s*](?:[^*]*[^\s*])?\*\*|\*[^\s*](?:[^*]*[^\s*])?\*)/)
    .filter(Boolean)
    .flatMap((part) => {
      const marks = /^(\*{1,2})[^*]+\1$/.exec(part)?.[1];
      const parts = apart(marks ? part.slice(marks.length, -marks.length) : part, words);
      return marks ? parts.map((one): Part => ({ ...one, style: marks === "*" ? "italic" : "bold" })) : parts;
    });
}

/** Some languages have no spaces between words, nor big and small letters. There any place is good to cut. */
const isLetter = (letter = "") => letter.toLowerCase() !== letter.toUpperCase() || /\d/.test(letter);

/** Takes these words out of a text, the longest first and whatever the size of their letters. */
function apart(text: string, words: string[]): Part[] {
  if (!words.length) return [{ text }];
  const any = new RegExp([...words].sort((a, b) => b.length - a.length).map((word) => word.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&")).join("|"), "gi");
  const parts: Part[] = [];
  let from = 0;
  for (const { 0: found, index = 0 } of text.matchAll(any)) {
    if ((isLetter(text[index - 1]) && isLetter(found[0])) || (isLetter(text[index + found.length]) && isLetter(found[found.length - 1]))) continue;
    if (index > from) parts.push({ text: text.slice(from, index) });
    parts.push({ text: found, word: words.find((word) => word.toLowerCase() === found.toLowerCase()) });
    from = index + found.length;
  }
  return from < text.length ? [...parts, { text: text.slice(from) }] : parts;
}

/** The day a date is at. The calendar is the same everywhere, so the clock of the player does not matter. */
export function dayOf({ from = "", start }: ValueInfo, value: Value): Date {
  const [year, month, day] = from.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + Number(value) - Number(start)));
}

/** A save only fits a story that still has the line it stopped at. */
export function canResume(story: Story, progress: Progress | null | undefined): progress is Progress {
  if (!progress || progress.ended || !progress.stage || !progress.values) return false;
  const scene = story.scenes[progress.scene];
  if (!scene || progress.step > scene.steps.length) return false;
  return isStop(scene.steps[progress.step]) || openChoices(story, progress).length > 0;
}

/**
 * Where a save goes on from, or null when nothing fits it. People go on fixing a story after
 * others started to play it, so the line it stopped at, `words`, may be a little further now.
 */
export function resume(story: Story, progress: Progress | null | undefined, words: string): Progress | null {
  const { steps = [] } = story.scenes[progress?.scene ?? ""] ?? {};
  const says = (step: Step | undefined) => step?.do === "say" && plain(fill(step.text, progress!.values)) === words;
  if (!progress?.values || !words || says(steps[progress.step])) return canResume(story, progress) ? progress : null;
  const far = (step: number) => Math.abs(step - progress.step);
  const [step = progress.step] = steps.flatMap((one, index) => (says(one) ? index : [])).sort((a, b) => far(a) - far(b));
  const moved = { ...progress, step };
  return canResume(story, moved) ? moved : null;
}

/** Goes through the steps up to the next one that stops. */
function walk(story: Story, scene: Scene, progress: Progress, cues: Cue[]): Turn & { stopped: boolean } {
  let turn: Turn = { progress, cues };
  for (let index = progress.step + 1; index < scene.steps.length; index++) {
    const step = scene.steps[index];
    if (!holds(step.if, turn.progress.values)) continue;
    turn = act(story, { progress: { ...turn.progress, step: index }, cues: turn.cues }, step);
    if (isStop(step)) return { ...turn, stopped: true };
  }
  return { progress: { ...turn.progress, step: scene.steps.length }, cues: turn.cues, stopped: false };
}

/** A value with what it became, in the kind it started as, and a bar inside its ends. */
function keep(story: Story, progress: Progress, name: string, given: Value): Progress {
  const { start, show, max } = story.values[name] ?? { start: given };
  const like = typeof start === "number" ? Number(given) || 0 : typeof start === "boolean" ? given !== "false" && Boolean(given) : String(given);
  const value = show === "bar" && max ? Math.min(max, Math.max(0, Number(like))) : like;
  return { ...progress, values: { ...progress.values, [name]: value } };
}

/** A conversation so far. A group can have any name, even one that every object of JavaScript has. */
const said = ({ chats = {} }: Progress, talk: string): Message[] => (Object.hasOwn(chats, talk) ? chats[talk] : []);
/** Puts a message at the end of a conversation. */
const tell = (progress: Progress, talk: string, message: Message): Progress => ({ ...progress, chats: { ...progress.chats, [talk]: [...said(progress, talk), message] } });

function act(story: Story, { progress, cues }: Turn, step: Step): Turn {
  if (!holds(step.if, progress.values)) return { progress, cues };
  switch (step.do) {
    case "sound":
    case "shake":
    case "flash":
      return { progress, cues: [...cues, step] };
    case "notice":
      return { progress, cues: [...cues, { do: "notice", text: fill(step.text, progress.values) }] };
    case "music":
      return { progress: { ...progress, music: step.name || null, loop: step.loop }, cues: step.name ? [...cues, { do: "music", name: step.name }] : cues };
    case "later": {
      const { lines, scene } = step;
      const later = lines === undefined ? progress.later.filter((event) => event.scene !== scene) : [...progress.later, { lines, scene }];
      return { progress: { ...progress, later }, cues };
    }
    case "set": {
      const now = Number(progress.values[step.name] ?? 0);
      return { progress: keep(story, progress, step.name, step.how === "=" ? step.value : step.how === "+" ? now + Number(step.value) : now - Number(step.value)), cues };
    }
    case "chat": {
      const stage = pose(progress.stage, step, story.people);
      return { progress: { ...progress, stage: stage.chat ? { ...stage, chat: { ...stage.chat, lines: said(progress, step.name) } } : stage }, cues };
    }
    case "say": {
      const line = { ...step, text: fill(step.text, progress.values) };
      const talk = progress.stage.chat?.name;
      const told = talk ? tell(progress, talk, { ...(step.who && { who: step.who }), text: line.text }) : progress;
      return { progress: { ...told, stage: pose(progress.stage, line, story.people) }, cues };
    }
    case "show":
      return {
        progress: { ...progress, stage: pose(progress.stage, step, story.people) },
        cues: step.move ? [...cues, { do: "move", who: step.who, move: step.move }] : cues,
      };
    default:
      return { progress: { ...progress, stage: pose(progress.stage, step, story.people) }, cues };
  }
}

const end = ({ progress, cues }: Turn, ended: Ending): Turn => ({ progress: { ...progress, ended }, cues });

/** The scene that comes after this one. With no way out, the story goes back to where a scene cut in. */
function after(scene: Scene, progress: Progress): [to: string | null, progress: Progress] {
  const exit = scene.go?.find((one) => holds(one.if, progress.values));
  return exit ? [exit.to, progress] : [progress.returnTo, { ...progress, returnTo: null }];
}

/** Goes on from a scene that is over. */
function leave(story: Story, turn: Turn, scene: Scene): Turn {
  if (scene.ending) return end(turn, scene.ending);
  const [to, progress] = after(scene, turn.progress);
  return go(story, { progress, cues: turn.cues }, to);
}

/** Opens a scene, or the one that is due and cuts in first, and goes on until there is something to see. */
function go(story: Story, { progress, cues }: Turn, to: string | null): Turn {
  // Scenes that only decide where to go may go around a few times. A circle ends the story instead of freezing it.
  for (let left = Object.keys(story.scenes).length + 1000; to && story.scenes[to]; left--) {
    if (!left) return end({ progress, cues: cues.filter((cue) => cue.do === "enter") }, THE_END);
    const due = progress.returnTo ? undefined : progress.later.find((event) => event.lines <= 0 && story.scenes[event.scene]);
    if (due) {
      progress = { ...progress, later: progress.later.filter((event) => event !== due), returnTo: to };
      to = due.scene;
    }
    const scene = story.scenes[to];
    // Each scene starts on an empty stage, so it can be read, and drawn, on its own.
    const opened: Progress = { ...progress, scene: to, step: -1, chapter: scene.chapter ?? progress.chapter, timeline: scene.timeline, stage: EMPTY };
    const { stopped, ...turn } = walk(story, scene, opened, [...cues, { do: "enter", scene: to }]);
    if (stopped || openChoices(story, turn.progress).length) return turn;
    // Nothing to say here: the scene only decides where to go.
    if (scene.ending) return end(turn, scene.ending);
    [to, progress] = after(scene, turn.progress);
    cues = turn.cues;
  }
  return end({ progress, cues }, THE_END);
}
