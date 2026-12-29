import { BUILT_IN } from "./games.ts";
import { MOOD_WORDS, findFace, moodOf } from "./moods.ts";
import type { Project } from "./project.ts";
import { holds, isStop, styled } from "./run.ts";
import { near, slug, suggest } from "./script.ts";
import { PLAIN } from "./standin.ts";
import type { Condition, Problem, Scene, Step, Story, Value } from "./types.ts";

/** Every scene that can follow this one. */
export function exits(scene: Scene): string[] {
  const later = (steps: Step[]) => steps.flatMap((step) => (step.do === "later" && step.lines !== undefined ? [step.scene] : []));
  return [
    ...(scene.go ?? []).map((go) => go.to),
    scene.late?.to ?? "",
    ...(scene.choices ?? []).flatMap((choice) => [choice.to, ...later(choice.steps)]),
    ...later(scene.steps),
  ].filter(Boolean);
}

/** The scenes that some path leads to, whatever the conditions. */
export function reachable(story: Story): Set<string> {
  const reached = new Set<string>();
  const queue = [story.start];
  while (queue.length) {
    const id = queue.pop()!;
    if (reached.has(id) || !Object.hasOwn(story.scenes, id)) continue;
    reached.add(id);
    queue.push(...exits(story.scenes[id]));
  }
  return reached;
}

/** More cases than this, and it does not try them all. */
const MANY_CASES = 5000;

/**
 * A case where none of the conditions holds, such as "coins = 1", or nothing when one always does.
 * All there is to try is around the numbers and the words that they compare with.
 */
function gap(conditions: Condition[], story: Story): string | undefined {
  const tries = new Map<string, Set<Value>>();
  for (const { name, value } of conditions.flat()) {
    const { show, max = Infinity } = story.values[name] ?? {};
    const around = typeof value === "number" ? [value - 1, value, value + 1] : typeof value === "string" ? ["", value] : [true, false];
    // A bar never goes past its ends.
    const possible = show === "bar" ? around.filter((one) => Number(one) >= 0 && Number(one) <= max) : around;
    tries.set(name, new Set([...(tries.get(name) ?? []), ...possible]));
  }
  let cases: Record<string, Value>[] = [{}];
  for (const [name, some] of tries) {
    cases = cases.flatMap((one) => [...some].map((value) => ({ ...one, [name]: value })));
    if (cases.length > MANY_CASES) return "some of the values";
  }
  const open = cases.find((values) => !conditions.some((condition) => holds(condition, values)));
  return open && Object.entries(open).map(([name, value]) => `${name} = ${value === "" ? '""' : value}`).join(", ");
}

/** More letters than this and the words cover the picture on a phone. */
const LONG_LINE = 200;
const LONG_CHOICE = 90;
/** With less than this, in seconds, nobody gets to read the choices. */
const SHORT_TIME = 3;
/** What to write in a scene to use each kind of file. */
const USES: Record<string, (name: string) => string> = {
  people: (name) => `${name.split("/")[0]} ${name.split("/")[1] ?? "happy"}: Hi!`,
  places: (name) => `@place ${name}`,
  games: (name) => `@play ${name}`,
  videos: (name) => `@play ${name}`,
  music: (name) => `@music ${name}`,
  sounds: (name) => `@sound ${name}`,
  voices: (name) => `@voice ${name}`,
};

