import { memo, useMemo } from "react";
import { stageAt } from "@core/direct.ts";
import { drawMoment, type Look } from "@core/draw.ts";
import { frames, type Frame } from "@core/run.ts";
import type { Scene, Stage, Story } from "@core/types.ts";
import { linkTo, useDrawn } from "./art";

/** One moment of a scene, as the player sees it, whatever room it gets. */
export const Moment = memo(function Moment({ stage, on, choices, near }: Pick<Look, "on" | "choices" | "near"> & { stage: Stage }) {
  const project = useDrawn();
  const html = useMemo(() => drawMoment(project, stage, linkTo, { on, choices, near }), [project, stage, on, choices, near]);
  return <div className="picture" dangerouslySetInnerHTML={{ __html: html }} />;
});

/** The moment a step belongs to: the line, game or question it leads to. After the last one comes the end of the scene. */
export function momentAt(scene: Scene, step: number, people: Story["people"]) {
  const all = frames(scene, people);
  const found = all.findIndex((frame) => frame.step >= step);
  const index = found < 0 ? all.length : found;
  const frame = all[index] as Frame | undefined;
  return { all, index, frame, at: frame?.step ?? scene.steps.length, stage: frame?.stage ?? stageAt(scene, scene.steps.length, people) };
}
