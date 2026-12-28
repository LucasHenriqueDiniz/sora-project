import {
  MOVES,
  SPOTS,
  TRANSITIONS,
  type Choice,
  type Compare,
  type Condition,
  type Marks,
  type Move,
  type Problem,
  type Scene,
  type Spot,
  type Step,
  type Transition,
  type Value,
} from "./types.ts";

/** Reads and writes the script of a story. Writing what was read gives the same story back. */

export interface Script {
  scenes: Record<string, Scene>;
  marks: Record<string, Marks>;
  problems: Problem[];
}

const ID = "[A-Za-z][A-Za-z0-9_-]*";
const SCENE = new RegExp(`^==\\s*(${ID})(?:\\s+"(.*)")?\\s*(?:==)?$`);
const SPEAKER = new RegExp(`^([a-z][a-z0-9_-]*)(?:\\s+([a-z][a-z0-9_-]*))?:(?:\\s+(.*))?$`);
const TEST = new RegExp(`^(?:(not)\\s+)?(${ID})(?:\\s*(==|!=|>=|<=|>|<|=)\\s*(.+))?$`);

/** `cat_in_a_box` reads as "Cat in a box". */
export const humanize = (id: string) => {
  const words = id.replace(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** The commands, as they are written. The editor and the errors both show these. */
export const COMMANDS: Record<string, string> = {
  chapter: "@chapter Chapter 1: Morning",
  place: "@place street [fade | cut | black]",
  show: "@show rin [happy] [at left] [fade | bounce | shake | slide | cut]",
  hide: "@hide rin, or @hide all",
  music: "@music jazzy, or @music stop",
  sound: "@sound school-bell",
  voice: "@voice hello, right before the line it belongs to",
  shake: "@shake",
  flash: "@flash",
  set: "@set money +100, @set met_cat = true",
  notice: "@notice You got ¥100",
  later: "@later 3 cat_jumpscare",
  ending: '@ending "Good company" The text under the title.',
};

export function parseScript(text: string, file: string): Script {
  const scenes: Record<string, Scene> = {};
  const marks: Record<string, Marks> = {};
  const problems: Problem[] = [];
  const path = `scenes/${file}.vn`;

  let id = "";
  let scene: Scene | null = null;
  let mark: Marks | null = null;
  let choice: Choice | null = null;
  let voice: { name: string; line: number } | null = null;
  /** Notes above a scene belong to it. */
  let waiting: { step: Step; line: number }[] = [];

  text.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1;
    const fail = (message: string) => problems.push({ level: "error", message, file: path, line, scene: id || undefined });
    const content = raw.trim();
    if (!content) return;

    if (content.startsWith("//")) {
      const step: Step = { do: "note", text: content.slice(2).trim() };
      if (choice) choice.steps.push(step);
      else if (scene && mark && !scene.go && !scene.ending) add(step);
      else waiting.push({ step, line });
      return;
    }

    if (content.startsWith("==")) {
      const header = SCENE.exec(content);
      if (!header) return void fail('A scene starts like this: == morning_walk "Morning walk"');
      if (voice) loseVoice();
      id = header[1];
      if (scenes[id]) fail(`There are two scenes called ${id}. The second one hides the first.`);
      choice = null;
      scene = scenes[id] = { name: header[2] ?? humanize(id), file, steps: waiting.map((note) => note.step) };
      mark = marks[id] = { scene: line, steps: waiting.map((note) => note.line), choices: [], go: [] };
      waiting = [];
      return;
    }

    if (!scene || !mark) return void fail('This is outside any scene. Start one first: == morning_walk "Morning walk"');

    const { rest, condition, problem } = cutCondition(content);
    if (problem) return void fail(problem);
    const when = condition ? { if: condition } : {};

    if (rest.startsWith("*")) {
      const arrow = rest.lastIndexOf("->");
      const words = rest.slice(1, arrow < 0 ? undefined : arrow).trim();
      const to = arrow < 0 ? "" : rest.slice(arrow + 2).trim();
      // One that is not finished yet can still be read. check.ts asks for the rest.
      if (to && !isId(to)) fail("A choice says where it goes: * Help the cat -> help_cat");
      if (scene.go || scene.ending) return void fail("This scene already ends in another way. It can have choices, exits or an ending.");
      choice = { text: words, to: isId(to) ? to : "", steps: [], ...when };
      (scene.choices ??= []).push(choice);
      mark.choices.push(line);
      return;
    }

    if (rest.startsWith("->")) {
      const to = rest.slice(2).trim();
      if (!isId(to)) return void fail("An exit names a scene: -> school_gate");
      if (scene.choices || scene.ending) return void fail("This scene already ends in another way. It can have choices, exits or an ending.");
      (scene.go ??= []).push({ to, ...when });
      mark.go.push(line);
      return;
    }

    if (rest.startsWith("@")) return command(rest.slice(1), when);

    // A line someone says, or the narrator.
    if (choice) return void fail("Lines come before the choices. To say something after one, write it in the scene the choice goes to.");
    if (ended()) return;
    const spoken = rest.startsWith("\\") ? null : SPEAKER.exec(rest);
    const words = spoken ? spoken[3] ?? "" : rest.replace(/^\\/, "");
    add({
      do: "say",
      ...(spoken && { who: spoken[1] }),
      ...(spoken?.[2] && { face: spoken[2] }),
      text: words,
      ...(voice && { voice: voice.name }),
      ...when,
    });
    voice = null;

    function add(step: Step) {
      scene!.steps.push(step);
      mark!.steps.push(line);
    }

    function ended() {
      if (!scene!.go && !scene!.ending) return false;
      fail("The scene has already ended above. Move this up, or start a new scene.");
      return true;
    }

    function loseVoice() {
      problems.push({ level: "error", message: "This voice has no line after it.", file: path, line: voice!.line, scene: id });
      voice = null;
    }

    function command(body: string, when: { if?: Condition }) {
      const [name, ...words] = body.split(/\s+/);
      const all = body.slice(name.length).trim();
      const wrong = () => fail(`Write it like this: ${COMMANDS[name]}`);
      if (!(name in COMMANDS)) return void fail(`There is no @${name}. ${suggest(name, Object.keys(COMMANDS), "@")}`);

      if (choice && !["set", "notice", "sound", "later"].includes(name)) {
        return void fail(`@${name} does not go in a choice. Put it in the scene the choice goes to.`);
      }
      if (!choice && ended()) return;
      const put = (step: Step) => (choice ? void choice.steps.push({ ...step, ...when }) : add({ ...step, ...when }));

      switch (name) {
        case "chapter":
          if (!all) return wrong();
          scene!.chapter = all;
          return;
        case "place":
          if (!isId(words[0]) || words.length > 2 || (words[1] && !isOne(TRANSITIONS, words[1]))) return wrong();
          return put({ do: "place", place: words[0], ...(words[1] && { with: words[1] as Transition }) });
        case "show": {
          const [who, ...others] = words;
          if (!isId(who)) return wrong();
          const step: Step = { do: "show", who };
          const at = others.indexOf("at");
          if (at >= 0) {
            const spot = others[at + 1];
            if (!isOne(SPOTS, spot)) return void fail(`People stand at ${SPOTS.join(", ")}.`);
            step.at = spot as Spot;
            others.splice(at, 2);
          }
          if (others.length && isOne(MOVES, others[others.length - 1])) step.move = others.pop() as Move;
          if (others.length) step.face = others.shift();
          if (others.length) return wrong();
          return put(step);
        }
        case "hide":
          return isId(all) ? put({ do: "hide", who: all }) : wrong();
        case "music":
          return isId(all) ? put({ do: "music", name: all === "stop" ? "" : all }) : wrong();
        case "sound":
          return isId(all) ? put({ do: "sound", name: all }) : wrong();
        case "voice":
          if (!isId(all)) return wrong();
          if (voice) loseVoice();
          voice = { name: all, line };
          return;
        case "shake":
        case "flash":
          return all ? wrong() : put({ do: name });
        case "set": {
          const parts = new RegExp(`^(${ID})\\s*(=|\\+|-)\\s*(.+)$`).exec(all);
          if (!parts) return wrong();
          const value = readValue(parts[3]);
          if (parts[2] !== "=" && typeof value !== "number") return void fail("Only a number can be added or taken away.");
          return put({ do: "set", name: parts[1], how: parts[2] as "=" | "+" | "-", value });
        }
        case "notice":
          return put({ do: "notice", text: all });
        case "later":
          if (!/^\d+$/.test(words[0] ?? "") || !isId(words[1]) || words.length > 2) return wrong();
          return put({ do: "later", lines: Number(words[0]), scene: words[1] });
        case "ending": {
          const parts = /^"(.*?)"(?:\s+(.*))?$/.exec(all);
          if (!parts) return wrong();
          if (scene!.choices || scene!.go) return void fail("This scene already ends in another way. It can have choices, exits or an ending.");
          scene!.ending = { title: parts[1], ...(parts[2] && { text: parts[2] }) };
          return;
        }
      }
    }
  });

  if (voice) problems.push({ level: "error", message: "This voice has no line after it.", file: path, line: (voice as { line: number }).line, scene: id });
  return { scenes, marks, problems };
}

