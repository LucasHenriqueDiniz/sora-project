import type { Choice, Condition, Effects, Ending, Line, Progress, Scene, SceneCharacter, Step, Story } from "./types";

/**
 * The rules of a playthrough, as pure functions: progress in, progress out.
 * The engine and the tests both run on this, with no screen involved.
 */

const THE_END: Ending = { title: "The End" };

export function holds(condition: Condition | undefined, progress: Progress): boolean {
  if (!condition) return true;
  switch (condition.kind) {
    case "flag":
      return Boolean(progress.flags[condition.flag]) === condition.is;
    case "friendship":
      return (progress.friendship[condition.character] ?? 0) >= condition.atLeast;
    case "money":
      return progress.money >= condition.atLeast;
  }
}

export function start(story: Story, from: string = story.start): Step {
  const blank: Progress = {
    scene: from,
    line: 0,
    chapter: null,
    music: null,
    money: 0,
    flags: {},
    friendship: {},
    later: [],
    returnTo: null,
    ended: null,
  };
  return enter(story, blank, from, []);
}

/** The next line, the next scene or the ending. Does nothing while a choice is open. */
export function advance(story: Story, progress: Progress): Step {
  if (progress.ended) return { progress, notices: [] };
  const scene = story.scenes[progress.scene];
  const counted: Progress = {
    ...progress,
    later: progress.later.map((event) => ({ ...event, lines: event.lines - 1 })),
  };

  const line = nextLine(scene, counted, progress.line + 1);
  if (line !== null) return { progress: { ...counted, line }, notices: [] };
  if (scene.choices?.length) return { progress, notices: [] };
  return leave(story, counted, scene, []);
}

export function choose(story: Story, progress: Progress, choice: Choice): Step {
  const changed = apply(choice.effects, progress);
  return go(story, changed.progress, choice.to, changed.notices);
}

export function currentLine(story: Story, progress: Progress): Line | null {
  return story.scenes[progress.scene]?.lines[progress.line] ?? null;
}

/** The choices on screen: only once the last line of the scene is up. */
export function openChoices(story: Story, progress: Progress): Choice[] {
  const scene = story.scenes[progress.scene];
  if (!scene?.choices?.length || progress.ended) return [];
  return nextLine(scene, progress, progress.line + 1) === null ? scene.choices : [];
}

export function currentBackground(story: Story, progress: Progress): string {
  const scene = story.scenes[progress.scene];
  return linesSoFar(scene, progress).reduce((background, line) => line.background ?? background, scene.background);
}

/** The people on stage, with the face each one has by this line. */
export function onStage(story: Story, progress: Progress): SceneCharacter[] {
  const scene = story.scenes[progress.scene];
  const lines = linesSoFar(scene, progress);
  return (scene.characters ?? []).map((character) => ({
    ...character,
    emotion: lines.reduce(
      (emotion, line) => (line.speaker === character.id && line.emotion ? line.emotion : emotion),
      character.emotion
    ),
  }));
}

/** A save only fits a story that still has the scene and the line it stopped at. */
export function canResume(story: Story, progress: Progress | null): progress is Progress {
  if (!progress || progress.ended) return false;
  const scene = story.scenes[progress.scene];
  if (!scene) return false;
  return progress.line < Math.max(scene.lines.length, 1);
}

function linesSoFar(scene: Scene, progress: Progress): Line[] {
  return scene.lines.slice(0, progress.line + 1).filter((line) => holds(line.if, progress));
}

function nextLine(scene: Scene, progress: Progress, from: number): number | null {
  for (let index = from; index < scene.lines.length; index++) {
    if (holds(scene.lines[index].if, progress)) return index;
  }
  return null;
}

function apply(effects: Effects | undefined, progress: Progress): Step {
  if (!effects) return { progress, notices: [] };
  const friendship = { ...progress.friendship };
  for (const [character, amount] of Object.entries(effects.friendship ?? {})) {
    friendship[character] = (friendship[character] ?? 0) + amount;
  }
  return {
    progress: {
      ...progress,
      money: progress.money + (effects.money ?? 0),
      flags: { ...progress.flags, ...effects.flags },
      friendship,
      later: effects.later ? [...progress.later, { ...effects.later }] : progress.later,
    },
    notices: effects.notice ? [effects.notice] : [],
  };
}

function leave(story: Story, progress: Progress, scene: Scene, notices: string[]): Step {
  if (scene.ending) return { progress: { ...progress, ended: scene.ending }, notices };
  const branch = scene.next?.find((candidate) => holds(candidate.if, progress));
  if (branch) return go(story, progress, branch.to, notices);
  if (progress.returnTo) return go(story, { ...progress, returnTo: null }, progress.returnTo, notices);
  return { progress: { ...progress, ended: THE_END }, notices };
}

/** Goes to a scene, unless an event that is due cuts in first. */
function go(story: Story, progress: Progress, to: string, notices: string[]): Step {
  const due = progress.returnTo ? undefined : progress.later.find((event) => event.lines <= 0 && story.scenes[event.scene]);
  if (!due) return enter(story, progress, to, notices);
  const later = progress.later.filter((event) => event !== due);
  return enter(story, { ...progress, later, returnTo: to }, due.scene, notices);
}

function enter(story: Story, progress: Progress, id: string, notices: string[], visited: string[] = []): Step {
  const scene = story.scenes[id];
  // A missing scene, or silent scenes in a circle, end the story instead of freezing it.
  if (!scene || visited.includes(id)) return { progress: { ...progress, ended: THE_END }, notices };

  const changed = apply(scene.effects, progress);
  const all = [...notices, ...changed.notices];
  const entered: Progress = {
    ...changed.progress,
    scene: id,
    line: 0,
    chapter: scene.chapter ?? progress.chapter,
    music: scene.music ?? progress.music,
  };

  const line = nextLine(scene, entered, 0);
  if (line !== null) return { progress: { ...entered, line }, notices: all };
  if (scene.choices?.length) return { progress: entered, notices: all };
  if (scene.ending) return { progress: { ...entered, ended: scene.ending }, notices: all };

  // Nothing to say here: the scene only decides where to go.
  const branch = scene.next?.find((candidate) => holds(candidate.if, entered));
  if (branch) return enter(story, entered, branch.to, all, [...visited, id]);
  if (entered.returnTo) return enter(story, { ...entered, returnTo: null }, entered.returnTo, all, [...visited, id]);
  return { progress: { ...entered, ended: THE_END }, notices: all };
}
