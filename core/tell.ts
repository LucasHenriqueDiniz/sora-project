import { LATE } from "./explore.ts";
import { advance, answer, choose, currentLine, deadline, fill, openChoices, plain, runOut, start, waitingFor } from "./run.ts";
import { humanize } from "./script.ts";
import type { Progress, Stage, Story, Turn, Value } from "./types.ts";

export interface Way {
  scene?: string;
  step?: number;
  values?: Record<string, Value>;
  /** The number of a choice, `late` for none in time, or what a game or the player gives back: `fish=3`. */
  picks?: string[];
}

/** Plays a story without a screen, and tells what the player reads, picks and gets. */
export function tell(story: Story, { scene, step = 0, values = {}, picks = [] }: Way): string[] {
  const told: string[] = [];
  const left = [...picks];
  let turn = start(story, scene, step, values);
  let before: Progress | null = null;
  let look = "";

  for (let count = 0; count < 5000; count++) {
    const { progress } = turn;
    if (progress.scene !== before?.scene) {
      told.push("", `== ${progress.scene}${progress.timeline ? ` (${progress.timeline})` : ""}`);
      look = "";
    }
    const now = describe(progress.stage);
    if (now !== look) told.push(`  [${(look = now)}]`);
    told.push(...changes(story, before, turn));
    if (progress.ended) {
      const { title, text } = progress.ended;
      return [...told, "", `ENDING ${title}${text ? `: ${fill(text, progress.values)}` : ""}`, `  ${writeValues(progress.values)}`];
    }
    before = progress;

    const line = currentLine(story, progress);
    if (line) told.push(`  ${line.who ? `${story.people[line.who]?.name ?? line.who}${line.face ? ` (${line.face})` : ""}: ` : ""}${plain(fill(line.text, progress.values))}`);
    const stop = waitingFor(story, progress);
    if (stop) {
      const name = stop.do === "play" ? stop.value : stop.name;
      told.push(stop.do === "play" ? `  ▶ ${stop.game}${name ? `, which gives ${name}` : ""}` : `  ✎ ${fill(stop.text, progress.values)}`);
      if (name === undefined) {
        turn = answer(story, progress);
        continue;
      }
      const given = left.shift();
      if (given === undefined) return [...told, "", `Waiting for ${name}. Go on with --pick ${[...picks, `${name}=${writeExample(story, name)}`].join(",")}`];
      if (!given.startsWith(`${name}=`)) throw new Error(`Here the story waits for ${name}, not for ${given}: --pick ${name}=${writeExample(story, name)}`);
      turn = answer(story, progress, readValue(given.slice(name.length + 1)));
      told.push(`  > ${given}`);
      continue;
    }

    const choices = openChoices(story, progress);
    if (!choices.length) {
      turn = advance(story, progress);
      continue;
    }
    choices.forEach((choice, index) => told.push(`  ${index + 1}. ${fill(choice.text, progress.values)}`));
    const late = deadline(story, progress);
    if (late) told.push(`  (${late.seconds} s to choose. After that, --pick ${LATE})`);
    const pick = left.shift();
    if (pick === undefined) return [...told, "", `Waiting for a choice. Go on with --pick ${[...picks, 1].join(",")}`, `  ${writeValues(progress.values)}`];
    if (pick === LATE && late) {
      told.push(`  > ${pick}`);
      turn = runOut(story, progress);
      continue;
    }
    const choice = choices[Number(pick) - 1];
    if (!choice) throw new Error(`There is no choice ${pick} in ${progress.scene}. Pick ${choices.length > 1 ? `from 1 to ${choices.length}` : "1"}${late ? `, or ${LATE} for nobody in time` : ""}.`);
    told.push(`  > ${pick}`);
    turn = choose(story, progress, choice);
  }
  throw new Error("The story goes around in circles.");
}

const describe = ({ place, light, weather, people, zoom, chat }: Stage) =>
  [
    [place ?? "nowhere", light && `at ${light}`, weather && `with ${weather}`].filter(Boolean).join(" "),
    ...people.map(({ who, face }) => who + (face ? ` ${face}` : "")),
    ...(zoom ? [`close to ${zoom}`] : []),
    ...(chat ? [`on the ${chat.on ?? "phone"} with ${chat.name}`] : []),
  ].join(", ");

/** What happened on the way to this line, apart from what the picture shows. */
function changes(story: Story, before: Progress | null, { progress, cues }: Turn): string[] {
  const told = cues.flatMap((cue) => (cue.do === "enter" || cue.do === "move" ? [] : `${cue.do}${"name" in cue ? ` ${cue.name}` : "text" in cue ? `: ${cue.text}` : ""}`));
  if (before?.music && !progress.music) told.push("the music stops");
  for (const [name, value] of Object.entries(progress.values)) if (before && before.values[name] !== value) told.push(`${name}: ${before.values[name]} → ${value}`);
  for (const { scene, lines } of progress.later) if (!before?.later.some((one) => one.scene === scene)) told.push(`in ${lines} ${lines === 1 ? "line" : "lines"}, ${humanize(story.scenes[scene]?.name ?? scene)} cuts in`);
  return told.map((one) => `  (${one})`);
}

const writeValues = (values: Record<string, Value>) =>
  Object.entries(values)
    .map(([name, value]) => `${name} ${value === "" ? '""' : value}`)
    .join(", ");

function writeExample(story: Story, name: string) {
  const value = story.values[name]?.start;
  return typeof value === "boolean" ? "true" : typeof value === "number" ? "1" : "Alex";
}

/** `100`, `true` or a word, as they are typed. */
export function readValue(text: string): Value {
  return text === "true" ? true : text === "false" ? false : text !== "" && !Number.isNaN(Number(text)) ? Number(text) : text;
}
