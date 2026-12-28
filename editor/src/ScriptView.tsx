import { autocompletion, type CompletionContext } from "@codemirror/autocomplete";
import { json } from "@codemirror/lang-json";
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from "@codemirror/language";
import { lintGutter, setDiagnostics } from "@codemirror/lint";
import { EditorView } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import CodeMirror, { type ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { FileText, Plus, Settings2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { COMMANDS } from "@core/script.ts";
import { MOVES, SPOTS, TRANSITIONS } from "@core/types.ts";
import { Preview } from "./Inspector";
import { freeName, slug, useStudio } from "./store";
import { Dialog, Field } from "./ui";

const language = StreamLanguage.define<{ start: boolean }>({
  name: "sora",
  startState: () => ({ start: true }),
  token(stream, state) {
    if (stream.sol()) {
      state.start = true;
      stream.eatSpace();
    }
    if (stream.match(/\[if [^\]]*\]$/)) return "atom";
    if (stream.match(/\{\w+\}/)) return "atom";
    if (state.start) {
      state.start = false;
      if (stream.match(/^\/\/.*/)) return "comment";
      if (stream.match(/^==.*/)) return "heading";
      if (stream.match(/^@\w+/)) return "keyword";
      if (stream.match(/^\*/)) return "operator";
      if (stream.match(/^[a-z][\w-]*( [a-z][\w-]*)?:/)) return "name";
    }
    if (stream.match(/^->.*?(?=\s*\[if|$)/)) return "link";
    stream.next();
    return null;
  },
});

const colors = HighlightStyle.define([
  { tag: tags.heading, color: "#ff9b73", fontWeight: "800" },
  { tag: tags.keyword, color: "#a9e4dd" },
  { tag: tags.name, color: "#ffc9ae", fontWeight: "800" },
  { tag: tags.link, color: "#c9b2ff" },
  { tag: tags.operator, color: "#c9b2ff", fontWeight: "800" },
  { tag: tags.atom, color: "#f3d27a" },
  { tag: tags.comment, color: "#8576ab" },
  { tag: tags.string, color: "#ffc9ae" },
  { tag: tags.number, color: "#f3d27a" },
  { tag: tags.propertyName, color: "#a9e4dd" },
]);

/** Offers the names the story has, where each one goes. */
function complete(context: CompletionContext) {
  const { story, library } = useStudio.getState().project;
  const line = context.state.doc.lineAt(context.pos);
  const before = line.text.slice(0, context.pos - line.from);
  const word = /[\w-]*$/.exec(before)![0];
  const names = (list: readonly string[]) => (list.length ? { from: context.pos - word.length, options: list.map((label) => ({ label })) } : null);

  if (/^\s*@\w*$/.test(before)) return { from: context.pos - word.length, options: Object.entries(COMMANDS).map(([label, detail]) => ({ label, detail })) };
  if (/->\s*[\w-]*$/.test(before) || /@later\s+\d+\s+[\w-]*$/.test(before)) return names(Object.keys(story.scenes));
  if (/\[if (.* and )?(not )?\w*$/.test(before) || /@set\s+\w*$/.test(before) || /\{\w*$/.test(before)) return names(Object.keys(story.values));
  const command = /^\s*@(\w+)\s+(.*)$/.exec(before);
  if (command) {
    const [, name, rest] = command;
    const at = rest.split(/\s+/).length;
    if (name === "place") return names(at === 1 ? Object.keys(library.places) : TRANSITIONS);
    if (name === "hide") return names(["all", ...Object.keys(story.people)]);
    if (name === "show") {
      if (at === 1) return names(Object.keys(story.people));
      if (/\bat [\w-]*$/.test(rest)) return names(SPOTS);
      return names([...Object.keys(library.people[rest.split(/\s+/)[0]] ?? {}), "at", ...MOVES]);
    }
    if (name === "music") return names(["stop", ...Object.keys(library.music)]);
    if (name === "sound") return names(Object.keys(library.sounds));
    if (name === "voice") return names(Object.keys(library.voices));
    return null;
  }
  const speaker = /^([a-z][\w-]*) [\w-]*$/.exec(before);
  if (speaker && library.people[speaker[1]]) return names(Object.keys(library.people[speaker[1]]).map((face) => `${face}:`));
  if (/^[a-z][\w-]*$/.test(before)) return names(Object.keys(story.people).flatMap((id) => [`${id}:`, id]));
  return null;
}

/** The story as text, with its picture on the right following the cursor. */
export default function ScriptView() {
  const { texts, file, jump, problems, type, cursor } = useStudio();
  const [naming, setNaming] = useState(false);
  const editor = useRef<ReactCodeMirrorRef>(null);
  const [ready, setReady] = useState(0);
  const scripts = Object.keys(texts).filter((name) => name.endsWith(".vn")).sort();
  const extensions = useMemo(
    () => [...(file.endsWith(".vn") ? [language, autocompletion({ override: [complete] })] : [json()]), syntaxHighlighting(colors), lintGutter(), EditorView.lineWrapping],
    [file]
  );

  useEffect(() => {
    const view = editor.current?.view;
    if (!view) return;
    const { doc } = view.state;
    const marks = problems
      .filter((problem) => problem.file === file)
      .map(({ line, level, message }) => {
        const at = doc.line(Math.min(Math.max(line, 1), doc.lines));
        return { from: at.from, to: at.to, severity: level, message };
      })
      .sort((a, b) => a.from - b.from);
    view.dispatch(setDiagnostics(view.state, marks));
  }, [problems, file, ready, texts]);

  useEffect(() => {
    const view = editor.current?.view;
    if (!view || !jump) return;
    const at = view.state.doc.line(Math.min(jump.line, view.state.doc.lines));
    view.dispatch({ selection: { anchor: at.to }, effects: EditorView.scrollIntoView(at.from, { y: "center" }) });
    view.focus();
  }, [jump, file, ready]);

  const count = (name: string) => problems.filter((problem) => problem.file === name && problem.level === "error").length;
  const open = (name: string) => useStudio.setState({ file: name, jump: null });

  return (
    <>
      <nav className="files" aria-label="Files">
        <button aria-current={file === "story.json"} onClick={() => open("story.json")}>
          <Settings2 size={15} /> story.json {count("story.json") > 0 && <b>{count("story.json")}</b>}
        </button>
        {scripts.map((name) => (
          <button key={name} aria-current={file === name} onClick={() => open(name)}>
            <FileText size={15} /> {name.slice(7, -3)} {count(name) > 0 && <b>{count(name)}</b>}
          </button>
        ))}
        <button className="quiet" onClick={() => setNaming(true)}>
          <Plus size={15} /> Script
        </button>
      </nav>
      <div className="code">
        <CodeMirror
          key={file}
          ref={editor}
          value={texts[file] ?? ""}
          theme="none"
          height="100%"
          basicSetup={{ foldGutter: false, autocompletion: false, highlightActiveLine: true }}
          extensions={extensions}
          onCreateEditor={() => setReady((times) => times + 1)}
          onChange={(text) => type(file, text)}
          onUpdate={(update) => {
            if (update.selectionSet || update.docChanged) cursor(update.state.doc.lineAt(update.state.selection.main.head).number);
          }}
        />
      </div>
      <aside className="inspector">
        <Preview />
        <div className="inspector-body cheats">
          <h3>How to write it</h3>
          <pre>{`== morning_walk "Morning walk"
@place street
@show rin happy at left fade

The narrator says this.
rin sad: Rin says this, and looks sad.
rin: Only if. [if money >= 10]

* A choice -> another_scene
    @set money +10
-> another_scene [if met_cat]
@ending "Good company" Last words.`}</pre>
          <dl>
            {Object.entries(COMMANDS).map(([name, example]) => (
              <div key={name}>
                <dd>{example}</dd>
              </div>
            ))}
          </dl>
        </div>
      </aside>
      {naming && <NewScript onClose={() => setNaming(false)} />}
    </>
  );
}

function NewScript({ onClose }: { onClose: () => void }) {
  const { texts, project, type } = useStudio();
  const [name, setName] = useState("");
  const number = Object.keys(texts).filter((file) => file.endsWith(".vn")).length + 1;
  const file = slug(name, "-") && `${String(number).padStart(2, "0")}-${slug(name, "-")}`;
  return (
    <Dialog title="New script" onClose={onClose}>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!file) return;
          const path = `scenes/${file}.vn`;
          const id = freeName(slug(name), Object.keys(project.story.scenes));
          const place = Object.keys(project.library.places)[0];
          type(path, `== ${id}\n${place ? `@place ${place}\n` : ""}\n...\n\n@ending "The End"\n`);
          useStudio.setState({ file: path, jump: { line: 4 } });
          onClose();
        }}
      >
        <Field label="What this part of the story is called">
          <input autoFocus value={name} placeholder="The festival" onChange={(event) => setName(event.target.value)} />
        </Field>
        {file && <p className="hint">scenes/{file}.vn</p>}
        <div className="actions">
          <button className="button main" disabled={!file}>
            Create
          </button>
        </div>
      </form>
    </Dialog>
  );
}
