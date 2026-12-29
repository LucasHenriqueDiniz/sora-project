import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { check } from "./check.ts";
import { loadProject } from "./disk.ts";
import { toMake } from "./art.ts";
import { foundAt, toFind, travelled } from "./album.ts";
import { addAnswer, readAnswer, writeBrief } from "./brief.ts";
import { addLines, bringIn, nextSpeaker, readLines, sendAway, setExit, setFeeling, setMusic, setScenery, setSpeaker, toggleEffect, zoomOn } from "./direct.ts";
import { explore } from "./explore.ts";
import { buildGame, FILE, GAME, gameName, usedFiles } from "./export.ts";
import { exitsOf, layFlow } from "./flow.ts";
import { artOf, BUILT_IN, gamePage } from "./games.ts";
import { follow, merge, origins, relayout } from "./merge.ts";
import { markOf, MOODS } from "./moods.ts";
import { artPage } from "./pages.ts";
import { blankStory, readProject, stepAt, writeProject } from "./project.ts";
import { advance, answer, canResume, choose, currentLine, dayOf, deadline, fill, frames, openChoices, plain, resume, runOut, shots, start, styled, waitingFor } from "./run.ts";
import { COMMANDS, parseScript, writeScene, writeScript, writeStep } from "./script.ts";
import { tell } from "./tell.ts";
import { LIGHTS, MOVES, SHOWS, SPOTS, WEATHERS, type Scene, type Story, type ValueInfo } from "./types.ts";

const files = ["places/street.webp", "places/school.webp", "people/rin/neutral.webp", "people/rin/happy.webp", "voices/hello.mp3", "sounds/bell.mp3", "music/calm.mp3"];
const settings = { title: "Test", start: "one", people: { rin: { name: "Rin" } }, values: { money: { start: 0 }, met: { start: false } } };
const read = (script: string, extra = {}) => readProject({ "story.json": JSON.stringify({ ...settings, ...extra }), "scenes/a.vn": script }, files);
/** A story from its script alone, and its first scene. */
const one = (script: string, values: Record<string, ValueInfo> = {}) => {
  const { story } = read(script, { start: /^== (\w+)/m.exec(script)![1], values });
  return { story, scene: Object.values(story.scenes)[0] };
};
const errors = (script: string) => check(read(script)).filter((problem) => problem.level === "error").map(({ line, message }) => `${line}: ${message}`);

const EVERYTHING = `== one "The first one"
@chapter Chapter 1: Start
// a note
@place street at night with rain black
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
-> three after 6s [if not met]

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

const SYSTEMS = `== one
@place street

*Knock, knock.* Who could that be?
@ask name What is your name?
@play timing hits level=3 hint="Two words"
@zoom rin
@chat rin on computer
rin: Hi, {name}.
@chat end
@zoom out

* Hello -> town

== town
@timeline Past
@place street at sunset

* School at 30,40.5 with rin -> late [if hits >= 2]
* Home at 70,55 -> end
* Stay here -> town

== late
@place school

Too late.

-> end

== end
@timeline end
@place school at memory with petals

Bye.
@later stop late

@ending "Over"
`;

test("writing a script gives back what was read", () => {
  for (const text of [EVERYTHING, SYSTEMS]) {
    const { scenes, problems } = parseScript(text, "a");
    assert.deepEqual(problems, []);
    assert.equal(writeScript(scenes), text);
  }
});

test("notes stay where someone wrote them", () => {
  const text = `// About the whole story.
// In two lines.
== one
@place street
// Inside.

Hi.

* Yes -> two
    // About yes.
* No -> two

// Before two.
== two
@place street

Bye.

-> one [if met]
-> three

== three
@place street

@ending "Over"

