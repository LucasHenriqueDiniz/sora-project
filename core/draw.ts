import { markOf, signOf } from "./moods.ts";
import { tintStyle, weatherPicture } from "./look.ts";
import type { Project } from "./project.ts";
import { fill, placeActors, styled } from "./run.ts";
import { humanize, writeCondition } from "./script.ts";
import { escape, personPicture, placePicture } from "./standin.ts";
import type { Choice, Condition, Stage, Step, Stop, Value } from "./types.ts";

/**
 * Draws one moment of a story as a piece of web page, whatever its size. The editor, the
 * flow and the pages for an AI all show the same picture, and it is made here alone.
 */

export interface Look {
  /** What stops the story there: the line, the game or the question. */
  on?: Stop;
  /** The choices of the scene, for the ones that are points on the picture. */
  choices?: Choice[];
  /** Nearer to the people, for a picture so small that nobody would see a face. */
  near?: boolean;
  /** Puts the values into the texts, when someone has them. */
  values?: Record<string, Value>;
}

type Told = Pick<Project, "story" | "library">;

/** `link` turns the path of a file of the story into an address the page can open. */
export function drawMoment(project: Told, stage: Stage, link: (file: string) => string, { on, choices = [], near, values = {} }: Look = {}): string {
  const { story, library } = project;
  const { people, place, light, weather, zoom, chat } = stage;
  const talking = !chat && on?.do === "say" && people.some((one) => one.who === on.who) ? on.who : undefined;
  const actors = placeActors(people)
    .map(({ actor: { who, face }, x }) => {
      const mark = markOf(library, who, face);
      return `<span class="actor${talking && talking !== who ? " dim" : ""}" data-who="${escape(who)}" style="left:${round(x * 100)}%"><img src="${personPicture(project, who, face, link)}" alt="" draggable="false">${mark ? `<b>${mark}</b>` : ""}</span>`;
    })
    .join("");
  const close = zoom && placeActors(people).find(({ actor }) => actor.who === zoom);
  const text = (words: string) => escape(fill(words, values));
  const inFront =
    (chat ? drawChat(project, chat, text) : "") +
    choices.map(({ spot, text: words }, index) => (spot ? `<span class="point" data-choice="${index}" style="left:${spot.x}%;top:${spot.y}%">${(spot.who ?? []).map((who) => `<img src="${personPicture(project, who, undefined, link)}" alt="" draggable="false">`).join("")}${text(words)}</span>` : "")).join("") +
    (on?.do === "play" ? `<span class="stop"><b>▶</b>${escape(humanize(on.game))}</span>` : "") +
    (on?.do === "ask" ? `<span class="stop"><b>✎</b>${text(on.text)}</span>` : "");
  return `<div class="moment${near ? " near" : ""}"><div class="scenery"${close ? ` style="transform:scale(1.35);transform-origin:${round(close.x * 100)}% 25%"` : ""}>${
    place ? `<img class="place" src="${placePicture(project, place, link, near)}" alt="" draggable="false">` : `<span class="nowhere">?</span>`
  }${light ? `<i style="${tintStyle(light, "place")}"></i>` : ""}${actors}${weather ? `<i style="background:url('${weatherPicture(weather)}') center/cover"></i>` : ""}${light ? `<i style="${tintStyle(light, "all")}"></i>` : ""}</div>${inFront}</div>`;
}

/** The last messages, which is what a phone shows. */
function drawChat({ story }: Told, { name, on, lines }: NonNullable<Stage["chat"]>, text: (words: string) => string): string {
  const messages = lines.slice(-4).map((line) => `<p class="${line.you || story.people[line.who ?? ""]?.you ? "you" : line.who ? "" : "note"}">${text(line.text)}</p>`);
  return `<span class="phone${on ? " computer" : ""}"><b>${escape(story.people[name]?.name ?? humanize(name))}</b><span>${messages.join("")}</span></span>`;
}

/** What a step does when the picture does not show it, in a few words. */
export function describeStep(step: Step): string | null {
  switch (step.do) {
    case "music":
      return step.name ? `♫ ${humanize(step.name)}${step.loop ? ", without rest" : ""}` : "♫ stops";
    case "sound":
      return `♪ ${humanize(step.name)}`;
    case "set":
      return `${humanize(step.name)} ${step.how} ${step.value}`;
    case "notice":
      return `“${step.text}”`;
    case "later":
      return step.lines === undefined ? `no more ${humanize(step.scene)}` : `after ${step.lines} ${step.lines === 1 ? "line" : "lines"}: ${humanize(step.scene)}`;
    case "shake":
    case "flash":
      return humanize(step.do);
    case "note":
      return step.text;
    default:
      return null;
  }
}

