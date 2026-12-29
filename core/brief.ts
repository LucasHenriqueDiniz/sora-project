import { listArt } from "./art.ts";
import { exits } from "./check.ts";
import { BUILT_IN, outcomes } from "./games.ts";
import { isBlank, type Project } from "./project.ts";
import { everyStep } from "./run.ts";
import { humanize, parseScript, writeScript } from "./script.ts";
import type { Play, Problem, Scene, Settings, Story } from "./types.ts";

/**
 * For an AI that only talks, and cannot open the folder: everything it needs to know in one
 * text to paste, and a way to put what it answers back into the story.
 */

/** Each scene and where it goes. */
export function writeMap(story: Story): string {
  return Object.entries(story.scenes)
    .map(([id, scene]) => {
      const end = scene.ending ? `ENDING ${scene.ending.title}` : [...new Set(exits(scene))].join(", ") || "(goes back)";
      return `${scene.chapter ? `\n${scene.chapter}\n` : ""}  ${id}  ->  ${end}`;
    })
    .join("\n");
}

/** The names of the art and sound, by folder. */
export function writeNames(project: Pick<Project, "story" | "library">): string {
  const all = listArt(project);
  const names = (folder: string) => all.filter((piece) => piece.folder === folder).map((piece) => `${piece.path.slice(folder.length + 1)}${piece.file ? "" : " (to make)"}`);
  const people = Object.entries(Object.groupBy(names("people"), (name) => name.split("/")[0])).map(([who, faces]) => `  ${who}: ${faces!.map((face) => face.split("/")[1]).join(", ")}`);
  return [
    `Places: ${names("places").join(", ") || "none"}`,
    people.length ? `People and their faces:\n${people.join("\n")}` : "People: none",
    `Things the player can carry: ${names("items").join(", ") || "none"}`,
    `Games: ${[`${Object.keys(BUILT_IN).join(", ")} (they come with the engine)`, ...names("games")].join(", ")}`,
    ...(["videos", "music", "sounds", "voices"] as const).map((folder) => `${folder[0].toUpperCase()}${folder.slice(1)}: ${names(folder).join(", ") || "none"}`),
  ].join("\n");
}

/** Everything someone, or an AI, has to know to make one game of a story. */
export function writeGameBrief({ story, library }: Pick<Project, "story" | "library">, name: string): string {
  const plays = everyStep(story).filter((step): step is Play => step.do === "play" && step.game === name);
  const gives = [...new Set(plays.flatMap((play) => play.value ?? []))];
  const asked = [...new Set(plays.flatMap((play) => Object.entries(play.options ?? {}).map(([option, value]) => `${option}=${value}`)))];
  const about = story.wanted?.[`games/${name}`];
  const results = gives.map((value) => {
    const start = story.values[value]?.start;
    const told = outcomes(story, plays.find((play) => play.value === value)!).join(", ");
    return `- The result goes to \`${value}\` (${story.values[value]?.label ?? humanize(value)}). Give ${typeof start === "boolean" ? "`true` when the player wins and `false` when they lose" : typeof start === "string" ? "a text" : "a number"}.${typeof start === "number" && told ? ` The story asks about these: ${told}.` : ""}`;
  });
  const art = [...Object.keys(library.places).map((place) => `places/${place}`), ...Object.entries(library.people).flatMap(([who, faces]) => Object.keys(faces).map((face) => `people/${who}/${face}`)), ...Object.keys(library.items).map((item) => `items/${item}`)];
  return `Make a small game that is played in the middle of a visual novel called "${story.title}".

The game: ${humanize(name)}. ${about || "I will say what it should be like."}

How it has to be:
- One HTML file, called \`${name}.html\`, with its own CSS and JavaScript inside. Nothing from the internet, which the engine keeps out: no libraries, fonts or pictures by address.
- It fills whatever screen it gets, a phone standing up or a computer, and is played by touch, mouse or keyboard.
- It is short, about a minute, and shows in one line what to do.
- When it is over, it calls \`sora.end(result)\`, once. The story goes on from there.
${results.length ? results.join("\n") : "- The story does not wait for a result. `sora.end()` is enough."}

What the page finds ready, in \`sora\`:
- \`sora.values\`: what the story remembers, such as ${Object.keys(story.values).slice(0, 6).map((value) => `\`${value}\``).join(", ") || "money or a name"}.
- \`sora.options\`: what the script asks for${asked.length ? `: ${asked.join(", ")}` : ", such as level=2"}. Each one may be missing.
- \`sora.language\`: "${story.language ?? "en"}".
- \`sora.art("places/street")\`: the address of a picture or sound of the story. Write each name whole, inside the quotes. ${art.length ? `There are: ${art.slice(0, 60).join(", ")}.` : "There are none yet."}
- Buttons, texts and the background already have the style of the story, with the colours \`--ink\`, \`--night\`, \`--dusk\`, \`--cream\`, \`--haze\`, \`--coral\` and \`--sky\`.

Answer with the whole file.
`;
}

/** A chat takes about this many letters without losing the thread. */
const ROOM = 120_000;