// After everything.
`;
  assert.equal(writeScript(parseScript(text, "a").scenes), text);
  // Between two exits there is no place for one, but it does not leave the scene.
  const { one } = parseScript('== one\nHi.\n-> two [if met]\n// or else\n-> three\n', "a").scenes;
  assert.deepEqual(one.steps.at(-1), { do: "note", text: "or else" });
});

test("a change leaves the rest of a script the way it was laid out", () => {
  const own = "// Mine\r\n\r\n==   one   \"One\"\r\n@place   street\r\n\r\nrin:  Hi.\r\n\r\nrin: Bye.\r\n\r\n\r\n-> two\r\n\r\n== two\r\n\r\n...\r\n@ending \"x\"\r\n";
  const tidy = (text: string) => writeScript(parseScript(text, "a").scenes);
  const { scenes } = parseScript(own, "a");
  const before = tidy(own);
  assert.equal(relayout(own, before, before, tidy), own);
  scenes.one.steps[2] = { do: "say", who: "rin", face: "sad", text: "By e." };
  scenes.one.steps.push({ do: "say", text: "She left." });
  assert.equal(relayout(own, before, writeScript(scenes), tidy), own.replace("rin: Bye.", "rin sad: By e.\r\nShe left."));
  delete scenes.one;
  assert.equal(relayout(own, before, writeScript(scenes), tidy), "\r\n== two\r\n\r\n...\r\n@ending \"x\"\r\n");
});

test("a line is still the same one after others come in, move or change around it", () => {
  const before = ["a", "b", "c", "d"];
  assert.deepEqual(origins(before, ["new", "a", "changed", "c", "d"]), [undefined, 0, 1, 2, 3]);
  assert.deepEqual(origins(before, ["b", "a", "c", "d"]), [1, 0, 2, 3]);
  const kinds = ["say", "say", "show", "say", "say"];
  assert.deepEqual(origins(before, ["a", "b", "rin", "C", "d"], (one, other) => ["say", "say", "say", "say"][one] === kinds[other]), [0, 1, undefined, 2, 3]);
  assert.equal(follow(before, ["new", "newer", "a", "b", "c", "d"], 1), 3);
  // It is gone, so the one before it. And the end is still the end.
  assert.equal(follow(before, ["a", "c", "d"], 1), 0);
  assert.equal(follow(before, ["b", "c", "d"], 0), 0);
  assert.equal(follow(before, ["a", "b", "c", "d", "e"], 4), 5);
});

test("two people can change the same script, and both changes stay", () => {
  const base = '== one\n@place street\n\nHi.\nBye.\n\n@ending "x"\n';
  const both = merge("scenes/a.vn", base, base.replace("Hi.", "Hello."), base.replace("Bye.", "Bye.\nReally."));
  assert.deepEqual(both, { text: base.replace("Hi.\nBye.", "Hello.\nBye.\nReally."), clash: false });
  // Each one adds a scene at the end.
  const [mine, theirs] = ["mine", "theirs"].map((id) => `${base}\n== ${id}\n@place street\n\nNew.\n\n@ending "${id}"\n`);
  assert.deepEqual(Object.keys(parseScript(merge("scenes/a.vn", base, mine, theirs).text, "a").scenes), ["one", "theirs", "mine"]);
  // The same line: the one of whoever is here stays, and it says so.
  assert.deepEqual(merge("scenes/a.vn", base, base.replace("Hi.", "A."), base.replace("Hi.", "B.")), { text: base.replace("Hi.", "A."), clash: true });
  const data = (story: object) => JSON.stringify(story);
  const joined = merge("story.json", data({ title: "T", values: { a: 1, b: 2 } }), data({ title: "New", values: { a: 1, b: 2, c: 3 } }), data({ title: "T", values: { a: 5 }, people: {} }));
  assert.deepEqual([JSON.parse(joined.text), joined.clash], [{ title: "New", values: { a: 5, c: 3 }, people: {} }, false]);
  assert.equal(merge("story.json", "{}", '{"a":1}', "{").text, '{"a":1}');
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
  assert.match(errors('== one\n@place street\nHi.\n@ending "x" [if met]').at(-1)!, /^4: @ending has no condition\. Put it on what leads to this scene: -> one \[if/);
  assert.match(errors('== one\n@place street\n@show rin <b>\nHi.\n@ending "x"')[0], /^3: Write it like this: @show/);
});

test("all the mistakes come at once", () => {
  assert.equal(errors("== one\n@place stret\nzoe: Hi {nothing}.\n@sound bel\n-> nowhere").length, 5);
});

const project = read(EVERYTHING);
const { story } = project;

test("a line, a choice, its effects and the ending", () => {
  let turn = start(story);
  assert.equal(currentLine(story, turn.progress)?.text, "It is {money} o'clock.");
  assert.equal(fill("It is {money} o'clock.", turn.progress.values), "It is 0 o'clock.");
  assert.equal(turn.progress.music, "calm");
  assert.deepEqual(turn.progress.stage.people, [{ who: "rin", face: "happy", at: "left" }]);
  assert.deepEqual(turn.cues, [{ do: "enter", scene: "one" }, { do: "music", name: "calm" }, { do: "move", who: "rin", move: "bounce" }]);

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

const systems = readProject(
  { "story.json": JSON.stringify({ ...settings, values: { name: { start: "" }, hits: { start: 0, keep: true } } }), "scenes/a.vn": SYSTEMS },
  files
);

test("what changes on the way to the choices counts for them", () => {
  const { story } = one('== one\n@place street\nHi.\n@set met = true\nYou again? [if met]\n@set money +5\n* Pay -> two [if money >= 5]\n* Go -> two\n== two\n@ending "x"', { met: { start: false }, money: { start: 0 } });
  const first = start(story).progress;
  assert.deepEqual(openChoices(story, first), [], "there is one more line to read");
  const { progress } = advance(story, first);
  assert.equal(currentLine(story, progress)?.text, "You again?");
  assert.deepEqual(openChoices(story, progress).map((choice) => choice.text), ["Pay", "Go"]);
});

test("only lines that someone read bring a scene that cuts in", () => {
  const { story } = one('== one\n@place street\n@later 1 boo\n* Go -> two\n== two\n@place street\nHi.\n-> three\n== boo\n@place street\nBoo!\n== three\n@ending "x"');
  let { progress } = start(story);
  ({ progress } = choose(story, progress, openChoices(story, progress)[0]));
  assert.equal(progress.scene, "two");
  assert.equal(advance(story, progress).progress.scene, "boo");
});

test("a game, a question and a conversation stop the story, and leave what they gave", () => {
  const { story } = systems;
  assert.deepEqual(check(systems).filter((problem) => problem.level === "error"), []);
  let { progress } = advance(story, start(story).progress);
  assert.equal(waitingFor(story, progress)?.do, "ask");
  assert.equal(advance(story, progress).progress, progress, "waits for an answer");
  ({ progress } = answer(story, progress, "Ana"));
  assert.equal(waitingFor(story, progress)?.do, "play");
  ({ progress } = answer(story, progress, "3"));
  assert.equal(progress.values.hits, 3, "in the kind the value has");
  assert.equal(progress.stage.zoom, "rin");
  assert.deepEqual(progress.stage.chat, { name: "rin", on: "computer", lines: [{ who: "rin", text: "Hi, Ana." }] });
  assert.ok(canResume(story, progress));
  ({ progress } = choose(story, progress, openChoices(story, progress)[0]));
  assert.deepEqual(progress.chats?.rin, [{ who: "rin", text: "Hi, Ana." }, { text: "Hello", you: true }], "picking a choice sends it");
  assert.equal(progress.timeline, "Past");
  assert.deepEqual(openChoices(story, progress).map((choice) => choice.spot), [{ x: 30, y: 40.5, who: ["rin"] }, { x: 70, y: 55 }, undefined]);
  ({ progress } = choose(story, progress, openChoices(story, progress)[1]));
  assert.equal(progress.timeline, undefined);
  assert.deepEqual([progress.stage.light, progress.stage.weather], ["memory", "petals"]);
});

test("a game at the end of a scene leads to its choices or its exit, and is only played once", () => {
  const { story } = read("== one\n@place street\nHi.\n@play timing money\n* Go -> two\n== two\n@place street\n@play timing met\n-> three\n== three\n@place street\nBye.\n@ending \"The End\"");
  let { progress } = advance(story, start(story).progress);
  ({ progress } = answer(story, progress, 2));
  assert.equal(waitingFor(story, progress), null);
  assert.equal(openChoices(story, progress).length, 1);
  assert.ok(canResume(story, progress));
  ({ progress } = answer(story, choose(story, progress, openChoices(story, progress)[0]).progress, true));
  assert.equal(progress.scene, "three");
  assert.equal(progress.values.met, true);
});

test("the ways to each ending count what games give, and what is left from the time before", () => {
  const { story } = read(
    `== one\n@place street\nHi.\n@play timing money\n-> secret [if met]\n-> good [if money >= 3]\n-> bad\n${["good", "bad", "secret"].map((id) => `== ${id}\n@place street\nBye.\n@set met = true\n@ending "${id}"`).join("\n")}`,
    { values: { money: { start: 0 }, met: { start: false, keep: true } } }
  );
  assert.deepEqual(explore(story).endings.map(({ title, picks, kept }) => [title, picks, kept]), [
    ["good", ["money=3"], {}],
    ["bad", ["money=2"], {}],
    ["secret", ["money=3"], { met: true }],
  ]);
});

test("whoever takes too long to pick goes another way", () => {
  const { story, scene } = one(`== hall
