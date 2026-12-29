import type { Project } from "./project.ts";
import { suggest } from "./script.ts";
import type { Condition, Problem, Scene, Step, Story, Value } from "./types.ts";

/** Every scene that can follow this one. */
export function exits(scene: Scene): string[] {
  const later = (steps: Step[]) => steps.flatMap((step) => (step.do === "later" ? [step.scene] : []));
  return [
    ...(scene.go ?? []).map((go) => go.to),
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
    if (reached.has(id) || !story.scenes[id]) continue;
    reached.add(id);
    queue.push(...exits(story.scenes[id]));
  }
  return reached;
}

/** Everything wrong with a story, each with the file and the line to fix. */
export function check({ story, library, marks, problems }: Project): Problem[] {
  const found = [...problems];
  const settings = (message: string, level: Problem["level"] = "error") => found.push({ level, message, file: "story.json", line: 1 });
  const ids = Object.keys(story.scenes);

  if (story.start && !story.scenes[story.start]) settings(`The story starts at ${story.start}, which is not a scene. ${suggest(story.start, ids)}`);
  if (story.cover && !library.places[story.cover]) settings(`The cover ${story.cover} is not in places/. ${suggest(story.cover, Object.keys(library.places))}`);
  if (story.theme && !library.music[story.theme]) settings(`The theme ${story.theme} is not in music/. ${suggest(story.theme, Object.keys(library.music))}`);
  for (const id of Object.keys(story.people)) {
    if (!library.people[id]) settings(`${story.people[id].name} has no picture. Put them in people/${id}/, such as people/${id}/neutral.webp`, "warning");
  }

  const reached = reachable(story);
  const used = new Set<string>();

  for (const [id, scene] of Object.entries(story.scenes)) {
    const mark = marks[id];
    const say = (line: number | undefined, message: string, level: Problem["level"] = "error") =>
      found.push({ level, message, file: `scenes/${scene.file}.vn`, line: line ?? mark?.scene ?? 1, scene: id });

    const known = (line: number, kind: string, name: string, names: Record<string, unknown>) => {
      if (!Object.hasOwn(names, name)) say(line, `There is no ${kind} called ${name}. ${suggest(name, Object.keys(names))}`);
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
    const stage = new Set<string>();
    const step = (one: Step, line: number) => {
      condition(line, one.if);
      switch (one.do) {
        case "say":
          text(line, one.text);
          if (!one.text.trim()) say(line, "This line has no text.");
          if (!place) {
            // A story that was just started has no pictures to pick from yet.
            if (Object.keys(library.places).length) say(line, "Nobody can see where this happens. Start the scene with a place, such as @place street");
            else say(line, "This story has no places yet. Put a picture in places/ and start the scene with it, such as @place street", "warning");
            place = true;
          }
          if (one.who) {
            known(line, "person", one.who, story.people);
            if (one.face && library.people[one.who]) known(line, `face of ${one.who}`, one.face, library.people[one.who]);
            if (one.face && !stage.has(one.who)) say(line, `${one.who} is not on stage, so this face does not show. Use @show ${one.who} ${one.face} first.`, "warning");
          }
          if (one.voice) known(line, "voice", one.voice, library.voices);
          break;
        case "place":
          place = true;
          known(line, "place", one.place, library.places);
          break;
        case "show":
          stage.add(one.who);
          known(line, "person", one.who, story.people);
          if (one.face && library.people[one.who]) known(line, `face of ${one.who}`, one.face, library.people[one.who]);
          break;
        case "hide":
          if (one.who !== "all" && !stage.has(one.who)) say(line, `${one.who} is not on stage here.`, "warning");
          if (one.who === "all") stage.clear();
          else stage.delete(one.who);
          break;
        case "music":
          if (one.name) known(line, "music", one.name, library.music);
          break;
        case "sound":
          known(line, "sound", one.name, library.sounds);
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
          break;
      }
    };
    scene.steps.forEach((one, index) => step(one, mark?.steps[index] ?? 1));

    const last = scene.steps.findLastIndex((one) => one.do === "say");
    scene.steps.forEach((one, index) => {
      if (scene.choices && last >= 0 && index > last && ["place", "show", "hide", "music", "sound", "shake", "flash", "notice"].includes(one.do)) {
        say(mark?.steps[index], "This comes after the last line, and the choices are already open by then. Move it above that line.", "warning");
      }
    });

    scene.choices?.forEach((choice, index) => {
      const line = mark?.choices[index] ?? 1;
      condition(line, choice.if);
      text(line, choice.text);
      if (!choice.text.trim()) say(line, "This choice has no text.");
      if (!choice.to) say(line, `“${choice.text}” leads nowhere yet. Say where it goes: * ${choice.text || "Help the cat"} -> a_scene`);
      scenes(line, choice.to);
      choice.steps.forEach((one) => step(one, line));
    });
    if (scene.choices?.length && scene.choices.every((choice) => choice.if)) {
      say(mark?.choices[0], "Every choice here has a condition. If none holds, the story ends. Leave one without.", "warning");
    }
    scene.go?.forEach((go, index) => {
      condition(mark?.go[index] ?? 1, go.if);
      scenes(mark?.go[index] ?? 1, go.to);
    });
    if (scene.go?.length && scene.go.every((go) => go.if)) {
      say(mark?.go[0], "Every exit here has a condition. If none holds, the story ends. Add one without.", "warning");
    }
    const unused = scene.go?.findIndex((go, index) => !go.if && index < scene.go!.length - 1) ?? -1;
    if (unused >= 0) say(mark?.go[unused + 1], "This exit is never taken: the one above has no condition.", "warning");

    if (!reached.has(id)) say(mark?.scene, `No scene leads to ${id}.`, "warning");
    else if (!scene.go?.length && !scene.choices?.length && !scene.ending && !isCutIn(story, id)) {
      say(mark?.scene, `${id} just stops. Add an exit (-> scene), choices or an @ending.`);
    }
    if (scene.ending && !scene.ending.title.trim()) say(mark?.scene, `The ending of ${id} has no title. Write it like this: @ending "Good company" Last words.`);
  }

  for (const name of Object.keys(story.values)) {
    if (!used.has(name)) settings(`The value ${name} is never used.`, "warning");
  }
  return found.sort((a, b) => a.level.localeCompare(b.level) || a.file.localeCompare(b.file) || a.line - b.line);
}

/** A scene that cuts in with @later goes back by itself, so it needs no exit. */
export const isCutIn = (story: Story, id: string) =>
  Object.values(story.scenes).some((scene) =>
    [...scene.steps, ...(scene.choices ?? []).flatMap((choice) => choice.steps)].some((step) => step.do === "later" && step.scene === id)
  );