/** `format` is docs/SCRIPT.md. */
export function writeBrief(project: Project, format: string): string {
  const { scenes, ...settings } = project.story;
  const blank = isBlank(project.story);
  const scripts = writeScript(scenes);
  // Longer than any other in there, so nothing in the story closes it.
  const fence = "`".repeat(Math.max(3, ...[...scripts.matchAll(/`+/g)].map(([ticks]) => ticks.length + 1)));
  // A game is written in another chat, which gets a text of its own.
  const guide = format.replace(/\n## Making a game\n[\s\S]*/, "\n").replace(/ see \[Making a game\]\([^)]*\)/, " describe it in `wanted`");
  return `You are helping to write a visual novel for Sora Engine, where a story is plain text. Below are how a story is written, and the story as it is now. Wait for what I ask.

How to answer:
- Put the scenes you write or change in one code block, whole, in the format below. A scene with a name that is already there takes its place. Leave out the ones that stay the same.
- What changes in story.json goes in a second code block, as JSON with only what is new: { "people": {}, "values": {}, "words": {}, "wanted": {} }. The title, the language, the cover or the first scene, in "start", can go in it too.
- Use the names of art and sound that are there. When the story needs something else, name it and describe it in "wanted". That goes for a game of its own too: someone makes it later.
- Write in the language of the story.

# How a story is written

${guide.replace(/^# .*\n+/, "").replace(/^(#+) /gm, "#$1 ").trim()}

# The story now

\`\`\`json
${JSON.stringify(blank ? { ...settings, start: undefined } : settings, null, 2)}
\`\`\`

${writeNames(project)}

${blank ? "No scene is written yet." : scripts.length <= ROOM ? `${fence}\n${scripts}${fence}` : `It is too long to show whole. These are its scenes, and where each one goes:\n${writeMap(project.story)}`}
`;
}

export interface Answer {
  scenes: Record<string, Scene>;
  settings: Partial<Settings> & Required<Pick<Settings, (typeof GROUPS)[number]>>;
  problems: Problem[];
}

/** The parts of story.json that an answer adds to. */
export const GROUPS = ["people", "values", "words", "wanted"] as const;
/** What else it can change there. */
export const DETAILS = ["title", "author", "language", "start", "cover", "theme"] as const;

/** Finds the scenes and the new names in what an AI answered, with or without code blocks. */
export function readAnswer(text: string): Answer {
  const blocks = [...text.matchAll(/^[ \t]*(`{3,}|~{3,})[^\n]*\n([\s\S]*?)^[ \t]*\1[ \t]*$/gm)].map((block) => block[2]);
  const parts = blocks.length ? blocks : [text];
  const answer: Answer = { scenes: {}, settings: { people: {}, values: {}, words: {}, wanted: {} }, problems: [] };
  for (const part of parts) {
    if (part.trimStart().startsWith("{")) {
      try {
        const data = JSON.parse(part) as Partial<Settings>;
        for (const key of GROUPS) Object.assign(answer.settings[key], data[key]);
        for (const key of DETAILS) if (typeof data[key] === "string") answer.settings[key] = data[key];
      } catch (error) {
        answer.problems.push({ level: "error", file: "story.json", line: 1, message: `This is not valid JSON: ${(error as Error).message}` });
      }
      continue;
    }
    const start = part.search(/^\s*(\/\/|==)/m);
    if (start < 0) continue;
    const { scenes, problems } = readWhole(part.slice(start));
    Object.assign(answer.scenes, scenes);
    answer.problems.push(...problems);
  }
  return answer;
}

/** Reads scenes with what could not be understood as notes in its place, so none of it gets lost. */
function readWhole(text: string): Pick<Answer, "scenes" | "problems"> {
  const { scenes, marks, problems } = parseScript(text, "answer");
  const understood = new Set(Object.values(marks).flatMap(({ scene, steps, choices, go }) => [scene, ...steps, ...choices, ...go]));
  const lost = new Set(problems.filter(({ line }) => !understood.has(line)).map(({ line }) => line));
  if (!lost.size) return { scenes, problems };
  const lines = text.split(/\r?\n/).map((line, index) => (lost.has(index + 1) ? line.replace(/\S.*/, "// $&") : line));
  return { scenes: parseScript(lines.join("\n"), "answer").scenes, problems };
}

/** Puts an answer into a story. New scenes go into the script of the scene before them. */
export function addAnswer(story: Story, { scenes, settings }: Answer) {
  let file = Object.values(story.scenes).at(-1)?.file ?? "01-start";
  // What a new story comes with leaves once it really starts.
  const starts = isBlank(story) && Object.keys(scenes).length > 0;
  if (starts) story.start = Object.keys(scenes)[0];
  const entries = starts ? [] : Object.entries(story.scenes);
  let after = entries.length;
  for (const [id, scene] of Object.entries(scenes)) {
    const at = entries.findIndex(([one]) => one === id);
    if (at >= 0) {
      file = entries[at][1].file;
      entries[at] = [id, { ...scene, file }];
      after = at + 1;
    } else entries.splice(after++, 0, [id, { ...scene, file }]);
  }
  const { people, values, words, wanted, ...details } = settings;
  Object.assign(story, details, { scenes: Object.fromEntries(entries) });
  Object.assign(story.people, people);
  Object.assign(story.values, values);
  if (Object.keys(words).length) story.words = { ...story.words, ...words };
  if (Object.keys(wanted).length) story.wanted = { ...story.wanted, ...wanted };
}