@place hall
@chat rin
rin: They are coming!
@set money +1
* Hide -> safe
* Run -> safe [if met]
-> caught after 6s [if money >= 1]

== safe
Phew.
@ending "Safe"

== caught
Oh no.
@ending "Caught"`, { money: { start: 0 }, met: { start: false } });
  assert.deepEqual(scene.late, { to: "caught", seconds: 6, if: [{ name: "money", is: ">=", value: 1 }] });
  const { progress } = start(story);
  assert.equal(deadline(story, progress)?.seconds, 6, "what changes on the way to the choices counts");
  const late = runOut(story, progress).progress;
  assert.deepEqual([late.scene, late.values.money, late.chats?.rin.length], ["caught", 1, 1], "nothing was picked, so nothing was sent");
  assert.equal(deadline(story, late), null);
  assert.equal(runOut(story, late).progress, late);

  assert.deepEqual(explore(story).endings.map(({ title, picks }) => [title, picks]), [["Safe", ["1"]], ["Caught", ["late"]]]);
  assert.match(tell(story, {}).join("\n"), /1\. Hide\n {2}\(6 s to choose\. After that, --pick late\)/);
  assert.match(tell(story, { picks: ["late"] }).join("\n"), /> late\n[^]*ENDING Caught/);
  assert.throws(() => tell(story, { picks: ["timeout"] }), /There is no choice timeout in \w+\. Pick 1, or late for nobody in time\./);
  assert.deepEqual(exitsOf(scene).map(({ key, to }) => [key, to]), [["choice-0", "safe"], ["choice-1", "safe"], ["late", "caught"]]);
  setExit(scene, "safe", "late");
  assert.equal(scene.late?.to, "safe");
  setExit(scene, "", "late");
  assert.equal(scene.late, undefined);

  assert.match(errors("== one\n@place street\nHi.\n-> one after 6s")[1], /^4: This is for when nobody picks in time/);
  assert.match(errors("== one\n@place street\nHi.\n* Go -> one\n-> one after 6s\n@set met = true")[0], /^6: The scene has already ended/);
  assert.match(errors("== one\n@place street\nHi.\n* Go -> one\n-> tow after 6s")[0], /^5: There is no scene called tow/);
  assert.match(check(read("== one\n@place street\nHi.\n* Go -> one\n-> one after 1s"))[0].message, /^Nobody reads the choices in 1 s/);
});

test("a map says who is where, and whoever is there comes along in the game", () => {
  const { story, library } = read(`== one
@place street
Where to?
* Beach at 80,62 with rin -> two
* Look at 5,30 -> two

== two
@place school
Hi.
@ending "x"`);
  assert.deepEqual(story.scenes.one.choices!.map(({ text, spot }) => [text, spot]), [["Beach", { x: 80, y: 62, who: ["rin"] }], ["Look", { x: 5, y: 30 }]]);
  assert.ok(usedFiles(story, library).includes("people/rin/neutral.webp"));
  assert.match(errors("== one\n@place street\nHi.\n* Go at 1,2 with rim -> one")[0], /^4: There is no person called rim\. Did you mean rin\?/);
  const many = parseScript("== one\n* Go at 1,2 with rin and zoe, kai -> one", "a").scenes.one.choices![0].spot;
  assert.deepEqual(many, { x: 1, y: 2, who: ["rin", "zoe", "kai"] });
});

test("the words a story explains come apart from the rest of a line", () => {
  const words = ["VRM", "Night Market", "Market", "夜市"];
  const found = (text: string) => styled(text, words).flatMap((part) => (part.word ? [[part.text, part.word]] : []));
  assert.deepEqual(found("The night market sells a VRM, not VRMs."), [["night market", "Night Market"], ["VRM", "VRM"]]);
  assert.deepEqual(found("A supermarket."), []);
  assert.deepEqual(found("今夜は夜市へ行く。"), [["夜市", "夜市"]], "with no spaces between words");
  assert.deepEqual(styled("Go to the *Night Market* now.", words), [{ text: "Go to the " }, { text: "Night Market", word: "Night Market", style: "italic" }, { text: " now." }]);
  const told = check(read('== one\n@place street\nA VRM.\n@ending "x"', { words: { VRM: "A body.", Mist: "Fog." } })).filter(({ message }) => /words/.test(message));
  assert.deepEqual(told.map(({ level, message }) => [level, message]), [["warning", 'Nobody ever says Mist, from "words".']]);
  assert.equal(check(read('== one\n@place street\nHi.\n@ending "x"', { words: { VRM: 3 } })).filter(({ level }) => level === "error").length, 1);
});

test("a day after another is a date", () => {
  const day = (value: number) => dayOf({ start: 1, show: "date", from: "2026-12-30" }, value).toISOString().slice(0, 10);
  assert.deepEqual([day(1), day(2), day(3), day(0)], ["2026-12-30", "2026-12-31", "2027-01-01", "2026-12-29"]);
  const wrong = (info: object) => read("", { values: { day: info } }).problems.filter(({ message }) => /date/.test(message)).length;
  assert.deepEqual([wrong({ start: 1, show: "date", from: "2026-12-30" }), wrong({ start: 1, show: "date" }), wrong({ start: false, show: "date", from: "2026-12-30" })], [0, 1, 1]);
});

test("the player keeps what they came across, and sees no further than one scene ahead", () => {
  const { story } = read(`== start