/** Everything wrong with a story, each with the file and the line to fix. */
export function check({ story, library, marks, lines, problems }: Project): Problem[] {
  const found = [...problems];
  const settings = (name: string, message: string, level: Problem["level"] = "error") => found.push({ level, message, file: "story.json", line: lines[name] ?? 1 });
  const ids = Object.keys(story.scenes);
  const wanted = Object.keys(story.wanted ?? {});
  /** The values and the wanted files that the story uses. */
  const used = new Set<string>();

  /** The names of things nobody made yet, by folder. The first time says what the name is, and a slip after that gets caught. */
  const coming = new Map<string, string[]>();
  /**
   * Any name will do: what has no file yet is drawn by the engine and waits to be made.
   * Only one that is almost the same as another is a mistake, and this says which.
   */
  const missing = (what: string, folder: string, name: string, files: Record<string, unknown>): string | undefined => {
    const path = `${folder}/${name}`;
    used.add(path);
    if (Object.hasOwn(files, name) || wanted.includes(path)) return;
    const others = coming.get(folder) ?? [];
    if (others.includes(name)) return;
    const like = near(name, [...Object.keys(files), ...wanted.filter((one) => one.startsWith(`${folder}/`)).map((one) => one.slice(folder.length + 1)), ...others]);
    if (!like) return void coming.set(folder, [...others, name]);
    return `There is no ${what} called ${name}. Did you mean ${like}? If it is a new one, say what it should be in "wanted" of story.json: "${path}": "..."`;
  };

  if (story.start && !Object.hasOwn(story.scenes, story.start)) settings("start", `The story starts at ${story.start}, which is not a scene. ${suggest(story.start, ids)}`);
  const places = { ...library.places, ...PLAIN };
  const games = { ...library.games, ...BUILT_IN };
  const explained = Object.keys(story.words ?? {});
  const cover = story.cover && missing("place", "places", story.cover, places);
  if (cover) settings("cover", `The cover is not there. ${cover}`);
  const theme = story.theme && missing("music", "music", story.theme, library.music);
  if (theme) settings("theme", `The theme is not there. ${theme}`);

  const reached = reachable(story);

  for (const [id, scene] of Object.entries(story.scenes)) {
    const mark = marks[id];
    const say = (line: number | undefined, message: string | undefined, level: Problem["level"] = "error") =>
      message && found.push({ level, message, file: `scenes/${scene.file}.vn`, line: line ?? mark?.scene ?? 1, scene: id });

    const person = (line: number, who: string) => {
      if (!Object.hasOwn(story.people, who)) say(line, `There is no person called ${who}. ${suggest(who, Object.keys(story.people))} Everyone who talks or shows up is in "people" of story.json.`);
    };
    const face = (line: number, who: string, name: string | undefined) => {
      if (!name) return;
      used.add(`people/${who}/${name}`);
      if (findFace(library.people[who], name) || moodOf(name)) return;
      say(line, missing(`face of ${who}`, `people/${who}`, name, { ...library.people[who], ...Object.fromEntries(MOOD_WORDS.filter((word) => word.length > 3).map((word) => [word, ""])) }));
    };
    const value = (line: number, name: string, against?: Value) => {
      used.add(name);
      if (!Object.hasOwn(story.values, name)) {
        say(line, `${name} is not in "values" of story.json. ${suggest(name, Object.keys(story.values))}`);
      } else if (against !== undefined && typeof story.values[name].start !== typeof against) {
        say(line, `${name} is a ${typeof story.values[name].start}, and ${JSON.stringify(against)} is not.`);
      }
    };
    const condition = (line: number, tests: Condition | undefined) => tests?.forEach((test) => value(line, test.name, test.value));
    const scenes = (line: number, to: string) => {
      if (to && !story.scenes[to]) say(line, `There is no scene called ${to}. ${suggest(to, ids)}`);
    };
    const text = (line: number, words: string) => {
      for (const [, name] of words.matchAll(/\{([A-Za-z][\w-]*)\}/g)) value(line, name);
    };

    let place = false;
    let chat = "";
    const stage = new Set<string>();
    const somewhere = (line: number) => {
      if (!place) say(line, `Nobody can see where this happens. Start the scene with a place, such as @place ${Object.keys(library.places)[0] ?? "street"}`);
      place = true;
    };
    const step = (one: Step, line: number) => {
      condition(line, one.if);
      switch (one.do) {
        case "say":
          text(line, one.text);
          for (const { word } of styled(one.text, explained)) if (word) used.add(`words/${word}`);
          if (!one.text.trim()) say(line, "This line has no text.");
          if (one.text.length > LONG_LINE) say(line, `This line has ${one.text.length} letters, and covers the picture on a phone. Split it in two.`, "warning");
          somewhere(line);
          if (one.who) {
            person(line, one.who);
            face(line, one.who, one.face);
            if (one.face) used.add(`people/${one.who}`);
            // What they feel brings them in, unless they are the player or it comes by phone.
            if (one.face && !chat && !story.people[one.who]?.you) stage.add(one.who);
          } else say(line, meant(one.text, story), "warning");
          if (one.voice) say(line, missing("voice", "voices", one.voice, library.voices));
          break;
        case "play":
          // A video covers everything, so it can come before any place.
          if (Object.hasOwn(library.videos, one.game) || wanted.includes(`videos/${one.game}`)) {
            used.add(`videos/${one.game}`);
            if (one.value) say(line, `${one.game} is a video, so it gives nothing back. Write only: @play ${one.game}`);
            break;
          }
          somewhere(line);
          say(line, missing("game", "games", one.game, games));
          if (one.value) value(line, one.value);
          break;
        case "ask":
          somewhere(line);
          value(line, one.name, "");
          text(line, one.text);
          break;
        case "chat":
          chat = one.name;
          if (one.name && !Object.hasOwn(story.people, one.name)) say(line, missing("conversation", "chats", one.name, story.people)?.replace(/ If it is a new one.*/, ""));
          break;
        case "zoom":
          if (one.who && !stage.has(one.who)) say(line, `${one.who} is not on stage here, so there is nobody to get close to.`, "warning");
          break;
        case "place":
          place = true;
          say(line, missing("place", "places", one.place, places));
          break;
        case "show":
          stage.add(one.who);
          person(line, one.who);
          face(line, one.who, one.face);
          used.add(`people/${one.who}`);
          break;
        case "hide":
          if (one.who !== "all" && !stage.has(one.who)) say(line, `${one.who} is not on stage here.`, "warning");
          if (one.who === "all") stage.clear();
          else stage.delete(one.who);
          break;
        case "music":
          if (one.name) say(line, missing("music", "music", one.name, library.music));
          break;
        case "sound":
          say(line, missing("sound", "sounds", one.name, library.sounds));
          break;
        case "set":
          value(line, one.name, one.value);
          break;
        case "notice":
          text(line, one.text);
          if (!one.text.trim()) say(line, "This notice has no text.");
          break;
        case "later":
          scenes(line, one.scene);
          if (one.lines === undefined && story.scenes[one.scene] && !isCutIn(story, one.scene)) say(line, `Nothing in the story brings ${one.scene} with @later, so there is nothing to stop.`, "warning");
          break;
      }
    };
    scene.steps.forEach((one, index) => step(one, mark?.steps[index] ?? 1));

    const last = scene.steps.findLastIndex(isStop);
    scene.steps.forEach((one, index) => {
      if (scene.choices && last >= 0 && scene.steps[last].do === "say" && index > last && !["set", "later", "note"].includes(one.do)) {
        say(mark?.steps[index], "This comes after the last line, and the choices are already open by then. Move it above that line.", "warning");
      }
    });

    scene.choices?.forEach((choice, index) => {
      const line = mark?.choices[index] ?? 1;
      condition(line, choice.if);
      text(line, choice.text);
      if (!choice.text.trim()) say(line, "This choice has no text.");
      if (choice.spot && !place) say(line, "This choice is a point on a picture, and there is none here. Start the scene with a place, such as @place town-map");
      for (const who of choice.spot?.who ?? []) {
        person(line, who);
        used.add(`people/${who}`);
      }
      if (choice.text.length > LONG_CHOICE) say(line, `This choice has ${choice.text.length} letters. Make it short, and say the rest in the scene it goes to.`, "warning");
      if (!choice.to) say(line, `“${choice.text}” leads nowhere yet. Say where it goes: * ${choice.text || "Help the cat"} -> a_scene`);
      scenes(line, choice.to);
      choice.steps.forEach((one) => step(one, line));
    });
    const alone = scene.choices?.length && gap(scene.choices.map((choice) => choice.if ?? []), story);
    if (alone) say(mark?.choices[0], `With ${alone}, none of these choices shows up and the story ends here. Leave one without a condition.`, "warning");
    if (scene.late) {
      const line = mark?.go[0] ?? 1;
      condition(line, scene.late.if);
      scenes(line, scene.late.to);
      if (scene.late.seconds < SHORT_TIME) say(line, `Nobody reads the choices in ${scene.late.seconds} s. Give at least ${SHORT_TIME}.`, "warning");
    }
    scene.go?.forEach((go, index) => {
      condition(mark?.go[index] ?? 1, go.if);
      scenes(mark?.go[index] ?? 1, go.to);
    });
    const stuck = scene.go?.length && gap(scene.go.map((go) => go.if ?? []), story);
    if (stuck) say(mark?.go[0], `With ${stuck}, the story goes nowhere and ends here. Add an exit without a condition.`, "warning");
    const unused = scene.go?.findIndex((go, index) => !go.if && index < scene.go!.length - 1) ?? -1;
    if (unused >= 0) say(mark?.go[unused + 1], "This exit is never taken: the one above has no condition.", "warning");

    if (!reached.has(id)) say(mark?.scene, `No scene leads to ${id}.`, "warning");
    else if (!scene.go?.length && !scene.choices?.length && !scene.ending && !isCutIn(story, id)) {
      say(mark?.scene, `${id} just stops. Add an exit (-> scene), choices or an @ending.`);
    }
    if (scene.ending && !scene.ending.title.trim()) say(mark?.scene, `The ending of ${id} has no title. Write it like this: @ending "Good company" Last words.`);
  }

  for (const [name, { who, show }] of Object.entries(story.values)) {
    if (who) used.add(`people/${who}`);
    if (show === "item") used.add(`items/${name}`);
    if (!used.has(name)) settings(name, `The value ${name} is never used.`, "warning");
  }
  for (const word of explained) {
    if (!used.has(`words/${word}`)) settings(word, `Nobody ever says ${word}, from "words".`, "warning");
  }
  for (const path of wanted) {
    if (used.has(path)) continue;
    const [folder, ...name] = path.split("/");
    const use = USES[folder]?.(name.join("/")) ?? `a value called ${name} with "show": "item"`;
    settings(path, `Nothing in the story uses ${path}, from "wanted". Take it out, or use it like this: ${use}`, "warning");
  }
  return found.sort((a, b) => a.level.localeCompare(b.level) || a.file.localeCompare(b.file) || a.line - b.line);
}

