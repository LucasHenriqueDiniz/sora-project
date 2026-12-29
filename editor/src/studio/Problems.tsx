import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useMemo, useState } from "react";
import { check } from "@engine/lib/story/check";
import { library } from "./assets";
import { useStudio } from "./store";

/** The line at the bottom: whether the story can be played to an ending, and what is in the way. */
export default function Problems() {
  const { story, project, select, setView } = useStudio();
  const [open, setOpen] = useState(false);
  const problems = useMemo(() => check(story, library), [story]);
  const scenes = Object.keys(story.scenes).length;

  return (
    <footer className="problems">
      {open && problems.length > 0 && (
        <ul>
          {problems.map((problem) => (
            <li key={`${problem.scene}${problem.message}`}>
              <button
                onClick={() => {
                  if (!problem.scene) return;
                  setView("nodes");
                  select(problem.scene);
                }}
              >
                {problem.message}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="problems-bar">
        {problems.length ? (
          <button className="link warn" onClick={() => setOpen(!open)} aria-expanded={open}>
            <AlertTriangle size={14} /> {problems.length === 1 ? "1 thing to fix" : `${problems.length} things to fix`}
          </button>
        ) : (
          <span className="fine">
            <CheckCircle2 size={14} /> Every scene leads somewhere
          </span>
        )}
        <div className="spacer" />
        <span>{scenes === 1 ? "1 scene" : `${scenes} scenes`}</span>
        <span className="path" title={project?.path}>
          {project?.path}
        </span>
      </div>
    </footer>
  );
}