@chapter One
@place black
Dark.
@place street
@music calm
@show rin
rin: A VRM!
* Left -> decide
* Right -> cave

== decide
-> beach [if met]
-> home

== beach
@chapter Two
@place school
Sand.
-> secret

== secret
@place attic
Shh.
@ending "Found"

== home
@place school
Bed.
@ending "Slept"

== cave
@place cave
* Go in -> secret`, { start: "start", words: { VRM: "A body." } });
  assert.deepEqual(toFind(story), { places: ["street", "school", "attic", "cave"], music: ["calm"], endings: ["Found", "Slept"] });
  const { progress } = advance(story, start(story).progress);
  assert.deepEqual(foundAt(story, progress), ["places/street", "music/calm", "people/rin", "people/rin", "words/VRM"]);

  const way = (...been: string[]) => Object.entries(travelled(story, (id) => been.includes(id)).scenes).map(([id, { name, chapter, go }]) => [id, name, chapter, go?.map(({ to }) => to)]);
  assert.deepEqual(way("start"), [
    ["start", "Start", "One", ["beach", "home", "cave"]],
    ["beach", "?", "One", undefined],
    ["home", "?", "One", undefined],
    ["cave", "?", "One", undefined],
  ]);
  assert.deepEqual(way("start", "cave", "secret").map(([id, name]) => [id, name]), [["start", "Start"], ["beach", "?"], ["home", "?"], ["secret", "Secret"], ["cave", "Cave"]]);
  assert.deepEqual(way(), []);
  // Drawn, every scene has its place and the arrows go from what they did to what they missed.
  const flow = layFlow(travelled(story, (id) => id === "start"), { body: () => 100, exit: () => 0 }, 3, true);
  assert.deepEqual(flow.arrows.map(({ from, to }) => [from, to]), [["start", "beach"], ["start", "home"], ["start", "cave"]]);
});

test("a video plays where the script says, and gives nothing back", () => {
  // It covers everything, so it can come before any place.
  const script = '== one\n@play opening\n@place street\nHi.\n@ending "x"';
  const { story, library, ...rest } = readProject({ "story.json": JSON.stringify(settings), "scenes/a.vn": script }, [...files, "videos/opening.mp4"]);
  const problems = (text: string, extra: object, path: string[]) => check(readProject({ "story.json": JSON.stringify({ ...settings, values: {}, ...extra }), "scenes/a.vn": text }, [...files, ...path])).map(({ message }) => message);
  assert.equal(library.videos.opening, "videos/opening.mp4");
  assert.ok(usedFiles(story, library).includes("videos/opening.mp4"));
  assert.deepEqual(rest.problems, []);
  assert.deepEqual(problems(script, {}, ["videos/opening.mp4"]), []);
  // One that nobody made yet waits in the list of what is to make.
  assert.deepEqual(problems(script, { wanted: { "videos/opening": "The town wakes up" } }, []), []);
  assert.deepEqual(toMake({ story: { ...story, wanted: { "videos/opening": "The town wakes up" } }, library: { ...library, videos: {} } }).map(({ path }) => path), ["videos/opening"]);
  assert.match(problems(script.replace("opening", "opening money"), { values: { money: { start: 0 } } }, ["videos/opening.mp4"])[0], /is a video, so it gives nothing back/);
  assert.equal(explore(story).endings.length, 1);
});

test("what is described and never used says how to use it", () => {
  const wanted = { "people/rin": "Pink hair", "people/zoe": "Tall", "people/zoe/shy": "Behind a book", "places/park": "A hill", "games/fishing": "Pull!", "items/old_key": "Rusty" };
  const told = check(read('== one\n@place street\nrin happy: Hi.\nzoe: Hi.\n@ending "x"', { people: { rin: { name: "Rin" }, zoe: { name: "Zoe" } }, values: {}, wanted }));
  assert.deepEqual(told.map(({ level, message }) => `${level} ${message.replace(/^Nothing in the story uses (.*), from "wanted"\. Take it out, or use it like this/, "$1")}`), [
    "warning people/zoe: zoe happy: Hi!",
    "warning people/zoe/shy: zoe shy: Hi!",
    "warning places/park: @place park",
    "warning games/fishing: @play fishing",
    'warning items/old_key: a value called old_key with "show": "item"',
  ]);
});

test("what has no file yet waits to be made, and a slip in its name is still caught", () => {
  const story = "== one\n@place station at night\n@show rin angry\n@show zoe\nrin smile: Hi.\nzoe furious: Hi.\n@play fishing money\n@play timing met\n@ending \"x\"";
  const project = read(story, { people: { rin: { name: "Rin" }, zoe: { name: "Zoe" } }, wanted: { "people/zoe": "Tall" } });
  assert.deepEqual(check(project), []);
  assert.deepEqual(toMake(project).map(({ path, about, uses }) => [path, about, uses]), [
    ["people/zoe/neutral", "Tall", 1],
    ["places/station", undefined, 1],
    ["games/fishing", undefined, 1],
  ]);
  assert.equal(markOf(project.library, "rin", "angry"), "💢");
  assert.equal(markOf(project.library, "rin", "smile"), undefined, "there is a happy picture");
  assert.match(errors(story.replace("@show zoe", "@place staton").replace(/zoe.*\n/, ""))[0], /^4: There is no place called staton\. Did you mean station\?/);
  assert.match(errors("== one\n@place street\n@show rin hapy\nHi.\n@ending \"x\"")[0], /^3: There is no face of rin called hapy\. Did you mean happy\?/);
});

test("pictures of a face in motion are not faces of their own", () => {
  const { library } = readProject({}, ["people/rin/happy.webp", "people/rin/happy-talk.webp", "people/rin/happy-blink.webp", "people/rin/model.vrm", "people/zoe/small-talk.webp"]);
  assert.deepEqual(library.people, { rin: { happy: "people/rin/happy.webp" }, zoe: { "small-talk": "people/zoe/small-talk.webp" } });
  assert.deepEqual(library.moving, { "people/rin/happy.webp": { talk: "people/rin/happy-talk.webp", blink: "people/rin/happy-blink.webp" } });
  assert.deepEqual(library.models, { rin: "people/rin/model.vrm" });
});

test("a game gets what it asks for, inside its own page", () => {
  const html = '<!doctype html><html><head><title>x</title></head><body><script>sora.art("places/street"); sora.end(1)</script></body></html>';
  assert.deepEqual(artOf(html), ["places/street"]);
  const page = gamePage(html, { values: { a: "</script>" }, options: {}, wants: "number", art: {}, language: "en" });
  assert.ok(page.startsWith("<!doctype html><html><head><meta charset"));
  assert.ok(page.indexOf("Content-Security-Policy") < page.indexOf("<script>"), "nothing runs before the page is shut");
  assert.equal(page.match(/<\/script>/g)?.length, 2);
});

test("the words in a text can lean or stand out", () => {
  assert.deepEqual(styled("*Hm.* I said **no**, 2 * 3 * 4."), [{ text: "Hm.", style: "italic" }, { text: " I said " }, { text: "no", style: "bold" }, { text: ", 2 * 3 * 4." }]);
  assert.equal(plain("*Hm.* **No**"), "Hm. No");
});

test("moments that look the same share one picture", () => {
  const { scenes } = parseScript("== one\n@place street\nA.\nB.\n@show rin\nrin: C.\nrin happy: D.\nE.", "a");
  assert.deepEqual(shots(scenes.one, {}).map((shot) => shot.frames.length), [2, 1, 2]);
});

test("whoever says what they feel is there to show it", () => {
  const { story, library } = read(`== one
