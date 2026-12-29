import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { check } from "./check.ts";
import { loadProject } from "./disk.ts";
import { explore } from "./explore.ts";
import { buildGame, GAME, gameName, usedFiles } from "./export.ts";
import { blankStory, readProject, stepAt, writeProject } from "./project.ts";
import { advance, canResume, choose, currentLine, fill, frames, openChoices, start } from "./run.ts";
import { parseScript, writeScript } from "./script.ts";
import type { Scene, Story } from "./types.ts";

const files = ["places/street.webp", "places/school.webp", "people/rin/neutral.webp", "people/rin/happy.webp", "voices/hello.mp3", "sounds/bell.mp3", "music/calm.mp3"];
const settings = { title: "Test", start: "one", people: { rin: { name: "Rin" } }, values: { money: { start: 0 }, met: { start: false } } };
const read = (script: string, extra = {}) => readProject({ "story.json": JSON.stringify({ ...settings, ...extra }), "scenes/a.vn": script }, files);
const errors = (script: string) => check(read(script)).filter((problem) => problem.level === "error").map(({ line, message }) => `${line}: ${message}`);

const EVERYTHING = `== one "The first one"
@chapter Chapter 1: Start
// a note
@place street black
@music calm
@show rin happy at left bounce
@later 2 cut_in

It is {money} o'clock.
@voice hello
rin happy: Hi: there! [if not met]
\\rin: is how a line starts.
@shake
@hide rin

* Pay -> two [if money >= 10 and not met]
    @set money -10
    @notice You paid
* Go -> two

== two
@place school

The end is near.

-> three [if met]
-> three

== three
@place school

Bye.

@ending "Over" That was it.

== cut_in
@place street

Boo!
`;

test("writing a script gives back what was read", () => {
  const { scenes, problems } = parseScript(EVERYTHING, "a");
  assert.deepEqual(problems, []);
  assert.equal(writeScript(scenes), EVERYTHING);
});

test("what is half written can still be read, so the editor can go on with it", () => {
  const scenes: Record<string, Scene> = {
    one: {
      name: "One",
      file: "01-start",
      steps: [{ do: "place", place: "street" }, { do: "say", text: "" }, { do: "say", who: "rin", text: "", if: [{ name: "money", is: ">=", value: 1 }] }, { do: "say", text: "", if: [{ name: "cat", is: "==", value: true }] }, { do: "notice", text: "" }, { do: "note", text: "" }],
      choices: [{ text: "", to: "", steps: [{ do: "notice", text: "" }] }, { text: "Go", to: "", steps: [] }],
    },
    two: { name: "Two", file: "01-start", steps: [], ending: { title: "" } },
  };
  const again = parseScript(writeScript(scenes), "01-start");
  assert.deepEqual(again.problems, []);
  assert.deepEqual(again.scenes, scenes);
});

test("the sample story is right, and is already in the standard layout", () => {
  const project = loadProject(path.join(import.meta.dirname, "../stories/a-day-with-rin"));
  assert.deepEqual(check(project), []);
  for (const [file, text] of Object.entries(writeProject(project.story))) {
    assert.equal(project.texts[file].replaceAll("\r\n", "\n"), text, file);
  }
  const routes = explore(project.story);
  assert.deepEqual(routes.endings.map((ending) => ending.title).sort(), ["A quiet day", "An early night", "Good company"]);
  assert.deepEqual(routes.loose, []);
  assert.equal(routes.scenes.size, Object.keys(project.story.scenes).length);
});

test("a new story already plays", () => {
  const story = blankStory("New");
  const project = readProject(writeProject(story), ["places/any.webp"]);
  assert.deepEqual(project.problems, []);
  assert.deepEqual(project.story, story);
});

test("errors say the line and what to write", () => {
  assert.match(errors("== one\n@plaec street\nHi.\n@ending \"x\"")[0], /^2: There is no @plaec\. Did you mean @place\?/);
  assert.match(errors("== one\n@place stret\nHi.\n@ending \"x\"")[0], /^2: There is no place called stret\. Did you mean street\?/);
  assert.match(errors("== one\n@place street\n\nRIN\nrim: Hi.\n@ending \"x\"")[0], /^5: There is no person called rim\. Did you mean rin\?/);
  assert.match(errors("== one\n@place street\nHi. [if mony > 3]\n@ending \"x\"")[0], /^3: mony is not in "values"/);
  assert.match(errors("== one\n@place street\nHi.\n-> tow\n== two\n@place street\nHi.\n@ending \"x\"")[0], /^4: There is no scene called tow\. Did you mean two\?/);
  assert.match(errors("== one\n@place street\nHi.")[0], /^1: one just stops/);
  assert.match(errors("== one\n@place street\nHi.\n* Go -> one\nMore.")[0], /^5: Lines come before the choices/);
  assert.match(errors("== one\n@place street\nHi.\n-> one\n* Go -> one")[0], /^5: This scene already ends/);
  assert.match(errors("Hi.")[0], /^1: The story starts at one|^1: This is outside/);
  assert.match(errors('== one\n@place street\n@set met +1\nHi.\n@ending "x"')[0], /^3: met is a boolean/);
  assert.match(errors('== one\nHi.\n@ending "x"')[0], /^2: Nobody can see where/);
});