const isId = (text: string | undefined): text is string => text !== undefined && new RegExp(`^${ID}$`).test(text);
const isOne = (list: readonly string[], text: string | undefined) => text !== undefined && list.includes(text);

/** `... [if money >= 100 and met_cat]` at the end of a line. */
function cutCondition(text: string): { rest: string; condition?: Condition; problem?: string } {
  const found = /^(.*?)\s*\[if\s+([^\]]+)\]$/.exec(text);
  if (!found) return { rest: text };
  const condition = parseCondition(found[2]);
  return condition ? { rest: found[1], condition } : { rest: found[1], problem: "Write a condition like this: [if money >= 100 and not met_cat]" };
}

export function parseCondition(text: string): Condition | null {
  const tests: Condition = [];
  for (const part of text.split(/\s+and\s+/)) {
    const found = TEST.exec(part.trim());
    if (!found || (found[1] && found[3])) return null;
    const [, not, name, compare, value] = found;
    if (name === "not" || name === "or") return null;
    tests.push(compare ? { name, is: (compare === "=" ? "==" : compare) as Compare, value: readValue(value) } : { name, is: "==", value: !not });
  }
  return tests;
}

function readValue(text: string): Value {
  const word = text.trim();
  if (word === "true") return true;
  if (word === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(word)) return Number(word);
  return word.replace(/^"(.*)"$/, "$1");
}