@place street
rin: Is anyone home?
rin happy: Hi!
rin: Come in.
me worried: Is it late?
@hide rin
rin: From the kitchen.
kai sad: Me too.
@chat rin
aiko happy: Hello?`);
  Object.assign(story.people, { kai: { name: "Kai" }, aiko: { name: "Aiko" }, me: { name: "Me", you: true } });
  const seen = frames(story.scenes.one, story.people).map(({ stage }) => stage.people.map(({ who, face }) => `${who} ${face}`).join());
  assert.deepEqual(seen, ["", "rin happy", "rin happy", "rin happy", "", "kai sad", "kai sad"]);
  // The player looks through their own eyes. What they feel is told next to their name, and nobody has to draw it.
  assert.deepEqual(frames(story.scenes.one, story.people)[3].stage.player, { who: "me", face: "worried" });
  assert.deepEqual(toMake({ story, library }).map((piece) => piece.path).filter((path) => path.startsWith("people")), ["people/kai/neutral", "people/aiko/neutral"]);
  assert.deepEqual(check({ story, library, marks: {}, lines: {}, problems: [] }).filter((problem) => /stage/.test(problem.message)), []);
});

test("starting at a line sets the stage up to it", () => {
  assert.deepEqual(stepAt(project, "a", 11), { scene: "one", step: 6 });
  assert.deepEqual(stepAt(project, "scenes/a.vn", 10), { scene: "one", step: 6 }, "a command belongs to the line after it");
  const { progress } = start(story, "one", 6);
  assert.equal(currentLine(story, progress)?.text, "Hi: there!");
  assert.equal(progress.stage.place, "street");
});

test("every picture of a scene can be drawn without playing", () => {
  assert.deepEqual(frames(story.scenes.one, story.people).map(({ on, stage }) => ["text" in on && on.text, stage.people.length]), [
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
  // Going around until something changes is fine, and so is a long way with nothing to say.
  const counts = one('== one\n@set money +1\n-> one [if money < 30]\n-> two\n== two\n@ending "Done"', { money: { start: 0 } }).story;
  assert.deepEqual([start(counts).progress.ended?.title, start(counts).progress.values.money], ["Done", 30]);
  const long = one(`${Array.from({ length: 5000 }, (_, at) => `== s${at}\n-> s${at + 1}`).join("\n")}\n== s5000\n@ending "Far"`).story;
  assert.equal(start(long).progress.ended?.title, "Far");
  // With a number that always changes, no moment is ever the same.
  const forever = explore(one("== one\n@place street\n@set money -1\n@set money +2\nHi. [if money >= -1]\n-> one", { money: { start: 0 } }).story);
  assert.deepEqual([forever.endings, forever.complete], [[], false]);
});

test("a game can only give what its options let it", () => {
  const ends = (needs: string) =>
    explore(one(`== one\n@place street\n@play timing money rounds=5\n@set money -2\n-> two [if ${needs}]\n-> three\n== two\n@ending "Win"\n== three\n@ending "Lose"`, { money: { start: 0 } }).story).endings.map(({ title, picks }) => `${title} ${picks}`);
  assert.deepEqual(ends("money == 3"), ["Win money=5", "Lose money=4"]);
  assert.deepEqual(ends("money > 3"), ["Lose money=5"]);
  // What a game made for the story can give, nobody knows. It gives what is needed.
  const own = one('== one\n@place street\n@play fishing money\n@set money -2\n-> two [if money >= 9]\n-> three\n== two\n@ending "Win"\n== three\n@ending "Lose"', { money: { start: 0 } }).story;
  assert.deepEqual(explore(own).endings.map(({ title, picks }) => `${title} ${picks}`), ["Win money=11", "Lose money=10"]);
});

test("names that JavaScript already uses are not found where nobody put them", () => {
  assert.match(errors("== one\n@place street\nHi.\n-> toString").at(-1)!, /^4: An exit goes to the name of a scene: -> tostring/);
  assert.match(errors('== constructor\n@place street\nHi.\n@ending "x"')[0], /^1: A scene has a name/);
  assert.match(check(read('== one\n@ending "x"', { start: "constructor" }))[0].message, /which is not a scene/);
  const { story } = one('== one\n@place street\n@chat constructor\nHello.\n@ending "x"');
  assert.deepEqual(start(story).progress.stage.chat?.lines, [{ text: "Hello." }]);
});

test("a save only opens where the story still fits it", () => {
  const { progress } = start(story);
  assert.ok(canResume(story, progress));
  assert.ok(!canResume(story, { ...progress, scene: "gone" }));
  assert.ok(!canResume(story, { ...progress, step: 99 }));
  assert.ok(!canResume({ ...story, scenes: {} } as Story, progress));
  assert.ok(!canResume(story, null));
  // The line it stopped at is further down now, because someone wrote two more before it.
  const [before, after] = ["A {money}.\nB.", "New.\nNew.\nA {money}.\nB."].map((lines) => one(`== one\n@place street\n${lines}\n@ending "x"`, { money: { start: 7 } }).story);
  const saved = start(before).progress;
  assert.equal(currentLine(after, resume(after, saved, "A 7.")!)?.text, "A {money}.");
  assert.equal(resume(after, saved, "Not there any more.")?.step, saved.step);
  assert.equal(resume(after, { ...saved, scene: "gone" }, "A 7."), null);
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
  // The story, the engine, and one for each file.
  assert.equal(page.match(/<\/script>/g)?.length, 6);
  const data = JSON.parse(new RegExp(`id="${GAME}">(.*?)</script>`).exec(page)![1]) as { story: Story };
  assert.deepEqual(data.story, story);
  assert.ok(page.includes(`${FILE}="places/street.webp">data:image/webp;base64,${btoa("places/street.webp")}</script>`));
  assert.ok(page.includes('money = "$&"'));
  assert.equal(gameName(' Who? Me/You: "Now"... '), "Who Me You Now.html");
});

test("directing a scene writes what a person would", () => {
  const { scene } = one(`== a