test("all the mistakes come at once", () => {
  assert.equal(errors("== one\n@place nowhere\nzoe: Hi {nothing}.\n@sound none\n-> nowhere").length, 5);
});

const project = read(EVERYTHING);
const { story } = project;

test("a line, a choice, its effects and the ending", () => {
  let turn = start(story);
  assert.equal(currentLine(story, turn.progress)?.text, "It is {money} o'clock.");
  assert.equal(fill("It is {money} o'clock.", turn.progress.values), "It is 0 o'clock.");
  assert.equal(turn.progress.music, "calm");
  assert.deepEqual(turn.progress.stage.people, [{ who: "rin", face: "happy", at: "left" }]);
  assert.deepEqual(turn.cues, [{ do: "enter", scene: "one" }, { do: "move", who: "rin", move: "bounce" }]);

  turn = advance(story, turn.progress);
  assert.equal(currentLine(story, turn.progress)?.voice, "hello");
  assert.deepEqual(openChoices(story, turn.progress), []);
  turn = advance(story, turn.progress);
  assert.equal(currentLine(story, turn.progress)?.text, "rin: is how a line starts.");
  assert.deepEqual(openChoices(story, turn.progress).map((choice) => choice.text), ["Go"], "paying needs money");
  assert.equal(advance(story, turn.progress).progress, turn.progress, "waits for the choice");

  const rich = { ...turn.progress, values: { ...turn.progress.values, money: 30 } };
  const paid = choose(story, rich, openChoices(story, rich)[0]);
  assert.equal(paid.progress.values.money, 20);
  assert.deepEqual(paid.cues.map((cue) => cue.do), ["shake", "notice", "enter"]);
  assert.equal(paid.progress.scene, "cut_in", "two lines went by, so the scene cuts in");

  turn = advance(story, paid.progress);
  assert.equal(turn.progress.scene, "two", "and then goes back");
  turn = advance(story, advance(story, turn.progress).progress);
  assert.deepEqual(turn.progress.ended, { title: "Over", text: "That was it." });
});

test("starting at a line sets the stage up to it", () => {
  assert.deepEqual(stepAt(project, "a", 11), { scene: "one", step: 6 });
  assert.deepEqual(stepAt(project, "scenes/a.vn", 10), { scene: "one", step: 6 }, "a command belongs to the line after it");
  const { progress } = start(story, "one", 6);
  assert.equal(currentLine(story, progress)?.text, "Hi: there!");
  assert.equal(progress.stage.place, "street");
});

test("every picture of a scene can be drawn without playing", () => {
  assert.deepEqual(frames(story.scenes.one).map(({ say, stage }) => [say.text, stage.people.length]), [
    ["It is {money} o'clock.", 1],
    ["Hi: there!", 1],
    ["rin: is how a line starts.", 1],
  ]);
});

test("scenes that go around in silence end the story instead of freezing it", () => {
  const { story: round } = read("== one\n-> two\n== two\n-> one");
  assert.equal(start(round).progress.ended?.title, "The End");
  const talking = read("== one\n@place street\nHi.\n-> one").story;
  assert.deepEqual(explore(talking).endings, []);
});

test("a save only opens where the story still fits it", () => {
  const { progress } = start(story);
  assert.ok(canResume(story, progress));
  assert.ok(!canResume(story, { ...progress, scene: "gone" }));
  assert.ok(!canResume(story, { ...progress, step: 99 }));
  assert.ok(!canResume({ ...story, scenes: {} } as Story, progress));
  assert.ok(!canResume(story, null));
});

test("an exported game has everything it needs inside, and nothing it does not", async () => {
  const text = "== one\n@place street\n@show rin\nrin happy: It is <b>$&</b> </script>.\n@sound bell\nBye.\n@ending \"The End\"";
  const { story, library } = read(text);
  assert.deepEqual(usedFiles(story, library).sort(), ["people/rin/happy.webp", "people/rin/neutral.webp", "places/street.webp", "sounds/bell.mp3"]);

  const player: Record<string, string> = {
    "/player/index.html": '<title>Sora</title><link rel="shortcut icon" href="/player/favicon.ico" /><script src="/player/main.js" defer></script>',
    "/player/main.js": 'font = "/player/assets/a.ttf"; tag = "</script><!--"; money = "$&";',
    "/player/favicon.ico": "i",
    "/player/assets/a.ttf": "f",
  };
  const bytes = (content: string) => new TextEncoder().encode(content);
  const page = await buildGame({ story, library }, async (address) => bytes(player[address]), async (file) => bytes(file));
  assert.ok(!page.includes("/player/"));
  assert.equal(page.match(/<\/script>/g)?.length, 2);
  const data = JSON.parse(new RegExp(`id="${GAME}">(.*?)</script>`).exec(page)![1]) as { story: Story; files: Record<string, string> };
  assert.deepEqual(data.story, story);
  assert.equal(data.files["places/street.webp"], `data:image/webp;base64,${btoa("places/street.webp")}`);
  assert.ok(page.includes('money = "$&"'));
  assert.equal(gameName(' Who? Me/You: "Now"... '), "Who Me You Now.html");
});