/** A line, a game or a question as text, under the picture. */
export function drawWords({ story }: Pick<Project, "story">, on: Stop): string {
  const only = drawCondition(on.if);
  if (on.do === "play") return `<p><b>▶ ${escape(humanize(on.game))}</b> ${on.value ? `gives ${escape(humanize(on.value))}` : ""}${only}</p>`;
  if (on.do === "ask") return `<p><b>✎</b> ${escape(on.text)} <small>→ ${escape(humanize(on.name))}</small>${only}</p>`;
  const words = styled(on.text)
    .map(({ text, style }) => (style ? `<${style === "bold" ? "strong" : "em"}>${escape(text)}</${style === "bold" ? "strong" : "em"}>` : escape(text)))
    .join("");
  const person = story.people[on.who ?? ""];
  // Nobody sees the player in the picture.
  const sign = person?.you && signOf(on.face);
  return `<p${on.who ? "" : ' class="told"'}>${on.who ? `<b${person?.color ? ` style="color:${escape(person.color)}"` : ""}>${escape(person?.name ?? on.who)}</b> ${sign ? `${sign} ` : ""}` : ""}${words || "…"}${only}</p>`;
}

export const drawCondition = (condition: Condition | undefined) => (condition?.length ? ` <i>if ${escape(humanize(writeCondition(condition)).replace(/^./, (letter) => letter.toLowerCase()))}</i>` : "");

const round = (number: number) => Math.round(number * 10) / 10;

/**
 * Everything in a moment is measured by its own width, so it is the same at any size. A
 * picture as wide as it is tall, like a cat's, is not a standing person: whoever puts
 * this in a page marks it with `small` once it loads.
 */
export const MOMENT_STYLE = `
.moment{position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;background:#35295c;container-type:inline-size;user-select:none}
.moment .scenery,.moment .place,.moment i{position:absolute;inset:0;width:100%;height:100%}
.moment .place{object-fit:cover}
.moment i{pointer-events:none}
.moment .nowhere{position:absolute;inset:0;display:grid;place-items:center;font-size:20cqw;color:#5a4a8f}
.moment .actor{position:absolute;bottom:0;height:82%;transform:translateX(-50%)}
.moment .actor img{display:block;height:100%;max-width:none}
.moment.near .actor{top:9%;bottom:auto;height:128%}
.moment .actor.small{bottom:14%;height:36%}
.moment.near .actor.small{top:auto;bottom:7%;height:52%}
.moment .actor.dim img{filter:brightness(.68)}
.moment .actor b{position:absolute;left:58%;top:2%;padding:.6cqw 1.6cqw;border-radius:9cqw 9cqw 9cqw 1cqw;background:#fff3e6;color:#17122b;font:700 4.6cqw/1.25 Nunito,system-ui,sans-serif;white-space:nowrap}
.moment.near .actor b{top:5%}
.moment .point{position:absolute;transform:translate(-50%,-50%);width:max-content;max-width:40%;padding:.9cqw 2.4cqw;border:.5cqw solid #ff9b73;border-radius:9cqw;background:#fff3e6;color:#17122b;font:700 3.6cqw/1.2 Nunito,system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.moment .point img{display:inline-block;width:5.4cqw;height:5.4cqw;margin:-1cqw .8cqw -1cqw -1.6cqw;border-radius:50%;background:#c3b6dc;object-fit:cover;object-position:50% 0;vertical-align:middle}
.moment .stop{position:absolute;inset:auto 0 0;margin:auto;top:0;height:max-content;width:max-content;max-width:84%;padding:2.4cqw 4.4cqw;border-radius:4cqw;background:rgba(23,18,43,.9);color:#fff3e6;font:700 5cqw/1.25 Nunito,system-ui,sans-serif;text-align:center}
.moment .stop b{margin-right:2cqw;color:#ff9b73}
.moment .phone{position:absolute;left:50%;top:5%;bottom:-6%;width:40%;transform:translateX(-50%);display:flex;flex-direction:column;border:1.1cqw solid #0c0919;border-radius:4.5cqw;background:#221a3d;color:#fff3e6;overflow:hidden;font:600 2.7cqw/1.3 Nunito,system-ui,sans-serif}
.moment .phone.computer{width:74%;bottom:8%;border-radius:2cqw;border-color:#35295c}
.moment .phone>b{padding:1.4cqw 2.4cqw;background:#35295c;font-weight:800}
.moment .phone>span{flex:1;display:flex;flex-direction:column;justify-content:flex-end;gap:1cqw;padding:1.8cqw 1.8cqw 5cqw;overflow:hidden}
.moment .phone p{align-self:flex-start;max-width:86%;margin:0;padding:1cqw 1.8cqw;border-radius:2.4cqw;background:#35295c}
.moment .phone p.you{align-self:flex-end;background:#a9e4dd;color:#17122b}
.moment .phone p.note{align-self:center;background:none;color:#c3b6dc;text-align:center}`;

/** For a page of its own: marks the small people as their pictures load. */
export const MARK_SMALL = `document.addEventListener("load",(event)=>{const image=event.target;if(image.parentElement?.classList.contains("actor"))image.parentElement.classList.toggle("small",image.naturalWidth>=image.naturalHeight)},true)`;
