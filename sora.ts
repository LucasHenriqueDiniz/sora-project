// Works on a story from the command line. Run `node sora.ts` to see what it does.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { writeBoard } from "./core/board.ts";
import { check, exits } from "./core/check.ts";
import { loadProject, saveProject, writeSafely } from "./core/disk.ts";
import { explore } from "./core/explore.ts";
import { blankStory, stepAt, writeProject } from "./core/project.ts";
import { advance, choose, currentLine, fill, openChoices, start } from "./core/run.ts";
import { suggest } from "./core/script.ts";
import type { Progress, Value } from "./core/types.ts";

const HELP = `node sora.ts <command> [story folder]

The folder can be left out when stories/ has only one story.

  check                      What is wrong, with the file and the line
  routes                     Every ending and the choices that lead to it
  map                        The scenes and where each one goes
  play [--pick 1,2] [--from scene, or 01-morning:12] [--set money=100]
                             Plays without a screen and writes what the player reads
  board [--scene a,b] [--png file.png]
                             Draws every picture of the story in one page, or in one PNG
  format                     Rewrites the scripts in the standard layout
  new <folder> <title>       Starts a story
  export [--out file.html]   The whole game in one file, to open or send to someone
  pack                       Puts the story into the engine, ready to run or build
`;

const root = import.meta.dirname;
const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    pick: { type: "string" },
    from: { type: "string" },
    set: { type: "string", multiple: true },
    scene: { type: "string" },
    png: { type: "string" },
    out: { type: "string" },
  },
});
const [command, target, ...rest] = positionals;

function findStory(): string {
  const asked = target ?? process.env.SORA_STORY;
  if (asked) {
    const folder = [path.resolve(asked), path.join(root, "stories", asked)].find((one) => fs.existsSync(path.join(one, "story.json")));
    if (!folder) throw new Error(`There is no story.json in ${asked}.`);
    return folder;
  }
  const stories = path.join(root, "stories");
  const all = fs.existsSync(stories) ? fs.readdirSync(stories).filter((name) => fs.existsSync(path.join(stories, name, "story.json"))) : [];
  if (all.length !== 1) throw new Error(all.length ? `Say which story: ${all.join(", ")}` : "There is no story in stories/ yet.");
  return path.join(stories, all[0]);
}

/** The path as the person would type it, so an editor or a terminal can open it. */
const shown = (folder: string, file: string) => path.relative(process.cwd(), path.join(folder, file)).split(path.sep).join("/");

