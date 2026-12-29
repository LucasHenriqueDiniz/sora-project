// Works on a story from the command line. Run `node sora.ts` to see what it does.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { toMake } from "./core/art.ts";
import { writeBrief, writeGameBrief, writeMap } from "./core/brief.ts";
import { withBrowser, type Page, type Size } from "./core/browser.ts";
import { check } from "./core/check.ts";
import { loadProject, saveProject, writeSafely } from "./core/disk.ts";
import { explore } from "./core/explore.ts";
import { buildGame, gameName, type At } from "./core/export.ts";
import { MOODS } from "./core/moods.ts";
import { artPage, flowPage } from "./core/pages.ts";
import { FOLDERS, blankStory, stepAt, writeProject, type Project } from "./core/project.ts";
import { suggest } from "./core/script.ts";
import { readValue, tell } from "./core/tell.ts";

const HELP = `node sora.ts <command> [story folder]

The folder can be left out when stories/ has only one story.

  edit                       Opens the editor in the browser, with the stories in stories/
  check                      What is wrong, with the file and the line, and what is still to make
  map                        The scenes and where each one goes
  routes                     Every ending, and one way to each
  play [--pick 1,2,fish=3] [--from scene, or 01-morning:12] [--set money=100]
                             Plays without a screen and writes what the player reads.
                             --pick is what they do, in order: the number of a choice, late when
                             nobody picks in time, name=June for a question, fish=3 for a game
  flow [--lines] [--scene a,b] [--png file.png]
                             Draws the scenes and where they go. --lines has all that is said.
                             Without --png, it is a page in out/
  art [--png file.png]       Shows the pictures there are, with their names, in the same way
  photo [--from scene, or 01-morning:12] [--phone] [--set money=100] [--png file.png]
                             Takes a picture of the real game at one line
  brief [--game fishing]     All an AI that cannot open the folder needs, in one text to paste.
                             --game is for the one that will make that minigame
  format                     Rewrites the scripts in the standard layout
  new <folder> <title>       Starts a story
  export [--out file.html]   Puts the whole game in one file, to open or send to someone
  faces <person>             Takes a picture of each feeling of someone in 3D, for phones
  pack                       Puts the story into the engine, ready to run or build
`;

const root = import.meta.dirname;
const OPTIONS = {
  pick: { type: "string" },
  from: { type: "string" },
  set: { type: "string", multiple: true },
  scene: { type: "string" },
  lines: { type: "boolean" },
  phone: { type: "boolean" },
  game: { type: "string" },
  png: { type: "string" },
  out: { type: "string" },
  help: { type: "boolean", short: "h" },
} as const;

type Options = ReturnType<typeof parseArgs<{ options: typeof OPTIONS; allowPositionals: true }>>["values"];
let options: Options = {};
let words: string[] = [];

/** A story, by the name of its folder in stories/ or by its path. */
function findStory(asked = words[0] ?? process.env.SORA_STORY): string {
  if (asked) {
    const folder = [path.resolve(asked), path.join(root, "stories", asked)].find((one) => fs.existsSync(path.join(one, "story.json")));
    if (!folder) throw new Error(`There is no story.json in ${asked}.`);
    return folder;
  }
  const stories = path.join(root, "stories");
  const all = fs.existsSync(stories) ? fs.readdirSync(stories).filter((name) => fs.existsSync(path.join(stories, name, "story.json"))) : [];
  if (all.length !== 1) throw new Error(all.length ? `Say which story, at the end: ${all.join(", ")}` : "There is no story in stories/ yet. Start one: node sora.ts new stories/my-story My story");
  return path.join(stories, all[0]);
}

/** The path as the person would type it, so an editor or a terminal can open it. */
const shown = (file: string) => path.relative(process.cwd(), file).split(path.sep).join("/") || ".";
const count = (number: number, what: string) => `${number} ${what}${number === 1 ? "" : "s"}`;

/** Where `--from` points: a scene, or a line of a script. */
function findLine(project: Project): { scene: string; step: number } {
  const { story } = project;
  const [from, line] = options.from?.split(":") ?? [];
  const at = line ? stepAt(project, from.replace(/\.vn$/, ""), Number(line)) : { scene: from ?? story.start, step: 0 };
  if (!at || !story.scenes[at.scene]) throw new Error(`There is no scene at ${options.from}. ${suggest(from, Object.keys(story.scenes))}`);
  return at;
}

