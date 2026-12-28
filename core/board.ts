import { reachable } from "./check.ts";
import { facePath, type Project } from "./project.ts";
import { frames, placeActors } from "./run.ts";
import { writeCondition } from "./script.ts";
import type { Scene, Step } from "./types.ts";

/** Draws every picture of a story in one page, to see it whole without playing. */

/** What a step that shows nothing on the picture does, in a few words. */
export function describeStep(step: Step): string | null {
  switch (step.do) {
    case "music":
      return step.name ? `♫ ${step.name}` : "♫ stops";
    case "sound":
      return `♪ ${step.name}`;
    case "set":
      return `${step.name} ${step.how} ${step.value}`;
    case "notice":
      return `“${step.text}”`;
    case "later":
      return `after ${step.lines} ${step.lines === 1 ? "line" : "lines"}: ${step.scene}`;
    case "shake":
    case "flash":
      return step.do;
    case "note":
      return `// ${step.text}`;
    default:
      return null;
  }
}

const escape = (text: string) => text.replace(/[&<>"]/g, (letter) => `&#${letter.charCodeAt(0)};`);

/** Scenes in the order someone would read them: from the start, following the exits. */
export function inOrder({ story }: Pick<Project, "story">): [string, Scene][] {
  const reached = reachable(story);
  return Object.entries(story.scenes).sort(([a], [b]) => Number(reached.has(b)) - Number(reached.has(a)));
}

export interface BoardOptions {
  /** Turns the path of a file in the story into an address the page can open. */
  link: (path: string) => string;
  scenes?: string[];
}

export function writeBoard(project: Project, { link, scenes }: BoardOptions): string {
  const { story, library } = project;
  const names = (id: string) => story.people[id]?.name ?? id;
  const when = (condition: Step["if"]) => (condition?.length ? `<i>if ${escape(writeCondition(condition))}</i>` : "");

  const drawn = inOrder(project)
    .filter(([id]) => !scenes || scenes.includes(id))
    .map(([id, scene]) => {
      let from = 0;
      const pictures = frames(scene).map(({ step, say, stage }) => {
        const extras = scene.steps.slice(from, step).map(describeStep).filter(Boolean) as string[];
        if (say.voice) extras.push(`voice: ${say.voice}`);
        from = step + 1;
        const place = stage.place ? library.places[stage.place] : undefined;
        const people = placeActors(stage.people)
          .map(({ actor, x }) => {
            const file = facePath(library, actor.who, actor.face);
            return file ? `<img class="${actor.who !== say.who && stage.people.some((one) => one.who === say.who) ? "dim" : ""}" style="left:${x * 100}%" src="${link(file)}" alt="">` : "";
          })
          .join("");
        return `<figure><div class="shot"${place ? ` style="background-image:url('${link(place)}')"` : ""}>${people}<p>${
          say.who ? `<b>${escape(names(say.who))}</b>` : ""
        }${escape(say.text)}</p></div><figcaption>${when(say.if)} ${extras.map(escape).join(" · ")}</figcaption></figure>`;
      });
      const exits = [
        ...(scene.choices ?? []).map((one) => `<li>${escape(one.text)} → <a href="#${one.to}">${one.to}</a> ${when(one.if)} <small>${one.steps.map(describeStep).filter(Boolean).map((text) => escape(text!)).join(" · ")}</small></li>`),
        ...(scene.go ?? []).map((one) => `<li>→ <a href="#${one.to}">${one.to}</a> ${when(one.if)}</li>`),
        ...(scene.ending ? [`<li>Ending: ${escape(scene.ending.title)}</li>`] : []),
      ];
      return `<section id="${id}"><h2>${escape(scene.name)} <code>${id}</code>${scene.chapter ? ` <em>${escape(scene.chapter)}</em>` : ""}</h2><div class="row">${pictures.join("")}<ul>${exits.join("")}</ul></div></section>`;
    });

  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${escape(story.title)}</title><style>
*{box-sizing:border-box;margin:0}body{background:#17122b;color:#fff3e6;font:14px/1.4 system-ui,sans-serif;padding:20px}
h1{font-size:24px;margin-bottom:14px}h2{font-size:17px;margin:20px 0 8px}code{color:#c3b6dc;font-size:13px}em{color:#ff9b73;font-size:13px;font-style:normal}
.row{display:flex;flex-wrap:wrap;gap:10px}figure{width:290px}.shot{position:relative;height:163px;border-radius:8px;overflow:hidden;background:#35295c center/cover}
.shot img{position:absolute;top:10%;height:135%;transform:translateX(-50%)}.shot img.small{height:58%}.shot img.dim{filter:brightness(.65)}
.shot p{position:absolute;left:6px;right:6px;bottom:6px;padding:5px 8px;border-radius:6px;background:rgba(27,20,51,.9);font-size:12px}.shot b{color:#ff9b73;margin-right:6px}
figcaption{color:#a9e4dd;font-size:12px;min-height:17px;padding-top:3px}i{color:#ff9b73;font-style:normal}ul{list-style:none;padding:8px 0;max-width:290px}li{margin-bottom:6px}a{color:#a9e4dd}small{color:#c3b6dc}
</style><h1>${escape(story.title)}</h1>${drawn.join("")}<script>addEventListener("load",()=>{for(const i of document.images)i.classList.toggle("small",i.naturalWidth>=i.naturalHeight);document.documentElement.dataset.height=document.body.scrollHeight+20})</script></html>`;
}