@place street
@show rin at left
rin: Hi.
The cat runs.
rin: Wait!`);
  const now = () => writeScene("a", scene).split("\n").slice(1).filter(Boolean);

  // Whoever talks feels it in the line. The others need a step of their own, and only one.
  let at = setFeeling(scene, 2, "rin", "happy");
  at = setFeeling(scene, at, "aiko", "sad");
  at = setFeeling(scene, at, "aiko", "angry");
  assert.equal(at, 3);
  assert.deepEqual(now().slice(1, 4), ["@show rin at left", "@show aiko angry", "rin happy: Hi."]);

  // The light changes the step that is there. A new one comes in only later on.
  at = setScenery(scene, at, { light: "night" });
  assert.equal(now()[0], "@place street at night");
  at = setScenery(scene, 4, { weather: "rain" });
  assert.deepEqual(now().slice(4, 6), ["@place street at night with rain", "The cat runs."]);
  // Going back to how it was takes it away again.
  at = setScenery(scene, at, { weather: undefined });
  assert.deepEqual([at, now()[4]], [4, "The cat runs."]);
  // Another place does not take the light along.
  at = setScenery(scene, at, { place: "home" });
  assert.equal(now()[4], "@place home");

  // Someone who comes in and goes away at once was never there.
  at = bringIn(scene, at, "cat", {}, "right");
  assert.equal(now()[5], "@show cat at right");
  at = sendAway(scene, at, "cat", {});
  at = sendAway(scene, at, "rin", {});
  at = zoomOn(scene, at, "aiko");
  at = zoomOn(scene, at);
  at = toggleEffect(scene, at, "shake");
  assert.deepEqual(now().slice(4), ["@place home", "@hide rin", "@shake", "The cat runs.", "rin: Wait!"]);
  at = bringIn(scene, at, "rin", {}, "center");
  assert.deepEqual(now().slice(4, 7), ["@place home", "@shake", "@show rin at center"]);

  // The music of a moment can be another one, silence, or whatever was playing.
  at = setMusic(scene, 2, "jazzy");
  at = setMusic(scene, at, "");
  assert.deepEqual([at, now()[2]], [3, "@music stop"]);
  at = setMusic(scene, at, undefined);
  assert.deepEqual([at, now()[2]], [2, "@show aiko angry"]);

  // The end of a scene is a moment too, with everything still on stage.
  const end = scene.steps.length;
  assert.equal(setFeeling(scene, end, "rin", "sad"), end + 1);
  assert.equal(writeStep(scene.steps[end]), "@show rin sad");
});

test("lines pasted from somewhere else find who says them", () => {
  const people = { rin: { name: "Rin" }, teacher: { name: "Dona Célia" } };
  assert.deepEqual(readLines("The bell rings.\n\nRin (happy): Hi!\nrin sad: Oh...\n  dona celia:  Sit down: now.\nBob: Who?\nAt 10:30 it rains.", people), [
    { do: "say", text: "The bell rings." },
    { do: "say", who: "rin", face: "happy", text: "Hi!" },
    { do: "say", who: "rin", face: "sad", text: "Oh..." },
    { do: "say", who: "teacher", text: "Sit down: now." },
    { do: "say", text: "Bob: Who?" },
    { do: "say", text: "At 10:30 it rains." },
  ]);
});

test("the next to talk is whoever was talking with this one", () => {
  const next = (script: string) => {
    const { scene } = one(`== one\n${script}`);
    return nextSpeaker(scene, scene.steps.length - 1, { me: { name: "Me", you: true } });
  };
  assert.equal(next("It rains.\nIt rains a lot."), undefined);
  assert.equal(next("It rains.\nrin: Hi!"), "rin");
  assert.equal(next("rin: Hi!\nIt rains.\nkai: Hey."), "rin");
  assert.equal(next("rin: Hi!\nkai: Hey.\nIt rains."), "kai");
  assert.equal(next("@show kai\nkai: Bye!\n@hide kai\nrin: Oh."), "rin");
  assert.equal(next("kai sad: Bye!\n@hide all\nrin: Oh."), "rin");
  assert.equal(next("me sad: Bye!\n@hide all\nrin: Oh."), "me", "the player never leaves");
});

test("whoever talks for the first time comes in, and only then", () => {
  const people = { rin: { name: "Rin" }, kai: { name: "Kai" }, me: { name: "Me", you: true } };
  const { scene } = one("== one\n@place street\n\nHello.\n\\");
  let at = setSpeaker(scene, 1, "rin", people);
  assert.equal(at, 2);
  // Saying what they feel is already a way in.
  at = addLines(scene, 3, [{ do: "say", who: "kai", face: "happy", text: "Hi!" }, { do: "say", who: "me", text: "Hey." }, { do: "say", who: "rin", text: "Bye." }], people);
  assert.equal(at, scene.steps.length - 1);
  assert.equal(writeScene("one", scene), "== one\n@place street\n@show rin\n\nrin: Hello.\nkai happy: Hi!\nme: Hey.\nrin: Bye.\n");
  // Sent away on purpose, they may still talk from somewhere else.
  at = addLines(scene, sendAway(scene, at, "kai", people), [{ do: "say", who: "kai", text: "From here." }], people);
  assert.equal(writeScene("one", scene).split("\n").slice(-4).join("|"), "@hide kai|rin: Bye.|kai: From here.|");
  // Out in the line that brought them, they never came, and their words stay.
  sendAway(scene, 3, "kai", people);
  assert.equal(writeScene("one", scene).split("\n")[5], "kai: Hi!");
});

test("every way out of a scene can be led somewhere else", () => {
  const { scene } = one(`== a