function givenValues({ story }: Project) {
  return Object.fromEntries(
    (options.set ?? []).map((pair) => {
      const [name, ...value] = pair.split("=");
      if (!value.length) throw new Error(`Write it as --set ${name}=100`);
      if (!Object.hasOwn(story.values, name)) throw new Error(`There is no value called ${name}. ${suggest(name, Object.keys(story.values))}`);
      return [name, readValue(value.join("="))];
    })
  );
}

const commands: Record<string, () => void | Promise<void>> = {
  edit() {
    const editor = path.join(root, "editor");
    for (const folder of [path.join(root, "engine"), editor]) {
      if (fs.existsSync(path.join(folder, "node_modules"))) continue;
      console.log(`Getting the packages of ${path.basename(folder)}/. Only the first time.`);
      if (spawnSync("npm ci --no-audit --no-fund", { cwd: folder, shell: true, stdio: "inherit" }).status) throw new Error(`The packages of ${path.basename(folder)}/ did not come. Try again with npm install inside it.`);
    }
    playerFile("player.json");
    process.exitCode = spawnSync("npx vite --open", { cwd: editor, shell: true, stdio: "inherit" }).status ?? 0;
  },

  check() {
    const folder = findStory();
    const project = loadProject(folder);
    const problems = check(project);
    // The same thing in many places is one thing to fix.
    const groups = Object.values(Object.groupBy(problems, ({ level, message }) => `${level} ${message}`)).map((group) => group!);
    for (const [{ file, line, level, message }, ...others] of groups) {
      console.log(`${shown(path.join(folder, file))}:${line}  ${level}  ${message}`);
      if (others.length) console.log(`    and in ${others.slice(0, 8).map((one) => `${one.file.replace("scenes/", "")}:${one.line}`).join(", ")}${others.length > 8 ? `, and ${others.length - 8} more` : ""}`);
    }
    const errors = problems.filter((problem) => problem.level === "error").length;
    const scenes = Object.values(project.story.scenes);
    const lines = scenes.flatMap((scene) => scene.steps).filter((step) => step.do === "say").length;
    const missing = toMake(project).map((piece) => piece.path);
    if (missing.length) console.log(`To make: ${missing.join(", ")}`);
    console.log(`${count(scenes.length, "scene")}, ${count(lines, "line")}. ${count(errors, "error")}, ${count(problems.length - errors, "warning")}.`);
    if (errors) process.exitCode = 1;
  },

  map() {
    console.log(writeMap(loadProject(findStory()).story));
  },

  routes() {
    const { story } = loadProject(findStory());
    const routes = explore(story);
    for (const { title, scene, picks, kept } of routes.endings) {
      const again = Object.entries(kept).map(([name, value]) => ` --set ${name}=${value}`).join("");
      console.log(`${title} (${scene})  ${picks.length ? `--pick ${picks.join(",")}` : "with no choices"}${again}${again ? "  after an earlier ending" : ""}`);
    }
    for (const scene of routes.loose) console.log(`The story stops in ${scene} with no ending.`);
    const never = Object.keys(story.scenes).filter((id) => !routes.scenes.has(id));
    if (never.length) console.log(`Nobody can reach: ${never.join(", ")}`);
    if (!routes.complete) console.log("The story has too many paths to try them all, so this list may be short.");
    if (routes.loose.length || !routes.endings.length) process.exitCode = 1;
  },

  play() {
    const project = loadProject(findStory());
    const told = tell(project.story, { ...findLine(project), values: givenValues(project), picks: (options.pick ?? "").split(",").filter(Boolean) });
    console.log(told.join("\n").trimStart());
  },

  async flow() {
    const folder = findStory();
    const project = loadProject(folder);
    const scenes = options.scene?.split(",");
    const wrong = scenes?.find((id) => !project.story.scenes[id]);
    if (wrong) throw new Error(`There is no scene called ${wrong}. ${suggest(wrong, Object.keys(project.story.scenes))}`);
    const { html, width, cuts } = flowPage(project, { link: linkTo(folder), lines: options.lines, scenes });
    await show(`${path.basename(folder)}-flow`, html, width, cuts);
  },

  async art() {
    const folder = findStory();
    await show(`${path.basename(folder)}-art`, artPage(loadProject(folder), linkTo(folder)), 1360);
  },

  async photo() {
    const folder = findStory();
    const project = loadProject(folder);
    const game = await makeGame(folder, project, { ...findLine(project), values: givenValues(project) });
    const png = path.resolve(options.png ?? path.join(root, "out", `${path.basename(folder)}-photo.png`));
    await look(game, options.phone ? { width: 390, height: 844, scale: 2 } : { width: 1280, height: 720 }, async (page) => {
      await settle(page);
      writeSafely(png, await page.picture());
    });
    console.log(png);
  },

  brief() {
    const project = loadProject(findStory());
    console.log(options.game ? writeGameBrief(project, options.game) : writeBrief(project, fs.readFileSync(path.join(root, "docs", "SCRIPT.md"), "utf8")));
  },

  format() {
    const folder = findStory();
    const { story, problems } = loadProject(folder);
    if (problems.some((problem) => problem.level === "error")) throw new Error("Fix what `check` shows first. Formatting now could lose text.");
    saveProject(folder, story);
    console.log("Done.");
  },

  new() {
    const [target, ...rest] = words;
    const title = rest.join(" ");
    if (!target || !title) throw new Error("Say the folder and the title: node sora.ts new stories/my-story My story");
    const folder = path.resolve(target);
    if (fs.existsSync(folder) && fs.readdirSync(folder).length) throw new Error(`${target} is not empty.`);
    for (const [file, text] of Object.entries(writeProject(blankStory(title)))) writeSafely(path.join(folder, file), text);
    for (const name of Object.keys(FOLDERS)) fs.mkdirSync(path.join(folder, name), { recursive: true });
    console.log(shown(folder));
  },

  async export() {
    const folder = findStory();
    const project = loadProject(folder);
    if (check(project).some((problem) => problem.level === "error")) throw new Error("The story has errors. See them with: node sora.ts check");
    const game = await makeGame(folder, project);
    const output = path.resolve(options.out ?? path.join(root, "out", gameName(project.story.title)));
    writeSafely(output, game);
    console.log(`${output}  ${(game.length / 1e6).toFixed(1)} MB`);
  },

  async faces() {
    const [who, asked] = words;
    const folder = findStory(asked);
    const { library } = loadProject(folder);
    const model = library.models[who];
    if (!model) throw new Error(who ? `${who} has no 3D body: people/${who}/model.vrm. ${suggest(who, Object.keys(library.models))}` : "Say who: node sora.ts faces rin");
    const script = playerFile("body.js");
    const html = `<!doctype html><meta charset="utf-8"><script src="${pathToFileURL(script).href}"></script><script>const body=soraBody(${JSON.stringify(linkTo(folder)(model))});body.catch(()=>{})</script>`;
    await look(html, { width: 900, height: 1300 }, async (page) => {
      for (const mood of Object.keys(MOODS)) {
        for (const part of [undefined, "talk", "blink"]) {
          const data = await page.run<string>(`body.then((one)=>one.photograph(${JSON.stringify(mood)},${JSON.stringify(part)}))`);
          writeSafely(path.join(folder, "people", who, `${mood}${part ? `-${part}` : ""}.webp`), Buffer.from(data.split(",")[1], "base64"));
        }
        console.log(`people/${who}/${mood}.webp`);
      }
    });
  },

  async pack() {
    const { pack } = await import("./core/pack.ts");
    console.log(pack(findStory(), path.join(root, "engine", "story")));
  },
};

