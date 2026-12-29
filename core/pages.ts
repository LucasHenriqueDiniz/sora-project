import { listArt, type Piece } from "./art.ts";
import { describeStep, drawCondition, drawMoment, drawWords, MARK_SMALL, MOMENT_STYLE } from "./draw.ts";
import { CARD, layFlow, pathOf, type Card, type Flow, type Sizes } from "./flow.ts";
import type { Project } from "./project.ts";
import { shots } from "./run.ts";
import { humanize, writeCondition } from "./script.ts";
import { escape, itemPicture, personPicture, placePicture } from "./standin.ts";
import type { Scene, Story } from "./types.ts";

/** Pages that show a whole story without playing it. The cards of the flow are the same in the editor. */

type Told = Pick<Project, "story" | "library">;
type Link = (file: string) => string;

const STRIP = 46;
const FACTS = 28;
const ENDING = 36;
/** How many of its pictures a card shows before it only counts them. */
const THUMBS = 4;

/** How tall the parts of a card are. With `lines`, it has everything that is said in it. */
export const sizesOf = (story: Story, lines = false): Sizes => ({
  body: (scene) => bodyOf(story, scene, lines),
  exit: ({ text, if: only, arrow }) => (text === undefined ? 6 : 12 + 18 * (lines ? rowsOf(`${text}${only ? ` if ${humanize(writeCondition(only))}` : ""}`) : 1)) + (arrow ? 0 : 24),
});

function bodyOf({ people }: Story, scene: Scene, lines: boolean): number {
  const all = shots(scene, people);
  const ending = scene.ending ? (lines && scene.ending.text ? ENDING + rowsOf(scene.ending.text) * 18 : ENDING) : 0;
  if (!lines) return CARD.picture + (all.length > 1 ? STRIP : 0) + FACTS + ending;
  let from = 0;
  const said = all.reduce((height, shot) => {
    const words = shot.frames.reduce((sum, { step, on }) => {
      const extras = scene.steps.slice(from, step).flatMap((one) => describeStep(one) ?? []);
      from = step + 1;
      return sum + (extras.length ? rowsOf(extras.join(" · ")) * 16 + 5 : 0) + rowsOf(`${"who" in on ? `${on.who} ` : ""}${"text" in on ? on.text : "game"}${on.if ? " if something is so" : ""}`) * 18 + 6;
    }, 0);
    return height + CARD.picture + words + 12;
  }, 0);
  const rest = scene.steps.slice(from).flatMap((one) => describeStep(one) ?? []);
  return Math.max(said, CARD.picture) + 40 + (rest.length ? rowsOf(rest.join(" · ")) * 16 + 8 : 0) + ending;
}
/** About how many rows a text takes in a card. A little too many leaves room, and too few would cut it. */
const rowsOf = (text: string) => Math.ceil((text.length + 2) / 33);