Hi.
@later 2 cat
-> shop [if money >= 5]
-> home

== b
* Yes -> home
    @later 1 cat
* No -> shop

== cat
Meow.

== home
@ending "Home"

== shop
Open.`);
  const { b, home } = one(`== b
* Yes -> home
    @later 1 cat
* No -> shop

== home
@ending "Home"`).story.scenes;
  setExit(scene, "river", "go-0");
  setExit(scene, "river", "later-1");
  setExit(scene, "school");
  assert.deepEqual(exitsOf(scene).map(({ key, to }) => [key, to]), [["go-0", "river"], ["go-1", "school"], ["later-1", "river"]]);
  setExit(scene, "", "go-1");
  setExit(scene, "", "later-1");
  setExit(scene, "", "go-0");
  assert.deepEqual([exitsOf(scene), scene.go], [[], undefined]);

  setExit(b, "river", "choice-1");
  setExit(b, "river", "later-0-0");
  setExit(b, "nowhere");
  assert.deepEqual(exitsOf(b).map(({ key, to }) => [key, to]), [["choice-0", "home"], ["later-0-0", "river"], ["choice-1", "river"]]);
  setExit(b, "", "choice-0");
  assert.equal(b.choices![0].text, "Yes");

  // An ending that goes on is not the end any more.
  setExit(home, "b");
  assert.deepEqual([home.ending, home.go], [undefined, [{ to: "b" }]]);
});

test("the check knows when a scene may end by accident, and when it cannot", () => {
  const values = { coins: { start: 3 }, seen: { start: false }, name: { start: "" }, energy: { start: 2, show: "bar" as const, max: 5 } };
  const warned = (ways: string) =>
    check(read(`== here\nWhere to?\n${ways}\n\n== there\n@ending "There"`, { start: "here", values })).flatMap(({ message }) => /^With (.*?), (?:none|the story)/.exec(message)?.[1] ?? []);
  assert.deepEqual(warned("* Buy -> there [if coins >= 2]"), ["coins = 1"]);
  assert.deepEqual(warned("* Buy -> there [if coins >= 2]\n* Look -> there [if not seen]"), ["coins = 1, seen = true"]);
  assert.deepEqual(warned("-> there [if coins > 2]\n-> here [if coins < 2]"), ["coins = 2"]);
  assert.deepEqual(warned("-> there [if name == \"Rin\"]"), ['name = ""']);
  // One of these always holds.
  assert.deepEqual(warned("* Buy -> there [if coins >= 2]\n* Leave -> there"), []);
  assert.deepEqual(warned("* Look -> there [if not seen]\n* Again -> there [if seen]"), []);
  assert.deepEqual(warned("-> there [if energy > 0]\n-> here [if energy == 0]"), []);
});

test("the ways out of a scene read like a sentence, and the only one says nothing", () => {
  const { fork, cat } = one(`== fork
-> cat [if saved_cat]
-> home

== cat
Meow.
-> home

== home
@ending "Home"`).story.scenes;
  assert.deepEqual(exitsOf(fork).map(({ text }) => text), ["If saved cat", "Otherwise"]);
  assert.deepEqual(exitsOf(cat), [{ key: "go-0", to: "home", if: undefined }]);
});

test("a story lies down as a flow, with arrows ahead and names for the way back", () => {
  const { story } = one(`== map
Where to?
* Shop -> shop
* River -> river
* Home -> home

== shop
Closed.
-> map

== river
@later 2 home
Wet.
-> bridge

== bridge
Old.
-> home

== home
@ending "Home"

== attic
Dust.
@ending "Attic"`);
  const flow = layFlow(story, { body: () => 200 });
  const { map, shop, river, bridge, home, attic } = flow.cards;
  assert.deepEqual([map.x, shop.x, river.x], [0, shop.x, shop.x]);
  assert.ok(map.y === shop.y && river.y > shop.y && bridge.y === river.y && home.x > bridge.x, "the first way goes straight ahead");
  assert.deepEqual(shop.exits, [{ key: "go-0", to: "map", if: undefined, arrow: false, height: 30 }]);
  assert.deepEqual(flow.arrows.map(({ from, to }) => `${from}>${to}`).sort(), ["bridge>home", "map>home", "map>river", "map>shop", "river>bridge", "river>home"]);
  assert.ok(flow.arrows.every(({ points }) => points.every(([, y], index) => !index || y === points[index - 1][1] || points[index][0] === points[index - 1][0])), "every arrow only turns in corners");
  assert.equal(flow.rows.at(-1)!.chapter, "Nobody gets here");
  assert.ok(attic.y > home.y);

  // Nothing covers anything.
  const cards = Object.values(flow.cards);
  for (const a of cards) for (const b of cards) if (a !== b) assert.ok(a.x !== b.x || a.y >= b.y + b.height || b.y >= a.y + a.height, `${a.id} and ${b.id}`);

  // A long chapter goes on in the next row, cut where the fewest arrows cross.
  const { story: long } = one(Array.from({ length: 9 }, (_, index) => `== s${index}\nA line.\n${index < 8 ? `-> s${index + 1}` : '@ending "End"'}`).join("\n\n"));
  assert.deepEqual([...new Set(Object.values(layFlow(long, { body: () => 200 }, 4).cards).map((card) => card.row))], [0, 1, 2]);
});

test("a story can be told without a screen", () => {
  const { story } = one(`== a