/** The address of a file of the story, for a page on this computer. */
const linkTo = (folder: string) => (file: string) => pathToFileURL(path.join(folder, file)).href;

/** Longer than this and an AI sees the picture too small to read it. */
const TALL = 1500;

/** Opens a page out of sight, from a file of its own, so two commands at the same time never see each other's. */
async function look(html: string, size: Size, use: (page: Page) => Promise<void>) {
  const file = path.join(root, "out", `page-${process.pid}.html`);
  writeSafely(file, html);
  try {
    await withBrowser(async (open) => use(await open(pathToFileURL(file).href, size)));
  } finally {
    fs.rmSync(file, { force: true });
  }
}

/** Leaves a page to be opened, or pictures of it with `--png`: more than one when it is long. */
async function show(name: string, html: string, width: number, cuts: number[] = []) {
  if (!options.png) {
    const file = path.join(root, "out", `${name}.html`);
    writeSafely(file, html);
    return console.log(file);
  }
  const png = path.resolve(options.png);
  await look(html, { width, height: 900 }, async (page) => {
    await page.until("[...document.images].every((image) => image.complete)", "The pictures");
    const height = await page.run<number>("document.documentElement.scrollHeight");
    const parts: { from: number; to: number }[] = [];
    for (let from = 0; from < height; ) {
      const clean = cuts.filter((cut) => cut > from + 200 && cut <= from + TALL).pop();
      const end = clean ?? from + TALL;
      const to = height - end < 120 ? height : end;
      parts.push({ from, to });
      // What had to be cut in the middle starts the next picture with its last words again.
      from = clean || to === height ? to : to - 60;
    }
    for (const [index, { from, to }] of parts.entries()) {
      const one = parts.length > 1 ? png.replace(/(\.png)?$/i, `-${index + 1}.png`) : png;
      writeSafely(one, await page.picture({ x: 0, y: from, width, height: to - from }));
      console.log(one);
    }
  });
}

