# How the editor works

**The files are the truth.** `src/store.ts` holds the text of `story.json` and of every script, as they are on disk. The scenes on screen are read from those texts with [`core/`](../core) on every change, so the views can never disagree with each other or with the files.

- A change made on screen goes through `edit()`. It changes a copy of the story, writes it back as script, and replaces only the files that came out different.
- A change typed in Script goes through `type()`, straight to the text.
- Undo keeps texts, so it covers both.
- Everything is saved by itself, 0.4 s after the last change. There is no save button.
- Once a second the editor asks when each file last changed. What another program wrote shows up by itself, and can be undone.
- A script with something that could not be read is never rewritten from the screen, because that would lose the line. It can only be changed as text until it is fixed.

## The views

| File | What it is |
|---|---|
| `MapView.tsx` | The scenes and their arrows. The layout is worked out in `layout.ts` and never saved |
| `BoardView.tsx` | Every picture of the story, with a search |
| `ScriptView.tsx` | The scripts as text, with completion and errors in place |
| `ArtView.tsx`, `StoryView.tsx` | The pictures and sounds, and `story.json` |
| `Inspector.tsx` | The selected scene, step by step |
| `Picture.tsx` | One moment of a scene, drawn from `core/run.ts` |
| `Player.tsx` | The real engine in a frame, with what the story remembers next to it |

## Where stories live

`src/disk.ts` has two ways to the same thing:

- **In the browser**, `npm run dev` serves the folder `stories/` of this repository through [`server.ts`](server.ts). It only writes scripts, `story.json`, and art in its place, and only for the editor's own page.
- **On the desktop**, a story is a folder anywhere on the computer. [`src-tauri/src/main.rs`](src-tauri/src/main.rs) moves the files and knows nothing about what they mean.

Both write a second file first and then swap it in, so a crash halfway never leaves half a script.

## The Play button

`npm run build:player` exports the engine to `public/player/`. Do it again after a change in `engine/`. It is built with no story inside. The contract between the two is in the [engine's README](../engine/README.md#inside-the-editor).

## The Export button

[`core/export.ts`](../core/export.ts) takes the same build of the engine and writes it, the story and the art it uses into a single page. The editor saves it in the Downloads folder, and never over a file that is there. `node sora.ts export` does the same from the command line.