const writeValue = (value: Value) => (typeof value === "string" ? `"${value}"` : String(value));

export function writeCondition(condition: Condition): string {
  return condition
    .map(({ name, is, value }) =>
      is === "==" && typeof value === "boolean" ? (value ? name : `not ${name}`) : `${name} ${is} ${writeValue(value)}`
    )
    .join(" and ");
}

export function writeStep(step: Step): string {
  const end = step.if?.length ? ` [if ${writeCondition(step.if)}]` : "";
  const words = (...parts: (string | undefined | false)[]) => parts.filter(Boolean).join(" ") + end;
  switch (step.do) {
    case "say": {
      const text = step.text.replace(/\s*\n\s*/g, " ").trim();
      if (step.who) return `${step.who}${step.face ? ` ${step.face}` : ""}: ${text}${end}`;
      // A backslash keeps the narrator from being read as something else.
      // Alone, it is a line still to be written.
      return (!text || /^(==|\/\/|->|[@*\\])/.test(text) || SPEAKER.test(text) ? "\\" : "") + text + end;
    }
    case "place":
      return words("@place", step.place, step.with);
    case "show":
      return words("@show", step.who, step.face, step.at && `at ${step.at}`, step.move);
    case "hide":
      return words("@hide", step.who);
    case "music":
      return words("@music", step.name || "stop");
    case "sound":
      return words("@sound", step.name);
    case "shake":
    case "flash":
      return words(`@${step.do}`);
    case "set":
      return words("@set", step.name, step.how === "=" ? `= ${writeValue(step.value)}` : `${step.how}${step.value}`);
    case "notice":
      return words("@notice", step.text);
    case "later":
      return words("@later", String(step.lines), step.scene);
    case "note":
      return `// ${step.text}`;
  }
}

export function writeScene(id: string, scene: Scene): string {
  const lines = [`== ${id}${scene.name === humanize(id) ? "" : ` "${scene.name}"`}`];
  if (scene.chapter) lines.push(`@chapter ${scene.chapter}`);

  let last: "say" | "stage" = "stage";
  for (const step of scene.steps) {
    const kind = step.do === "say" ? "say" : "stage";
    if (kind === "say" && last === "stage" && !lines.some((line) => !line)) lines.push("");
    last = kind;
    if (step.do === "say" && step.voice) lines.push(`@voice ${step.voice}`);
    lines.push(writeStep(step));
  }

  if (scene.choices?.length || scene.go?.length || scene.ending) lines.push("");
  for (const choice of scene.choices ?? []) {
    lines.push(`* ${choice.text} -> ${choice.to}${choice.if?.length ? ` [if ${writeCondition(choice.if)}]` : ""}`);
    for (const step of choice.steps) lines.push(`    ${writeStep(step)}`);
  }
  for (const go of scene.go ?? []) lines.push(`-> ${go.to}${go.if?.length ? ` [if ${writeCondition(go.if)}]` : ""}`);
  if (scene.ending) lines.push(`@ending "${scene.ending.title}"${scene.ending.text ? ` ${scene.ending.text.replace(/\s*\n\s*/g, " ")}` : ""}`);
  return lines.join("\n") + "\n";
}

export function writeScript(scenes: Record<string, Scene>): string {
  return Object.entries(scenes)
    .map(([id, scene]) => writeScene(id, scene))
    .join("\n");
}

/** "Did you mean ...?", or the names there are. */
export function suggest(wrong: string, names: string[], before = ""): string {
  const near = names
    .map((name) => ({ name, far: distance(wrong.toLowerCase(), name.toLowerCase()) }))
    .sort((a, b) => a.far - b.far)[0];
  if (near && near.far <= Math.max(2, Math.floor(wrong.length / 3))) return `Did you mean ${before}${near.name}?`;
  if (!names.length) return "There are none yet.";
  return `There is: ${names.slice(0, 12).map((name) => before + name).join(", ")}${names.length > 12 ? "..." : "."}`;
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
