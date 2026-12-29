import { javascript } from "@codemirror/lang-javascript";
import { dracula } from "@uiw/codemirror-theme-dracula";
import CodeMirror from "@uiw/react-codemirror";
import { useEffect, useState } from "react";
import { parseStory } from "@engine/lib/story/check";
import { placed } from "./layout";
import { useStudio, write } from "./store";

const extensions = [javascript()];

/** The story as the file it is. What you type goes into the story as soon as it makes sense. */
export default function CodeView() {
  const { story, edit } = useStudio();
  const [text, setText] = useState(() => write(story));
  const [error, setError] = useState<string | null>(null);

  // Follows the panel on the right, unless the text here is ahead of the story.
  useEffect(() => {
    setText((current) => {
      try {
        if (write(placed(parseStory(current))) === write(story)) return current;
      } catch {
        return current;
      }
      return write(story);
    });
  }, [story]);

  const change = (value: string) => {
    setText(value);
    try {
      const parsed = placed(parseStory(value));
      if (!parsed.scenes[parsed.start]) throw new Error(`"start" points to "${parsed.start}", which is not a scene.`);
      setError(null);
      if (write(parsed) !== write(useStudio.getState().story)) edit((draft) => Object.assign(draft, parsed), "code");
    } catch (problem) {
      setError((problem as Error).message);
    }
  };

  return (
    <div className="code">
      <CodeMirror value={text} height="100%" theme={dracula} extensions={extensions} onChange={change} />
      {error && (
        <p className="code-error" role="alert">
          {error} The story keeps its last good version until this is fixed.
        </p>
      )}
    </div>
  );
}
