import { autocompletion, type CompletionContext } from "@codemirror/autocomplete";
import { json } from "@codemirror/lang-json";
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from "@codemirror/language";
import { lintGutter, setDiagnostics } from "@codemirror/lint";
import { EditorView, type ViewUpdate } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import CodeMirror, { type ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { FileText, Plus, Settings2 } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BUILT_IN } from "@core/games.ts";
import { changes } from "@core/merge.ts";
import { MOODS } from "@core/moods.ts";
import { COMMANDS, slug } from "@core/script.ts";
import { LIGHTS, MOVES, SPOTS, TRANSITIONS, WEATHERS } from "@core/types.ts";
import { placesNow } from "./art";
import { Preview } from "./Inspector";
import { freeName, useStudio } from "./store";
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
  const names = (list: readonly string[]) => (list.length ? { from: context.pos - word.length, options: [...new Set(list)].map((label) => ({ label })) } : null);
  const people = Object.keys(story.people);
  const faces = (who: string) => [...Object.keys(library.people[who] ?? {}), ...Object.keys(MOODS)];

  if (/^\s*@\w*$/.test(before)) return { from: context.pos - word.length, options: Object.entries(COMMANDS).map(([label, detail]) => ({ label, detail })) };
  if (/->\s*[\w-]*$/.test(before) || /@later\s+(\d+|stop)\s+[\w-]*$/.test(before)) return names(Object.keys(story.scenes));
  if (/^\s*\*.* at [\d.]+,[\d.]+ with ([\w-]+,? )*[\w-]*$/.test(before)) return names(people);
  if (/\[if (.* and )?(not )?\w*$/.test(before) || /@set\s+\w*$/.test(before) || /\{\w*$/.test(before)) return names(Object.keys(story.values));
  const command = /^\s*@(\w+)\s+(.*)$/.exec(before);
  if (command) {
    const [, name, rest] = command;
    const at = rest.split(/\s+/).length;
    if (name === "place") {
      if (at === 1) return names(placesNow().map((place) => place.id));
      if (/\bat [\w-]*$/.test(rest)) return names(LIGHTS);
      if (/\bwith [\w-]*$/.test(rest)) return names(WEATHERS);
      return names(["at", "with", ...TRANSITIONS]);
    }
    if (name === "hide") return names(["all", ...people]);
    if (name === "zoom") return names(["out", ...people]);
    if (name === "chat") return names(at === 1 ? ["end", ...people] : ["on computer"]);
    if (name === "play") return names(at === 1 ? [...Object.keys(library.games), ...Object.keys(BUILT_IN), ...Object.keys(library.videos)] : Object.keys(story.values));
    if (name === "ask") return at === 1 ? names(Object.keys(story.values).filter((value) => typeof story.values[value].start === "string")) : null;
    if (name === "show") {
      if (at === 1) return names(people);
      if (/\bat [\w-]*$/.test(rest)) return names(SPOTS);
      return names([...faces(rest.split(/\s+/)[0]), "at", ...MOVES.filter((move) => move !== "fade")]);
    }
    if (name === "music") return names(at === 1 ? ["stop", ...Object.keys(library.music)] : ["loop"]);
    if (name === "sound") return names(Object.keys(library.sounds));
    if (name === "voice") return names(Object.keys(library.voices));
    return null;
  }
  const speaker = /^([a-z][\w-]*) [\w-]*$/.exec(before);
  if (speaker && story.people[speaker[1]]) return names(faces(speaker[1]).map((face) => `${face}:`));
  if (/^[a-z][\w-]*$/.test(before)) return names(people.flatMap((id) => [`${id}:`, id]));
  return null;
}

/** The editor of text only has one kind of line break. A file written on Windows may have the other. */
const lined = (text: string) => text.replace(/\r\n/g, "\n");

/** Changes only the lines that are not the same, so the cursor stays where it is. */
function bringIn(view: EditorView, text: string) {
  const [before, after] = [view.state.doc.toString().split("\n"), text.split("\n")];
  const { doc } = view.state;
  const start = (line: number) => (line < before.length ? doc.line(line + 1).from : doc.length);
  const edits = changes(before, after).map(({ a: [from, to], b }) => {
    const lines = after.slice(...b);
    // The last lines have no line break after them, but the one before.
    if (to < before.length) return { from: start(from), to: start(to), insert: lines.map((line) => `${line}\n`).join("") };
    return from ? { from: start(from) - (from < before.length ? 1 : 0), to: doc.length, insert: lines.map((line) => `\n${line}`).join("") } : { from: 0, to: doc.length, insert: lines.join("\n") };
  });
  if (edits.length) view.dispatch({ changes: edits });
}

/** The story as text, with its picture on the right following the cursor. */
export default function ScriptView() {
  const { texts, file, jump, problems } = useStudio();
  const [naming, setNaming] = useState(false);
  const editor = useRef<ReactCodeMirrorRef>(null);
  const [ready, setReady] = useState(0);
  const text = lined(texts[file] ?? "");
  const scripts = Object.keys(texts).filter((name) => name.endsWith(".vn")).sort();
  const extensions = useMemo(
    () => [...(file.endsWith(".vn") ? [language, autocompletion({ override: [complete] })] : [json()]), syntaxHighlighting(colors), lintGutter(), EditorView.lineWrapping],
    [file]
  );

  // What changed somewhere else, or came back with Undo.
  useLayoutEffect(() => {
    const view = editor.current?.view;
    if (view) bringIn(view, text);
  }, [text, file, ready]);
  const onChange = useCallback(
    (now: string) => {
      const { texts, type } = useStudio.getState();
      const before = texts[file] ?? "";
      if (now !== lined(before)) type(file, before.includes("\r\n") ? now.replace(/\n/g, "\r\n") : now);
    },
    [file]
  );
  const onUpdate = useCallback((update: ViewUpdate) => {
    if (update.selectionSet || update.docChanged) useStudio.getState().cursor(update.state.doc.lineAt(update.state.selection.main.head).number);
  }, []);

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
          value={text}
          theme="none"
          height="100%"
          basicSetup={{ foldGutter: false, autocompletion: false, highlightActiveLine: true }}
          extensions={extensions}
          onCreateEditor={() => setReady((times) => times + 1)}
          onChange={onChange}
          onUpdate={onUpdate}
        />
      </div>
      <aside className="inspector">
        <Preview />
        <div className="inspector-body cheats">
          <h3>How to write it</h3>
          <pre>{`== morning_walk "Morning walk"
@place street at sunset with rain
@show rin happy

The narrator says this.
rin sad: Rin says this, and looks sad.
rin: Only if. [if money >= 10]

* A choice -> another_scene
    @set money +10
* Another -> a_third_scene`}</pre>
          <p>
            Instead of choices, a scene can go on with <code>{"-> another_scene"}</code>, or end the story with <code>@ending "Good company" Last words.</code>
          </p>
          <h3>Commands</h3>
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
  // One past the last, so it never takes the place of a file that is there.
  const number = Math.max(0, ...Object.keys(texts).map((file) => Number(/^scenes\/(\d+)/.exec(file)?.[1] ?? 0))) + 1;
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
          const place = placesNow()[0]?.id;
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