@set money +5
Hello, {who}.
@play fish fish
rin: {fish}! [if fish > 2]
* Go -> b
    @later 1 c

== b
@later 1 c
One.
Two.
-> d

== c
rin sad: Boo.

== d
@ending "Bye" You had {money}.`, { money: { start: 0 }, who: { start: "Ana" }, fish: { start: 0 } });
  const told = tell(story, { picks: ["fish=3", "1"] }).join("\n");
  assert.match(told, /Hello, Ana\.\n {2}▶ fish, which gives fish\n {2}> fish=3\n {2}\(fish: 0 → 3\)\n {2}Rin: 3!/);
  assert.match(told, /\(in 1 line, C cuts in\)/);
  assert.match(told, /== c\n {2}\[nowhere, rin sad\]\n {2}Rin \(sad\): Boo\./);
  assert.match(told, /ENDING Bye: You had 5\.\n {2}money 5, who Ana, fish 3$/);
  assert.match(tell(story, {}).at(-1)!, /Waiting for fish\. Go on with --pick fish=1/);
  assert.throws(() => tell(story, { picks: ["1"] }), /the story waits for fish/);
});

test("an AI that only talks gets the story, and what it answers goes in", () => {
  const guide = fs.readFileSync(path.join(import.meta.dirname, "../docs/SCRIPT.md"), "utf8");
  const fresh = { ...read(""), story: blankStory("New") };
  const brief = writeBrief(fresh, guide);
  assert.ok(!brief.includes("first_scene") && !brief.includes("sora.end("), "neither what a new story comes with nor how to make a game");
  assert.match(brief, /@timeline end/);

  const fence = "```";
  const { story } = fresh;
  addAnswer(story, readAnswer(`Here it is!\n\n${fence}vn\n== rain\n@place street\nHi.\n-> home\n\n== home\nBye.\n@ending "End"\n${fence}\nAnd this:\n${fence}json\n{ "language": "pt", "people": { "lia": { "name": "Lia" } }, "words": { "Fair": "Once a year" }, "wanted": { "places/street": "Wet" } }\n${fence}\nEnjoy.`));
  assert.deepEqual([story.start, Object.keys(story.scenes), story.language, story.title, story.people.lia.name, story.words, story.wanted], ["rain", ["rain", "home"], "pt", "New", "Lia", { Fair: "Once a year" }, { "places/street": "Wet" }]);

  // Later on, a scene takes the place of the one with its name, and a new one goes after it.
  const answer = readAnswer(`== rain\n@place street\nIt pours.\n-> shop\n\n== shop\n@place shop\nClosed.\n-> home`);
  addAnswer(story, answer);
  assert.deepEqual([answer.problems, Object.keys(story.scenes), story.start], [[], ["rain", "shop", "home"], "rain"]);
  assert.equal(currentLine(story, start(story).progress)?.text, "It pours.");
  assert.equal(readAnswer(`${fence}json\n{ "people": \n${fence}`).problems.length, 1);

  // What it got wrong stays in its place as a note, for someone to see.
  const { scenes, problems } = readAnswer(`${fence}\n== hall\n@place hall\n@tilt left\nDark.\n* Run -> home\nToo late.\n${fence}`);
  assert.equal(problems.length, 2);
  assert.equal(writeScript(scenes), "== hall\n@place hall\n// @tilt left\n\nDark.\n\n* Run -> home\n\n// Too late.\n");
  // A story can have the marks of a block in it.
  const odd = one(`== one\n@place street\n${fence}\nAfter.\n@ending "x"`).story;
  assert.equal(readAnswer(writeBrief({ ...read(""), story: odd }, "")).scenes.one.steps.length, 3);
});

test("the names of a story are only words on the page of its art", () => {
  const { story, library } = read('== one\n@place street\nHi.\n@ending "x"', { people: { rin: { name: "<i>Rin" } }, cover: "<img>", wanted: { "people/rin": "<b>" } });
  assert.ok(!/<i>|<img>|<b>:/.test(artPage({ story, library }, (file) => file)));
});

test("the guide shows everything a story can have, and what it shows works", () => {
  const guide = fs.readFileSync(path.join(import.meta.dirname, "../docs/SCRIPT.md"), "utf8");
  const blocks = [...guide.matchAll(/^```(\w*)\n([\s\S]*?)^```$/gm)].map(([, kind, text]) => ({ kind, text }));
  const settings = blocks.find((block) => block.kind === "json")!.text;
  const scripts = blocks.filter((block) => !block.kind && /^(==|@|\/\/)/.test(block.text)).map((block) => block.text);
  assert.ok(scripts.length >= 4);
  assert.deepEqual(readProject({ "story.json": settings, "scenes/a.vn": scripts[0] }, []).problems, []);
  for (const script of scripts) assert.deepEqual(parseScript(script.startsWith("@") ? `== one\n${script}` : script, "a").problems, []);

  const said = (word: string) => new RegExp(`(^|[^\\w-])${word}([^\\w-]|$)`).test(guide);
  const words = [...Object.keys(COMMANDS).map((name) => `@${name}`), ...LIGHTS, ...WEATHERS, ...SPOTS, ...MOVES.filter((move) => move !== "cut"), ...SHOWS, ...Object.keys(MOODS), ...Object.keys(BUILT_IN)];
  assert.deepEqual(words.filter((word) => !said(word)), []);
});
