import {
  LIGHTS,
  MOVES,
  SPOTS,
  TRANSITIONS,
  WEATHERS,
  type Choice,
  type Compare,
  type Condition,
  type Light,
  type Marks,
  type Move,
  type Problem,
  type Scene,
  type Spot,
  type Step,
  type Transition,
  type Value,
  type Weather,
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
/** A point on the picture, at the end of a choice, and who is there: `School at 30,40 with rin`. */
const POINT = /^(?:(.*?)\s+)?at\s+(\d{1,3}(?:\.\d+)?)\s*,\s*(\d{1,3}(?:\.\d+)?)(?:\s+with\s+(.+))?$/;
/** An exit, and how long the player has before it: `-> caught after 6s`. */
const EXIT = /^->\s*(.*?)(?:\s+after\s+(\d+(?:\.\d+)?)\s*(?:s|seconds?)?)?$/;
const OPTION = /([A-Za-z][\w-]*)=("[^"]*"|\S+)/g;
const TEST = new RegExp(`^(?:(not)\\s+)?(${ID})(?:\\s*(==|!=|>=|<=|>|<|=)\\s*(.+))?$`);

/** `cat_in_a_box` reads as "Cat in a box". */
export const humanize = (id: string) => {
  const words = id.replace(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** "A cat in a box!" as a name for a scene or a file: `a_cat_in_a_box`. */
export function slug(text: string, join = "_") {
  const words = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, join)
    .replace(new RegExp(`^${join}+|${join}+$`, "g"), "");
  return isId(words) ? words : words ? `n${join}${words}` : "";
}

/** The commands, as they are written. The editor and the errors both show these. */
export const COMMANDS: Record<string, string> = {
  chapter: "@chapter Chapter 1: Morning",
  timeline: "@timeline Past, or @timeline end",
  place: "@place street [at night] [with rain] [fade | cut | black]",
  show: "@show rin [happy] [at left] [bounce]",
  hide: "@hide rin, or @hide all",
  zoom: "@zoom rin, or @zoom out",
  music: "@music jazzy [loop], or @music stop",
  sound: "@sound school-bell",
  voice: "@voice hello, right before the line it belongs to",
  shake: "@shake",
  flash: "@flash",
  chat: "@chat rin [on computer], or @chat end",
  play: "@play fishing fish, where fish is the value that gets the result",
  ask: "@ask player_name What is your name?",
  set: "@set money +100, @set met_cat = true",
  notice: "@notice You got ¥100",
  later: "@later 3 cat_jumpscare, or @later stop cat_jumpscare",
  ending: '@ending "Good company" The text under the title.',
};

/** What other tools call the same things, and how each one is written here. */
const ELSEWHERE: [names: string, here: string][] = [
  ["bg background backdrop scene location cg", COMMANDS.place],
  ["light weather time night rain snow", COMMANDS.place],
  ["char character sprite enter actor pose face", COMMANDS.show],
  ["camera focus closeup pan", COMMANDS.zoom],
  ["exit leave remove", COMMANDS.hide],
  ["bgm song play track ambience ambient", COMMANDS.music],
  ["sfx se audio", COMMANDS.sound],
  ["phone sms text texting messages dm", COMMANDS.chat],
  ["game minigame launch run", COMMANDS.play],
  ["video movie film cutscene opening", "@play opening, with the video in videos/opening.mp4"],
  ["input prompt name", COMMANDS.ask],
  ["toast popup notify message alert", COMMANDS.notice],
  ["var let variable flag add", COMMANDS.set],
  ["after", COMMANDS.later],
  ["timer timeout countdown timed", "-> caught after 6s, under the choices of the scene"],
  ["date day calendar", '@set day +1, where day has "show": "date" in story.json'],
  ["glossary term tip word", '"words": { "VRM": "What it means" }, in story.json'],
  ["end finish", COMMANDS.ending],
  ["label", '== morning_walk "Morning walk"'],
  ["jump goto go next call", "-> school_gate"],
  ["choice option menu button", "* Help the cat -> help_cat"],
  ["map travel hotspot point", "* School at 30,40 -> school_gate. A choice with a point goes on the picture of the place"],
  ["say narrator text", "rin happy: Hello. The narrator needs no name."],
  ["if", "[if money >= 100], at the end of a line, a choice or an exit"],
];
const elsewhere = (name: string) => ELSEWHERE.find(([names]) => names.split(" ").includes(name.toLowerCase()))?.[1];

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
  /** Notes after the end of a scene. They are about the next one, unless this one goes on. */
  let waiting: { text: string; line: number }[] = [];
  /** It goes on from one scene of the file to the next. */
  let timeline: string | undefined;

  text.replace(/^\uFEFF/, "").split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1;
    const fail = (message: string) => problems.push({ level: "error", message, file: path, line, scene: id || undefined });
    const content = raw.trim();
    if (!content) return;

    if (content.startsWith("//")) {
      const text = content.slice(2).trim();
      if (choice && /^\s/.test(raw)) choice.steps.push({ do: "note", text });
      else if (scene && !choice && !over(scene)) add({ do: "note", text });
      else waiting.push({ text, line });
      return;
    }

    if (content.startsWith("==")) {
      const found = SCENE.exec(content);
      const header = found && isId(found[1]) ? found : null;
      const title = header ? header[2] : content.replace(/^[=\s]+|[=\s]+$/g, "").replaceAll('"', "");
      if (voice) loseVoice();
      // A name that does not work still opens its scene, so what is under it does not become a mistake too.
      id = header?.[1] ?? (slug(title) || `scene_${line}`);
      if (!header) fail(`A scene has a name of plain letters, and a title when it needs one: == ${title ? id : "morning_walk"} "${title || "Morning walk"}"`);
      if (scenes[id]) fail(`There are two scenes called ${id}. The second one hides the first.`);
      choice = null;
      scene = scenes[id] = { name: title || humanize(id), file, ...(waiting.length && { above: waiting.map((note) => note.text) }), ...(timeline && { timeline }), steps: [] };
      mark = marks[id] = { scene: line, steps: [], choices: [], go: [] };
      waiting = [];
      return;
    }

    if (!scene || !mark) return void fail('This is outside any scene. Start one first: == morning_walk "Morning walk"');
    for (const note of waiting.splice(0)) {
      if (choice) choice.steps.push({ do: "note", text: note.text });
      else add({ do: "note", text: note.text }, note.line);
    }

    const { rest, condition, problem } = cutCondition(content);
    if (problem) return void fail(problem);
    const when = condition ? { if: condition } : {};

    if (isChoice(rest)) {
      const arrow = rest.lastIndexOf("->");
      const words = rest.slice(1, arrow < 0 ? undefined : arrow).trim();
      const to = arrow < 0 ? "" : rest.slice(arrow + 2).trim();
      // One that is not finished yet can still be read. check.ts asks for the rest.
      if (to && !isId(to)) fail(`A choice goes to the name of a scene: * ${words} -> ${slug(to) || "help_cat"}`);
      if (scene.go || scene.ending) return void fail("This scene already ends in another way. It can have choices, exits or an ending.");
      const point = POINT.exec(words);
      const spot = point && { x: Number(point[2]), y: Number(point[3]) };
      const there = point?.[4]?.split(/\s*,\s*|\s+and\s+|\s+/);
      if (there?.some((who) => !isId(who))) fail(`Say who is there with the names from "people": * ${point![1] ?? "Beach"} at ${point![2]},${point![3]} with rin -> ${to || "beach"}`);
      if (spot && (spot.x > 100 || spot.y > 100)) fail("A point is in percent of the picture, from the left and from the top: 0,0 is one corner and 100,100 the other.");
      choice = { text: point ? point[1] ?? "" : words, to: isId(to) ? to : "", ...(spot && { spot: { ...spot, ...(there && { who: there.filter(isId) }) } }), steps: [], ...when };
      (scene.choices ??= []).push(choice);
      mark.choices.push(line);
      return;
    }

    if (rest.startsWith("->")) {
      const [, to, seconds] = EXIT.exec(rest)!;
      if (!isId(to)) return void fail(`An exit goes to the name of a scene: -> ${slug(to) || "school_gate"}${seconds ? ` after ${seconds}s` : ""}`);
      if (seconds) {
        if (!scene.choices) return void fail("This is for when nobody picks in time, so it goes under the choices.");
        if (scene.late) return void fail("There is already a time to choose above. A scene has only one.");
        scene.late = { to, seconds: Number(seconds), ...when };
        mark.go.push(line);
        choice = null;
        return;
      }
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

    function add(step: Step, at = line) {
      scene!.steps.push(step);
      mark!.steps.push(at);
    }

    function ended() {
      if (!over(scene!)) return false;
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
      if (!Object.hasOwn(COMMANDS, name)) {
        const here = elsewhere(name);
        return void fail(`There is no @${name}. ${here ? `Write it like this: ${here}` : suggest(name, Object.keys(COMMANDS), "@")}`);
      }

      if (choice && !["set", "notice", "sound", "later"].includes(name)) {
        return void fail(`@${name} does not go in a choice. Put it in the scene the choice goes to.`);
      }
      if (!choice && ended()) return;
      if (when.if && name === "voice") return void fail("A voice has no condition of its own. Put it on the line the voice belongs to.");
      if (when.if && ["chapter", "timeline", "ending"].includes(name)) return void fail(`@${name} has no condition. Put it on what leads to this scene: -> ${id} [if money >= 100]`);
      const put = (step: Step) => (choice ? void choice.steps.push({ ...step, ...when }) : add({ ...step, ...when }));

      switch (name) {
        case "chapter":
          if (!all) return wrong();
          scene!.chapter = all;
          return;
        case "timeline":
          if (!all) return wrong();
          timeline = all === "end" ? undefined : all;
          if (timeline) scene!.timeline = timeline;
          else delete scene!.timeline;
          return;
        case "place": {
          const [place, ...others] = words;
          if (!isId(place)) return wrong();
          const light = take(others, "at");
          const weather = take(others, "with");
          if (light !== undefined && !isOne(LIGHTS, light)) return void fail(`The light can be at ${LIGHTS.join(", ")}. The light of the picture itself needs nothing.`);
          if (weather !== undefined && !isOne(WEATHERS, weather)) return void fail(`The weather can be with ${WEATHERS.join(", ")}.`);
          const how = others.shift();
          if (others.length || (how && !isOne(TRANSITIONS, how))) return wrong();
          return put({ do: "place", place, ...(light && { light: light as Light }), ...(weather && { weather: weather as Weather }), ...(how && { how: how as Transition }) });
        }
        case "show": {
          const [who, ...others] = words;
          if (!isId(who)) return wrong();
          const step: Step = { do: "show", who };
          const spot = take(others, "at");
          if (spot !== undefined) {
            if (!isOne(SPOTS, spot)) return void fail(`People stand at ${SPOTS.join(", ")}.`);
            step.at = spot as Spot;
          }
          if (others.length && isOne(MOVES, others[others.length - 1])) step.move = others.pop() as Move;
          if (others.length) step.face = others.shift();
          if (others.length || (step.face && !isId(step.face))) return wrong();
          return put(step);
        }
        case "hide":
          return isId(all) ? put({ do: "hide", who: all }) : wrong();
        case "zoom":
          return isId(all) ? put({ do: "zoom", who: all === "out" ? "" : all }) : wrong();
        case "chat": {
          const [, talk, on] = /^(.+?)(?:\s+on\s+(phone|computer))?$/.exec(all) ?? [];
          if (!talk) return wrong();
          return put({ do: "chat", name: talk === "end" ? "" : talk, ...(on === "computer" && { on }) });
        }
        case "play": {
          const options = Object.fromEntries([...all.matchAll(OPTION)].map(([, key, value]) => [key, readValue(value)]));
          const [game, value, ...others] = all.replace(OPTION, "").trim().split(/\s+/);
          if (!isId(game) || (value && !isId(value)) || others.length) return wrong();
          return put({ do: "play", game, ...(value && { value }), ...(Object.keys(options).length && { options }) });
        }
        case "ask": {
          const [, value, question] = new RegExp(`^(${ID})\\s+(.+)$`).exec(all) ?? [];
          return value ? put({ do: "ask", name: value, text: question }) : wrong();
        }
        case "music":
          if (!isId(words[0]) || words.length > 2 || (words[1] && (words[1] !== "loop" || words[0] === "stop"))) return wrong();
          return put({ do: "music", name: words[0] === "stop" ? "" : words[0], ...(words[1] && { loop: true }) });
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
          if (!/^(\d+|stop)$/.test(words[0] ?? "") || !isId(words[1]) || words.length > 2) return wrong();
          return put({ do: "later", ...(words[0] !== "stop" && { lines: Number(words[0]) }), scene: words[1] });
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
  if (waiting.length && scenes[id]) scenes[id].below = waiting.map((note) => note.text);
  return { scenes, marks, problems };
}

/** Nothing else comes after this but more ways out. */
const over = (scene: Scene) => Boolean(scene.go || scene.late || scene.ending);

/** `*sigh*` is a line that opens in italics. Anything else with a * in front is a choice. */
const isChoice = (text: string) => text.startsWith("*") && (!/^(\*{1,2})[^\s*][^*]*\1/.test(text) || text.includes("->"));

/** Takes `at left` out of a list of words and gives back `left`. */
function take(words: string[], mark: string): string | undefined {
  const at = words.indexOf(mark);
  return at < 0 ? undefined : words.splice(at, 2)[1] ?? "";
}

/** The words every object of JavaScript already has, such as `constructor`, would be found where nobody put them. */
const isId = (text: string | undefined): text is string => text !== undefined && new RegExp(`^${ID}$`).test(text) && !(text in {});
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
/** A plain word needs no quotes in the options of a game. */
const writeOption = ([key, value]: [string, Value]) => `${key}=${typeof value === "string" && /^\S+$/.test(value) && readValue(value) === value ? value : writeValue(value)}`;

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
      return (!text || /^(==|\/\/|->|[@\\])/.test(text) || isChoice(text) || SPEAKER.test(text) ? "\\" : "") + text + end;
    }
    case "place":
      return words("@place", step.place, step.light && `at ${step.light}`, step.weather && `with ${step.weather}`, step.how);
    case "show":
      return words("@show", step.who, step.face, step.at && `at ${step.at}`, step.move);
    case "hide":
      return words("@hide", step.who);
    case "zoom":
      return words("@zoom", step.who || "out");
    case "chat":
      return words("@chat", step.name || "end", step.on && `on ${step.on}`);
    case "play":
      return words("@play", step.game, step.value, ...Object.entries(step.options ?? {}).map(writeOption));
    case "ask":
      return words("@ask", step.name, step.text);
    case "music":
      return words("@music", step.name || "stop", step.loop && "loop");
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
      return words("@later", String(step.lines ?? "stop"), step.scene);
    case "note":
      return writeNote(step.text);
  }
}

const writeNote = (text: string) => `// ${text}`.trimEnd();

/** `before` is the timeline of the scene above it in the file, which goes on by itself. */
export function writeScene(id: string, scene: Scene, before?: string): string {
  const above = (scene.above ?? []).map((note) => `${writeNote(note)}\n`).join("");
  const lines = [`== ${id}${scene.name === humanize(id) ? "" : ` "${scene.name}"`}`];
  if (scene.timeline !== before) lines.push(`@timeline ${scene.timeline ?? "end"}`);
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
    const spot = choice.spot ? ` at ${choice.spot.x},${choice.spot.y}${choice.spot.who?.length ? ` with ${choice.spot.who.join(", ")}` : ""}` : "";
    lines.push(`* ${choice.text}${spot} -> ${choice.to}${choice.if?.length ? ` [if ${writeCondition(choice.if)}]` : ""}`);
    for (const step of choice.steps) lines.push(`    ${writeStep(step)}`);
  }
  for (const go of [...(scene.late ? [scene.late] : []), ...(scene.go ?? [])]) {
    lines.push(`-> ${go.to}${"seconds" in go ? ` after ${go.seconds}s` : ""}${go.if?.length ? ` [if ${writeCondition(go.if)}]` : ""}`);
  }
  if (scene.ending) lines.push(`@ending "${scene.ending.title}"${scene.ending.text ? ` ${scene.ending.text.replace(/\s*\n\s*/g, " ")}` : ""}`);
  if (scene.below?.length) lines.push("", ...scene.below.map(writeNote));
  return above + lines.join("\n") + "\n";
}

export function writeScript(scenes: Record<string, Scene>): string {
  let before: string | undefined;
  return Object.entries(scenes)
    .map(([id, scene]) => {
      const text = writeScene(id, scene, before);
      before = scene.timeline;
      return text;
    })
    .join("\n");
}

/** A name so close to this one that this one is most likely a typo. */
export function near(wrong: string, names: string[]): string | undefined {
  return names.find((name) => name !== wrong && distance(wrong.toLowerCase(), name.toLowerCase()) <= (wrong.length < 6 ? 1 : 2));
}

/** "Did you mean ...?", or the names there are. */
export function suggest(wrong: string, names: string[], before = ""): string {
  const closest = names
    .map((name) => ({ name, far: distance(wrong.toLowerCase(), name.toLowerCase()) }))
    .sort((a, b) => a.far - b.far)[0];
  if (closest && closest.far <= Math.max(2, Math.floor(wrong.length / 3))) return `Did you mean ${before}${closest.name}?`;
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
