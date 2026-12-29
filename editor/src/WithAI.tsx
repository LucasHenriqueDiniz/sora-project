import { ClipboardCheck, ClipboardCopy, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { addAnswer, DETAILS, readAnswer, writeBrief } from "@core/brief.ts";
import { check } from "@core/check.ts";
import format from "../../docs/SCRIPT.md?raw";
import { useStudio } from "./store";
import { Dialog, Field } from "./ui";

/** For an AI that only talks: takes it what it needs to know, and brings back what it writes. */
export default function WithAI({ onClose }: { onClose: () => void }) {
  const { project, problems, edit, select, setView, say, fail } = useStudio();
  const { story } = project;
  const [copied, setCopied] = useState<string | null>(null);
  const [text, setText] = useState("");
  const answer = useMemo(() => (text.trim() ? readAnswer(text) : null), [text]);
  const scenes = Object.entries(answer?.scenes ?? {});
  const names = answer
    ? [
        ...DETAILS.flatMap((key) => (answer.settings[key] ? `${key} ${answer.settings[key]}` : [])),
        ...Object.values(answer.settings.people).map((person) => person.name),
        ...Object.keys(answer.settings.values),
        ...Object.keys(answer.settings.words),
        ...Object.keys(answer.settings.wanted),
      ]
    : [];
  const broken = answer?.problems.filter((problem) => problem.level === "error") ?? [];

  const copy = (what: string, words: string) => void navigator.clipboard.writeText(words).then(() => setCopied(what), fail);
  /** An AI does not know files nor lines, but it knows its scenes. */
  const wrong = (list: typeof problems) => list.map(({ scene, message }) => `- ${scene ? `In ${scene}: ` : ""}${message}`).join("\n");

  const bring = () => {
    if (!answer) return;
    if (!edit((draft) => addAnswer(draft, answer))) return;
    const now = useStudio.getState();
    if (scenes.length) select(scenes[0][0]);
    setView(scenes.length ? "flow" : "art");
    const errors = check(now.project).filter((problem) => problem.level === "error").length;
    say(`${scenes.length ? (scenes.length === 1 ? "One scene is in" : `${scenes.length} scenes are in`) : "It is in"}. ${errors ? "Something in the story does not fit yet: see the bar below" : "Undo takes it out"}`);
    onClose();
  };

  return (
    <Dialog title="Write with an AI" wide onClose={onClose}>
      <div className="with-ai">
        <section>
          <h3>1. Tell it about the story</h3>
          <p>Paste this in the chat of any AI, and then say what you want: a scene, a whole chapter, a story from the start.</p>
          <button className={copied === "story" ? "button" : "button main"} onClick={() => copy("story", writeBrief(project, format))}>
            {copied === "story" ? <ClipboardCheck size={16} /> : <ClipboardCopy size={16} />} {copied === "story" ? "Copied" : "Copy the story and how it is written"}
          </button>
          {problems.length > 0 && (
            <button className="button" onClick={() => copy("problems", `The story has these problems. Write again the scenes that need it:\n${wrong(problems)}`)}>
              {copied === "problems" ? <ClipboardCheck size={16} /> : <ClipboardCopy size={16} />} {copied === "problems" ? "Copied" : `Copy what is wrong with it (${problems.length})`}
            </button>
          )}
          <p className="hint">
            An AI that can open folders needs none of this. Show it the folder of the story and <code>docs/SCRIPT.md</code>: what it writes shows up here by itself.
          </p>
        </section>
        <section>
          <h3>2. Bring back what it wrote</h3>
          <Field label="Paste the whole answer. Only the scenes in it are used">
            <textarea rows={9} value={text} placeholder={'== morning_walk "Morning walk"\n@place street\n...'} onChange={(event) => setText(event.target.value)} />
          </Field>
          {answer && (
            <div className="answer">
              {scenes.map(([id, scene]) => (
                <p key={id}>
                  <b>{scene.name}</b> <span className="hint">{story.scenes[id] ? "takes the place of the one that is there" : "is new"}</span>
                </p>
              ))}
              {names.length > 0 && (
                <p>
                  <span className="hint">Also:</span> {names.join(", ")}
                </p>
              )}
              {!scenes.length && !names.length && !broken.length && <p className="form-error">There is no scene in this. A scene starts with a line like == morning_walk.</p>}
              {broken.length > 0 && (
                <div className="form-error">
                  {broken.slice(0, 5).map((problem, index) => (
                    <p key={index}>{problem.scene ? `${problem.scene}: ` : ""}{problem.message}</p>
                  ))}
                  {scenes.length > 0 && <p className="hint">Whatever could not be read goes in as a note, where it was.</p>}
                  <button className="link small" onClick={() => copy("answer", `Some of this could not be read. Write it again:\n${wrong(broken)}`)}>
                    <ClipboardCopy size={13} /> {copied === "answer" ? "Copied" : "Copy this for the AI"}
                  </button>
                </div>
              )}
            </div>
          )}
          <div className="actions">
            <button className="button main" disabled={!scenes.length && !names.length} onClick={bring}>
              <Sparkles size={16} /> Put it in the story
            </button>
          </div>
        </section>
      </div>
    </Dialog>
  );
}