const commands: Record<string, () => void | Promise<void>> = {
  check() {
    const folder = findStory();
    const project = loadProject(folder);
    const problems = check(project);
    for (const { file, line, level, message } of problems) console.log(`${shown(folder, file)}:${line}  ${level}  ${message}`);
    const errors = problems.filter((problem) => problem.level === "error").length;
    const scenes = Object.values(project.story.scenes);
    const lines = scenes.flatMap((scene) => scene.steps).filter((step) => step.do === "say").length;
    const count = (number: number, what: string) => `${number} ${what}${number === 1 ? "" : "s"}`;
    console.log(`${count(scenes.length, "scene")}, ${count(lines, "line")}. ${count(errors, "error")}, ${count(problems.length - errors, "warning")}.`);
    if (errors) process.exitCode = 1;
  },

  routes() {
    const { story } = loadProject(findStory());
    const routes = explore(story);
    for (const { title, scene, picks } of routes.endings) console.log(`${title} (${scene})  --pick ${picks.join(",")}`);
    for (const scene of routes.loose) console.log(`The story stops in ${scene} with no ending.`);
    const never = Object.keys(story.scenes).filter((id) => !routes.scenes.has(id));
    if (never.length) console.log(`Nobody can reach: ${never.join(", ")}`);
    if (!routes.complete) console.log("The story has too many paths to try them all, so this list may be short.");
    if (routes.loose.length || !routes.endings.length) process.exitCode = 1;
  },

  map() {
    const { story } = loadProject(findStory());
    for (const [id, scene] of Object.entries(story.scenes)) {
      if (scene.chapter) console.log(`\n${scene.chapter}`);
      const end = scene.ending ? `ENDING ${scene.ending.title}` : [...new Set(exits(scene))].join(", ") || "(goes back)";
      console.log(`  ${id}  ->  ${end}`);
    }
  },

  play() {
    const project = loadProject(findStory());
    const { story } = project;
    const [from, line] = options.from?.split(":") ?? [];
    const at = line ? stepAt(project, from, Number(line)) : { scene: from ?? story.start, step: 0 };
    if (!at || !story.scenes[at.scene]) throw new Error(`There is no scene at ${options.from}. ${suggest(from, Object.keys(story.scenes))}`);
    const picks = (options.pick ?? "").split(",").filter(Boolean).map(Number);
    const given = Object.fromEntries((options.set ?? []).map((pair) => [pair.split("=")[0], readValue(pair.slice(pair.indexOf("=") + 1))]));

    let turn = start(story, at.scene, at.step, given);
    let scene = "";
    for (let count = 0; count < 5000; count++) {
      const { progress, cues } = turn;
      if (progress.scene !== scene) console.log(`\n== ${(scene = progress.scene)}  [${describe(progress)}]`);
      for (const cue of cues) if (cue.do !== "enter" && cue.do !== "move") console.log(`  (${cue.do}${"name" in cue ? ` ${cue.name}` : "text" in cue ? `: ${cue.text}` : ""})`);
      if (progress.ended) {
        console.log(`\nENDING ${progress.ended.title}  ${values(progress)}`);
        return;
      }
      const line = currentLine(story, progress);
      if (line) console.log(`  ${line.who ? `${story.people[line.who]?.name ?? line.who}: ` : ""}${fill(line.text, progress.values)}`);
      const choices = openChoices(story, progress);
      if (!choices.length) {
        turn = advance(story, progress);
        continue;
      }
      choices.forEach((choice, index) => console.log(`  ${index + 1}. ${fill(choice.text, progress.values)}`));
      const pick = picks.shift();
      if (pick === undefined) return console.log(`\nWaiting for a choice. Go on with --pick.  ${values(progress)}`);
      if (!choices[pick - 1]) throw new Error(`There is no choice ${pick} here.`);
      console.log(`  > ${pick}`);
      turn = choose(story, progress, choices[pick - 1]);
    }
    throw new Error("The story goes around in circles.");

    function describe({ stage }: Progress) {
      return [stage.place ?? "nowhere", ...stage.people.map((actor) => actor.who + (actor.face ? ` ${actor.face}` : ""))].join(", ");
    }
    function values(progress: Progress) {
      return JSON.stringify(progress.values);
    }
  },

  async board() {
    const folder = findStory();
    const scenes = options.scene?.split(",");
    const project = loadProject(folder);
    const wrong = scenes?.find((id) => !project.story.scenes[id]);
    if (wrong) throw new Error(`There is no scene called ${wrong}. ${suggest(wrong, Object.keys(project.story.scenes))}`);
    const html = writeBoard(project, { scenes, link: (file) => pathToFileURL(path.join(folder, file)).href });
    const page = path.join(root, "out", `${path.basename(folder)}.html`);
    writeSafely(page, html);
    if (!options.png) return console.log(page);
    const png = path.resolve(options.png);
    await photograph(pathToFileURL(page).href, png);
    console.log(png);
  },

  format() {
    const folder = findStory();
    const { story, problems } = loadProject(folder);
    if (problems.some((problem) => problem.level === "error")) throw new Error("Fix what `check` shows first. Formatting now could lose text.");
    saveProject(folder, story);
    console.log("Done.");
  },

  new() {
    const title = rest.join(" ");
    if (!target || !title) throw new Error("Say the folder and the title: node sora.ts new stories/my-story My story");
    const folder = path.resolve(target);
    if (fs.existsSync(folder) && fs.readdirSync(folder).length) throw new Error(`${target} is not empty.`);
    for (const [file, text] of Object.entries(writeProject(blankStory(title)))) writeSafely(path.join(folder, file), text);
    for (const name of ["places", "people", "music", "sounds", "voices"]) fs.mkdirSync(path.join(folder, name), { recursive: true });
    console.log(folder);
  },

  async export() {
    const { buildGame, gameName } = await import("./core/export.ts");
    const folder = findStory();
    const project = loadProject(folder);
    if (check(project).some((problem) => problem.level === "error")) throw new Error("The story has errors. See them with: node sora.ts check");
    const built = path.join(root, "editor", "public");
    if (!fs.existsSync(path.join(built, "player", "player.json"))) throw new Error("The engine is not built yet. Run npm run build:player inside editor/.");
    const game = await buildGame(
      project,
      async (address) => fs.readFileSync(path.join(built, address)),
      async (file) => fs.readFileSync(path.join(folder, file))
    );
    const output = path.resolve(options.out ?? path.join(root, "out", gameName(project.story.title)));
    writeSafely(output, game);
    console.log(`${output}  ${(game.length / 1e6).toFixed(1)} MB`);
  },

  async pack() {
    const { pack } = await import("./core/pack.ts");
    console.log(pack(findStory(), path.join(root, "engine", "story")));
  },
};

function readValue(text: string): Value {
  return text === "true" ? true : text === "false" ? false : text !== "" && !Number.isNaN(Number(text)) ? Number(text) : text;
}

/** Takes a picture of a page with the Chrome or Edge already on the computer. */
async function photograph(url: string, png: string) {
  const programs = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean) as string[];
  const browser = [
    process.env.SORA_BROWSER,
    ...programs.flatMap((folder) => [path.join(folder, "Microsoft/Edge/Application/msedge.exe"), path.join(folder, "Google/Chrome/Application/chrome.exe")]),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((file) => file && fs.existsSync(file));
  if (!browser) throw new Error("There is no Chrome or Edge here. Set SORA_BROWSER to one, or open the HTML page instead.");

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "sora-board-"));
  const run = (args: string[]) =>
    new Promise<string>((resolve, reject) => {
      const child = spawn(browser, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", `--user-data-dir=${profile}`, ...args, url]);
      let output = "";
      child.stdout.on("data", (data) => (output += data));
      child.on("error", reject);
      child.on("close", () => resolve(output));
    });
  try {
    // The page writes its own height, so the picture fits all of it.
    const page = await run(["--window-size=1560,900", "--dump-dom"]);
    const height = Number(/data-height="(\d+)"/.exec(page)?.[1] ?? 900);
    fs.rmSync(png, { force: true });
    await run([`--window-size=1560,${Math.min(height, 16000)}`, `--screenshot=${png}`]);
    if (!fs.existsSync(png)) throw new Error("The browser did not take the picture.");
  } finally {
    // Windows keeps the files open for a moment after the browser leaves.
    for (let tries = 0; tries < 10; tries++) {
      try {
        fs.rmSync(profile, { recursive: true, force: true });
        break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }
  }
}

try {
  if (!command) console.log(HELP);
  else if (!Object.hasOwn(commands, command)) throw new Error(`There is no ${command}. ${suggest(command, Object.keys(commands))}`);
  else await commands[command]();
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