/** What a card has inside. Whoever draws it gives it its place. */
export function drawCard(project: Told, card: Card, link: Link, lines = false): string {
  const { story } = project;
  const scene = story.scenes[card.id];
  const all = shots(scene, story.people);
  const picture = (index: number) => {
    const last = index === all.length - 1;
    const { stage, frames: here } = all[index];
    const on = here[here.length - 1].on;
    return drawMoment(project, stage, link, { near: true, on: on.do === "say" ? here[0].on : on, choices: last ? scene.choices : undefined });
  };
  const start = card.id === story.start ? '<span class="tag">Start</span>' : "";
  const title = `<h3>${escape(scene.name)}</h3>`;
  const ending = scene.ending ? `<div class="ending"><b>${escape(scene.ending.title)}</b>${lines && scene.ending.text ? `<p>${escape(scene.ending.text)}</p>` : ""}</div>` : "";
  const exits = card.exits
    .filter((exit) => exit.height)
    .map((exit) => {
      const target = story.scenes[exit.to];
      const there = exit.arrow ? "" : `<button data-to="${exit.to}">${target ? `${isBack(story.scenes, card.id, exit.to) ? "↩" : "↓"} ${escape(target.name)}` : "nowhere yet"}</button>`;
      const only = exit.key.startsWith("choice") && exit.if ? drawCondition(exit.if) : "";
      return `<li class="${exit.later ? "later" : exit.key.startsWith("choice") ? "choice" : "way"}" data-exit="${exit.key}" style="height:${exit.height}px">${exit.text === undefined ? "" : `<span>${escape(exit.text || "Empty choice")}${only}</span>`}${there}</li>`;
    })
    .join("");
  const foot = `${ending}${exits ? `<ul>${exits}</ul>` : ""}`;

  if (lines) {
    let from = 0;
    const extras = (until: number) => {
      const what = scene.steps.slice(from, until).flatMap((step) => describeStep(step) ?? []);
      from = until + 1;
      return what.length ? `<p class="extra">${what.map(escape).join(" · ")}</p>` : "";
    };
    const said = all.map((shot, index) => `<div class="shot" data-step="${shot.frames[0].step}">${picture(index)}</div>${shot.frames.map(({ step, on }) => `${extras(step)}<div data-step="${step}">${drawWords(project, on)}</div>`).join("")}`).join("");
    return `<header>${title}${start}</header><div class="lines">${said}${extras(scene.steps.length)}</div>${foot}`;
  }
  // The first picture with something going on says more than an empty street.
  const telling = Math.max(0, all.findIndex(({ stage }) => stage.people.length || stage.chat));
  const poster = all.length ? picture(telling) : `<div class="moment near"><span class="nowhere">→</span></div>`;
  const strip = all.length > 1 ? `<div class="strip">${all.slice(0, THUMBS).map((shot, index) => `<div data-step="${shot.frames[0].step}">${picture(index)}</div>`).join("")}${all.length > THUMBS ? `<b>+${all.length - THUMBS}</b>` : ""}</div>` : "";
  return `<div class="poster" data-step="${all[telling]?.frames[0].step ?? 0}">${poster}${title}${start}</div>${strip}<p class="facts">${factsOf(scene).map(escape).join(" · ")}</p>${foot}`;
}

function factsOf(scene: Scene): string[] {
  const said = scene.steps.filter((step) => step.do === "say").length;
  const has = (what: string) => scene.steps.some((step) => step.do === what);
  const games = scene.steps.flatMap((step) => (step.do === "play" ? `▶ ${humanize(step.game)}` : []));
  return [
    said ? `${said} ${said === 1 ? "line" : "lines"}` : scene.steps.some((step) => step.do !== "note") || scene.choices ? "No lines" : "Only decides where to go",
    ...games,
    ...(has("chat") ? ["Chat"] : []),
    ...(scene.choices?.some((choice) => choice.spot) ? ["Map"] : []),
    ...(has("ask") ? ["Question"] : []),
    ...(has("music") ? ["♫"] : []),
  ];
}

const isBack = (scenes: Record<string, Scene>, from: string, to: string) => {
  const all = Object.keys(scenes);
  return all.indexOf(to) <= all.indexOf(from);
};

const TIMELINES = ["#ffd48a", "#c9a7ff", "#ffb0c8", "#a9e4dd"];
/** Each timeline has a colour of its own. The main one needs none. */
export function timelineColor(story: Told["story"], timeline: string | undefined): string | undefined {
  const all = [...new Set(Object.values(story.scenes).flatMap((scene) => scene.timeline ?? []))];
  return timeline === undefined ? undefined : TIMELINES[all.indexOf(timeline) % TIMELINES.length];
}

export interface Sheet {
  html: string;
  width: number;
  height: number;
  /** Where the page can be cut without going through a card. */
  cuts: number[];
}

interface FlowOptions {
  link: Link;
  /** Everything that is said, and not only what each scene looks like. */
  lines?: boolean;
  scenes?: string[];
  columns?: number;
}

const EDGE = 28;

/** The whole story as a flow, or a part of it. */
export function flowPage(project: Told, { link, lines, scenes: only, columns = 4 }: FlowOptions): Sheet {
  const { story } = project;
  const shown = only ? { ...story, start: only.includes(story.start) ? story.start : only[0], scenes: Object.fromEntries(Object.entries(story.scenes).filter(([id]) => only.includes(id))) } : story;
  const flow = layFlow(shown, sizesOf(story, lines), columns, Boolean(only));
  const cards = Object.values(flow.cards).map(
    (card) => `<article class="card${lines ? " long" : ""}" id="${card.id}" style="left:${card.x}px;top:${card.y}px;height:${card.height}px">${drawCard({ ...project, story }, card, link, lines)}</article>`
  );
  const rows = flow.rows.map(({ chapter, timeline, y }) => (chapter || timeline ? `<h2 style="top:${y}px">${escape(timeline ?? chapter!)}${timeline ? `<small style="color:${timelineColor(story, timeline)}">another time</small>` : ""}</h2>` : ""));
  const height = flow.height + EDGE * 2 + 44;
  return {
    html: page(story.title, `<main style="width:${flow.width}px;height:${flow.height}px">${rows.join("")}${drawArrows(flow)}${cards.join("")}</main>`),
    width: flow.width + EDGE * 2,
    height,
    cuts: [...cutsOf(flow).map((cut) => cut + EDGE + 44), height],
  };
}

