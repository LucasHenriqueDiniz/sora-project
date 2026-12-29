import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { test } from "node:test";
import { check, parseStory } from "./check.ts";
import { advance, canResume, choose, currentLine, openChoices, start } from "./runtime.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const story = parseStory(read("../../data/story.json"));
const library = JSON.parse(read("../../data/library.json"));

/** Plays to the end, answering each choice with the next pick. Returns the scenes and lines seen. */
function play(picks, from = story) {
  const seen = { scenes: [], lines: [], notices: [], ended: null, progress: null };
  let step = start(from);
  for (let turn = 0; turn < 500; turn++) {
    const { progress } = step;
    seen.notices.push(...step.notices);
    seen.progress = progress;
    if (progress.ended) return { ...seen, ended: progress.ended.title };
    if (seen.scenes.at(-1) !== progress.scene) seen.scenes.push(progress.scene);
    const text = currentLine(from, progress).text;
    if (seen.lines.at(-1) !== text) seen.lines.push(text);
    const choices = openChoices(from, progress);
    step = choices.length ? choose(from, progress, choices[picks.shift() ?? 0]) : advance(from, progress);
  }
  throw new Error("The story never ended");
}

test("the sample story has no problems", () => {
  assert.deepEqual(check(story, library), []);
});

test("every way through the sample reaches one of its endings", () => {
  const endings = new Set();
  for (let path = 0; path < 32; path++) endings.add(play([0, 1, 2, 3, 4].map((bit) => (path >> bit) & 1)).ended);
  assert.deepEqual([...endings].sort(), ["A quiet day", "An early night", "Good company"]);
});

test("money, flags and friendships follow the choices", () => {
  const { progress, ended, scenes } = play([0, 0, 0, 1, 0]);
  assert.equal(ended, "Good company");
  assert.equal(progress.money, 1000);
  assert.deepEqual(progress.friendship, { cat: 50, friend1: 20, friend2: 20 });
  assert.ok(scenes.includes("morning_with_cat"));
  assert.ok(!scenes.includes("stomach_ache"));
});

test("a later event interrupts the story and gives it back", () => {
  const { scenes, lines } = play([0, 0, 0, 0, 0]);
  const at = scenes.indexOf("stomach_ache");
  assert.deepEqual(scenes.slice(at - 1, at + 2), ["lunch_with_friends", "stomach_ache", "normal_lunch"]);
  assert.ok(lines.includes("A milkshake for lunch? That's... interesting."));
  assert.ok(!lines.includes("Those eggs smell delicious!"));
});

test("a save goes through JSON and carries on from the same line", () => {
  let step = start(story);
  for (let i = 0; i < 2; i++) step = advance(story, step.progress);
  const saved = JSON.parse(JSON.stringify(step.progress));
  assert.ok(canResume(story, saved));
  assert.deepEqual(advance(story, saved), advance(story, step.progress));
  assert.ok(!canResume({ ...story, scenes: {} }, saved));
});

test("a broken story ends instead of freezing", () => {
  const scene = (extra) => ({ name: "x", background: "street", lines: [], ...extra });
  const circle = { ...story, start: "a", scenes: { a: scene({ next: [{ to: "b" }] }), b: scene({ next: [{ to: "a" }] }) } };
  assert.equal(play([], circle).ended, "The End");
  const lost = { ...story, start: "a", scenes: { a: scene({ lines: [{ text: "Hi" }], next: [{ to: "nowhere" }] }) } };
  assert.equal(play([], lost).ended, "The End");
  assert.match(check(lost, library)[0].message, /does not exist/);
});

test("a file that is not a story says why", () => {
  assert.throws(() => parseStory("{"), /not valid JSON/);
  assert.throws(() => parseStory('{"format":1,"title":"x","start":"a","scenes":{"a":{"name":"a","background":"street"}}}'), /needs "lines"/);
});

test("the library lists the same files the engine bundles", () => {
  const inLibrary = (section) => Object.keys(library[section]).sort();
  const inCode = (path, from, to) => {
    const code = read(path);
    const part = code.slice(code.indexOf(from), to ? code.indexOf(to) : undefined);
    return [...part.matchAll(/^\s+(\w+): require/gm)].map((match) => match[1]).sort();
  };
  assert.deepEqual(inLibrary("backgrounds"), inCode("../../data/backgrounds.ts", "backgrounds"));
  assert.deepEqual(inLibrary("sounds"), inCode("../../data/sounds.ts", "soundEffects", "musics"));
  assert.deepEqual(inLibrary("music"), inCode("../../data/sounds.ts", "musics", "voices"));
  assert.deepEqual(inLibrary("voices"), inCode("../../data/sounds.ts", "voices"));
  for (const { file } of Object.values(library.backgrounds)) assert.ok(existsSync(new URL(`../../assets/backgrounds/${file}`, import.meta.url)), file);
  for (const { emotions } of Object.values(library.characters)) {
    for (const file of Object.values(emotions)) assert.ok(existsSync(new URL(`../../assets/characters/${file}`, import.meta.url)), file);
  }
});