/** A line of the narrator that looks like someone talking, as other tools write it: `Rin: Hi`, `rin (happy): Hi`, `rin "Hi"`. */
function meant(text: string, story: Story): string | undefined {
  const parts = /^([^:"“”([]{1,40}?)\s*(?:[([]\s*([^)\]]{1,20}?)\s*[)\]])?\s*(?::\s*(.+)|["“](.+)["”])$/.exec(text);
  if (!parts) return;
  const words = parts[1].split(/\s+/);
  const find = (name: string) => Object.keys(story.people).find((id) => [id.toLowerCase(), slug(story.people[id].name)].includes(name));
  const whole = find(slug(words.join(" ")));
  const who = whole ?? find(slug(words.slice(0, -1).join(" ")));
  if (!who) return;
  const face = slug(parts[2] ?? (whole ? "" : words[words.length - 1]), "-");
  return `The narrator says this. For ${story.people[who].name} to say it, write: ${who}${face && ` ${face}`}: ${parts[3] ?? parts[4]}`;
}

/** A scene that cuts in with @later goes back by itself, so it needs no exit. */
export const isCutIn = (story: Story, id: string) =>
  Object.values(story.scenes).some((scene) =>
    [...scene.steps, ...(scene.choices ?? []).flatMap((choice) => choice.steps)].some((step) => step.do === "later" && step.lines !== undefined && step.scene === id)
  );