/** Halfway between a card, or the name of a chapter, and the ones under it. */
function cutsOf({ cards, rows }: Flow): number[] {
  const names = rows.filter((row) => row.chapter || row.timeline).map(({ y }) => ({ y, height: CARD.title }));
  let end = 0;
  return [...Object.values(cards), ...names]
    .sort((a, b) => a.y - b.y)
    .flatMap(({ y, height }) => {
      const cut = y > end ? [(end + y) / 2] : [];
      end = Math.max(end, y + height);
      return cut;
    });
}

export function drawArrows(flow: Flow): string {
  return `<svg class="arrows" width="${flow.width}" height="${flow.height}"><defs><marker id="tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#9d8fd0"/></marker></defs>${flow.arrows
    .map(({ points, later }) => `<path d="${pathOf(points)}"${later ? ' class="later"' : ""} marker-end="url(#tip)"/>`)
    .join("")}</svg>`;
}

/** The art of a story, with the name of each piece: what there is, and what still has to be made. */
export function artPage(project: Told, link: Link): Sheet["html"] {
  const { story } = project;
  const all = listArt(project);
  const last = (piece: Piece) => piece.path.split("/").pop()!;
  const name = (piece: Piece) => `<b>${escape(last(piece))}</b>`;
  const inside = (folder: string) => all.filter((piece) => piece.folder === folder);
  const caption = (piece: Piece) => (piece.file ? (piece.uses ? `used ${piece.uses}×` : "not used") : piece.spare ? "shown by a mark" : `to make${piece.about ? `: ${escape(piece.about)}` : ""}`);
  const card = (piece: Piece, picture: string, kind: string) => `<figure class="${kind}${piece.file || piece.spare ? "" : " missing"}"><img src="${picture}" alt=""><figcaption>${name(piece)} ${caption(piece)}</figcaption></figure>`;
  const section = (title: string, cards: string[]) => (cards.length ? `<section><h2>${title}</h2><div class="row">${cards.join("")}</div></section>` : "");
  const people = [...new Set(inside("people").map((piece) => piece.path.split("/")[1]))].map((who) => {
    const faces = all.filter((piece) => piece.path.startsWith(`people/${who}/`));
    return section(`${escape(story.people[who]?.name ?? who)} <code>${escape(who)}</code>${project.library.models[who] ? " <small>has a 3D body</small>" : ""}`, faces.map((piece) => card(piece, personPicture(project, who, last(piece), link), "person")));
  });
  const names = (["games", "videos", "music", "sounds", "voices"] as const).map((folder) => {
    const pieces = inside(folder).map((piece) => `<li${piece.file ? "" : ' class="missing"'}>${name(piece)} ${caption(piece)}</li>`);
    return pieces.length ? `<section><h2>${humanize(folder)}</h2><ul>${pieces.join("")}</ul></section>` : "";
  });
  return page(
    `${story.title}: art and sound`,
    `<div class="art">${section("Places", inside("places").map((piece) => card(piece, placePicture(project, last(piece), link), "place")))}${people.join("")}${section(
      "Things",
      inside("items").map((piece) => card(piece, itemPicture(project, last(piece), link), "item"))
    )}${names.join("")}</div>`
  );
}

