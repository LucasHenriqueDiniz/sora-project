import { Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { describeStep, inOrder } from "@core/board.ts";
import { frames } from "@core/run.ts";
import { humanize, writeCondition } from "@core/script.ts";
import type { Scene } from "@core/types.ts";
import { nameOf } from "./art";
import { Picture } from "./Picture";
import { useStudio } from "./store";

/** Every picture of the story, scene by scene, without playing it. */
export default function BoardView() {
  const { project, scene: selected } = useStudio();
  const [search, setSearch] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const scenes = useMemo(() => inOrder(project), [project]);
  const words = search.trim().toLowerCase();
  const found = words ? scenes.filter(([id, scene]) => textOf(id, scene).includes(words)) : scenes;

  useEffect(() => {
    list.current?.querySelector(`[data-scene="${selected}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  return (
    <div className="board" ref={list}>
      <label className="search">
        <Search size={15} />
        <input aria-label="Search the story" placeholder="Search lines, people and scenes" value={search} onChange={(event) => setSearch(event.target.value)} />
        <span className="hint">
          {found.length} {found.length === 1 ? "scene" : "scenes"}
        </span>
      </label>
      {found.map(([id, scene]) => (
        <Row key={id} id={id} scene={scene} words={words} />
      ))}
      {!found.length && <p className="hint">Nothing in the story says that.</p>}
    </div>
  );
}

const textOf = (id: string, scene: Scene) =>
  [id, scene.name, ...scene.steps.map((step) => (step.do === "say" ? `${nameOf(step.who)}: ${step.text}` : describeStep(step) ?? "")), ...(scene.choices ?? []).map((choice) => choice.text), scene.ending?.title]
    .join("\n")
    .toLowerCase();

function Row({ id, scene, words }: { id: string; scene: Scene; words: string }) {
  const { project, scene: selected, step, select, play } = useStudio();
  const all = frames(scene);
  let from = 0;
  const go = (to: string) => (
    <button className="link" onClick={() => select(to)}>
      {project.story.scenes[to]?.name ?? to}
    </button>
  );
  return (
    <section className={id === selected ? "board-scene selected" : "board-scene"} data-scene={id}>
      <h2>
        <button onClick={() => select(id)}>{scene.name}</button>
        {scene.chapter && <em>{scene.chapter}</em>}
      </h2>
      <div className="board-row">
        {all.map((frame, index) => {
          const extras = scene.steps.slice(from, frame.step).map(describeStep).filter(Boolean);
          if (frame.say.voice) extras.push(`voice: ${humanize(frame.say.voice)}`);
          const here = id === selected && step >= from && step <= frame.step;
          from = frame.step + 1;
          return (
            <figure key={index} className={here ? "here" : words && frame.say.text.toLowerCase().includes(words) ? "found" : ""}>
              <button aria-label={frame.say.text} onClick={() => select(id, frame.step)} onDoubleClick={() => play({ scene: id, step: frame.step })}>
                <Picture frame={frame} />
              </button>
              <figcaption>
                {frame.say.if && <i>if {writeCondition(frame.say.if)}</i>} {extras.join(" · ")}
              </figcaption>
            </figure>
          );
        })}
        <ul>
          {scene.choices?.map((choice, index) => (
            <li key={index}>
              <b>{choice.text || "Empty choice"}</b> → {choice.to ? go(choice.to) : "nowhere yet"} {choice.if && <i>if {writeCondition(choice.if)}</i>}
              <small>{choice.steps.map(describeStep).filter(Boolean).join(" · ")}</small>
            </li>
          ))}
          {scene.go?.map((exit, index) => (
            <li key={index}>
              → {go(exit.to)} {exit.if && <i>if {writeCondition(exit.if)}</i>}
            </li>
          ))}
          {scene.ending && <li className="ending">Ending: {scene.ending.title}</li>}
        </ul>
      </div>
    </section>
  );
}
