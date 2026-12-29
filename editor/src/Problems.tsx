import { CircleAlert, CircleCheck, Images, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { toMake } from "@core/art.ts";
import { useStudio } from "./store";

/** The strip at the bottom: what is wrong, and a click away from the line to fix. */
export default function Problems() {
  const { problems, project, path, view, goTo, setView } = useStudio();
  const [open, setOpen] = useState(false);
  const missing = useMemo(() => toMake(project).length, [project]);
  const errors = problems.filter((problem) => problem.level === "error").length;
  const scenes = Object.values(project.story.scenes);
  const lines = scenes.reduce((sum, scene) => sum + scene.steps.filter((step) => step.do === "say").length, 0);
  return (
    <footer className="problems">
      {open && problems.length > 0 && (
        <ul>
          {problems.map((problem, index) => (
            <li key={index}>
              <button className={problem.level} onClick={() => goTo(problem.file, problem.line)}>
                {problem.level === "error" ? <CircleAlert size={14} /> : <TriangleAlert size={14} />}
                <code>
                  {problem.file.replace(/^scenes\//, "")}:{problem.line}
                </code>
                {problem.message}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="problems-bar">
        {problems.length ? (
          <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>
            <TriangleAlert size={14} /> {errors ? `${errors} ${errors === 1 ? "error" : "errors"}` : `${problems.length} to look at`}
          </button>
        ) : (
          <span className="fine">
            <CircleCheck size={14} /> Everything fits together
          </span>
        )}
        {missing > 0 && view !== "art" && (
          <button className="link quiet" title="What the story asks for and nobody made yet. It plays without it" onClick={() => setView("art")}>
            <Images size={14} /> {missing} to make
          </button>
        )}
        <div className="spacer" />
        <span>
          {scenes.length} {scenes.length === 1 ? "scene" : "scenes"}, {lines} {lines === 1 ? "line" : "lines"}
        </span>
        <span className="path">{path}</span>
      </div>
    </footer>
  );
}