/** Everything is in its place: letters, pictures, and what fades in. */
async function settle(page: Page) {
  await page.until(`document.querySelector('[aria-label]') && document.fonts.status === "loaded" && [...document.images].every((image) => image.complete)`, "The game");
  await page.run("new Promise((resolve) => setTimeout(resolve, 1100))");
}

/** The engine, built for the browser. It is made again when its code is newer. */
function playerFile(name: string): string {
  const folder = path.join(root, "editor", "public", "player");
  const stamp = path.join(folder, "player.json");
  const engine = path.join(root, "engine");
  const newest = (file: string): number => {
    const stat = fs.statSync(file, { throwIfNoEntry: false });
    if (!stat) return 0;
    return stat.isDirectory() ? Math.max(0, ...fs.readdirSync(file).map((one) => newest(path.join(file, one)))) : stat.mtimeMs;
  };
  const code = Math.max(...["App.tsx", "app.json", "metro.config.js", "package.json", "assets", "body", "components", "constants", "lib"].map((one) => newest(path.join(engine, one))), newest(path.join(root, "core")));
  const old = () => newest(stamp) < code;
  if (old()) {
    if (!fs.existsSync(path.join(engine, "node_modules"))) throw new Error("The engine is not installed yet. Run npm install inside engine/ once.");
    alone(() => {
      if (!old()) return;
      console.error("Building the engine. This takes a few minutes the first time.");
      const built = spawnSync("node scripts/build-player.mjs", { cwd: path.join(root, "editor"), shell: true, stdio: ["ignore", "ignore", "inherit"] });
      if (built.status) throw new Error("The engine could not be built. See why with npm run build:player inside editor/.");
    });
  }
  return path.join(folder, name);
}

/** Two commands at the same time would build the engine over each other. The second one waits here. */
function alone(work: () => void) {
  const lock = path.join(root, "out", "building.lock");
  fs.mkdirSync(path.dirname(lock), { recursive: true });
  for (;;) {
    try {
      fs.writeFileSync(lock, String(process.pid), { flag: "wx" });
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    try {
      if (Date.now() - fs.statSync(lock).mtimeMs > 20 * 60_000) throw new Error("Nothing takes this long.");
      process.kill(Number(fs.readFileSync(lock, "utf8")), 0);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300);
    } catch {
      // Whoever had it is gone.
      fs.rmSync(lock, { force: true });
    }
  }
  try {
    work();
  } finally {
    fs.rmSync(lock, { force: true });
  }
}

const makeGame = (folder: string, project: Project, at?: At) =>
  buildGame(
    project,
    async (address) => fs.readFileSync(playerFile(address.replace(/^\/player\//, ""))),
    async (file) => fs.readFileSync(path.join(folder, file)),
    at
  );

try {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: OPTIONS });
  const [command, ...rest] = positionals;
  options = values;
  words = rest;
  if (!command || command === "help" || options.help) console.log(HELP);
  else if (!Object.hasOwn(commands, command)) throw new Error(`There is no ${command}. ${suggest(command, Object.keys(commands))}`);
  else await commands[command]();
} catch (error) {
  const { message, code } = error as Error & { code?: string };
  // What Node says about a wrong option is long, and mostly about something else.
  const option = code === "ERR_PARSE_ARGS_UNKNOWN_OPTION" && /'(--?[\w-]+)/.exec(message)?.[1];
  console.error(option ? `There is no ${option}. ${suggest(option, Object.keys(OPTIONS), "--")}` : message);
  process.exitCode = 1;
}