/** How a card looks, wherever it is. */
export const CARD_STYLE = `
.card{position:absolute;width:${CARD.width}px;border-radius:16px;background:#2b2150;box-shadow:0 0 0 1px rgba(255,238,222,.14);overflow:hidden;color:#fff3e6;font:600 13px/18px Nunito,system-ui,sans-serif}
.card *{box-sizing:border-box}
.card p,.card h3,.card ul{margin:0;padding:0}
.card .poster{position:relative;height:${CARD.picture}px}
.card .poster:after{content:"";position:absolute;inset:40% 0 0;background:linear-gradient(transparent,rgba(23,18,43,.86));pointer-events:none}
.card h3{font:500 18px/22px KiwiMaru,Georgia,serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.card .poster h3{position:absolute;left:14px;right:14px;bottom:9px;z-index:1;text-shadow:0 1px 6px rgba(23,18,43,.7)}
.card .tag{position:absolute;right:10px;top:10px;z-index:1;padding:2px 10px;border-radius:10px;background:#ff9b73;color:#17122b;font-weight:800;font-size:12px;line-height:17px}
.card .strip{display:flex;gap:4px;height:${STRIP}px;padding:4px 4px 0}
.card .strip>div{width:60px;height:${STRIP - 4}px;border-radius:7px;overflow:hidden}
.card .strip .moment{width:75px;height:${STRIP - 4}px;margin-left:-7px}
.card .strip>b{flex:1;display:grid;place-items:center;font-size:12px;color:#c3b6dc}
.card .facts{height:${FACTS}px;padding:6px 14px 0;color:#c3b6dc;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.card .ending{min-height:${ENDING}px;padding:8px 14px;background:#ff9b73;color:#17122b}
.card .ending:before{content:"Ending";margin-right:8px;font-size:12px;opacity:.75}
.card .ending b{font-weight:800}
.card ul{list-style:none}
.card li{display:flex;flex-wrap:wrap;align-items:center;align-content:center;row-gap:3px;padding:0 14px;border-top:1px solid rgba(255,238,222,.1);background:#35295c}
.card li>span{flex:0 0 100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.card.long li>span{white-space:normal}
.card li.way{background:#2b2150;color:#c3b6dc}
.card li.later{background:#2b2150;color:#a9e4dd}
.card li button{max-width:100%;margin-left:auto;padding:2px 10px;border:0;border-radius:11px;background:rgba(169,228,221,.16);color:#a9e4dd;font:inherit;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.card i{color:#ffb89c;font-style:normal;font-size:12px}
.card em{font-style:italic}
.card.long{display:flex;flex-direction:column}
.card.long header{display:flex;align-items:center;gap:8px;height:40px;padding:0 14px}
.card.long header .tag{position:static;order:-1}
.card.long .lines{flex:1;overflow:hidden}
.card.long .shot{margin-bottom:6px}
.card.long .shot~.shot{margin-top:12px}
.card.long p{padding:3px 14px;overflow-wrap:anywhere}
.card.long p.told{color:#d9cfe8}
.card.long p small{color:#c3b6dc}
.card.long p.extra{padding-block:2px;color:#a9e4dd;font-size:12px;line-height:16px}
.card.long .ending p{padding:0}
${MOMENT_STYLE}`;

const page = (title: string, body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escape(title)}</title><style>
body{margin:0;padding:${EDGE}px;background:#17122b;color:#fff3e6;font:600 14px/1.4 Nunito,system-ui,sans-serif}
h1{margin:0;height:44px;font:500 26px/32px KiwiMaru,Georgia,serif}h2{margin:0;font:500 21px/28px KiwiMaru,Georgia,serif;color:#ffb89c}
main{position:relative}main>h2{position:absolute;left:0;right:0;white-space:nowrap}h2 small{margin-left:12px;font:600 13px Nunito,system-ui,sans-serif;color:#c3b6dc}h2 code{font-size:14px;color:#c3b6dc}
.arrows{position:absolute;inset:0;overflow:visible}.arrows>path{fill:none;stroke:#9d8fd0;stroke-width:2}.arrows>path.later{stroke-dasharray:5 6}
.art{display:flex;flex-wrap:wrap;gap:26px}.art section{max-width:100%}.art .row{display:flex;flex-wrap:wrap;gap:12px;margin-top:8px}.art figure{margin:0;width:170px}.art figure.place{width:240px}
.art img{display:block;width:100%;height:135px;object-fit:cover;border-radius:10px;background:#35295c}.art .person img{height:230px;object-position:top}.art .item img{height:170px;object-fit:contain}
.art figcaption{padding:5px 2px;color:#c3b6dc;font-size:12px}.art b{color:#fff3e6}.art .missing img{outline:2px dashed #ff9b73;outline-offset:-2px}.art ul{margin:8px 0;padding:0;list-style:none;color:#c3b6dc}.art li.missing b{color:#ff9b73}
${CARD_STYLE}</style><script>${MARK_SMALL}</script></head><body><h1>${escape(title)}</h1>${body}</body></html>`;
