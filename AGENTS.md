# Working on Sora Engine

A visual novel maker. A story is a folder of plain scripts, `core/` knows the rules, `engine/` plays it and `editor/` shows and edits it.

| Folder | What it is |
|---|---|
| `stories/` | The stories. Writing one never needs a change anywhere else |
| `core/` | Reads, checks, plays and draws a story. Plain TypeScript with no packages. The other parts all use it |
| `sora.ts` | The command line, on top of `core/` |
| `engine/` | The game: Expo, for phones and the browser |
| `editor/` | The editor: React, in the browser or in a Tauri window |

Everything in the repository is in English.

## Writing or changing a story

The format is in [docs/SCRIPT.md](docs/SCRIPT.md). Read it before the first script. Then go around this loop:

1. Look at what there is: `node sora.ts map`, and `ls` the folders of art and sound. The names of the files are the names to use.
2. Write in `scenes/*.vn`.
3. `node sora.ts check` until it says nothing. Each problem has its file and line, and says what to write.
4. `node sora.ts routes` to see that every ending can be reached. It gives one way to each, as the `--pick` that plays it.
5. `node sora.ts board --png out/board.png` and **look at the picture**. It has every line of the story as the player sees it, except that a value stays as `{money}`: nobody played, so it has none yet. `--scene a,b` draws only some.
6. `node sora.ts play --pick 1,2` to read one path as the player does. `--from 02-school:14` starts at a line and `--set money=100` changes a value first.

`node sora.ts export` puts the finished game in one page, in `out/`. It needs the engine built once, with `npm run build:player` inside `editor/`.

With more than one folder in `stories/`, say which one last: `node sora.ts check stories/my-story`. No command needs an install. `board --png` needs Edge or Chrome.

Someone may have the story open in the editor. It picks up what you write in about a second, and what they change there comes back to the same files. Read a script again before you change it.

Do not invent art. If the story needs a picture that is not there, use one that is and say what is missing. Whatever comes from outside needs a license that allows it, a line in [CREDITS.md](CREDITS.md) and one in `credits` of `story.json`. Art copied from another story here only needs the second.

## Changing the code

- **A rule of the story** (a new command, a new check) goes in `core/`, with a test. In order: `types.ts`, `script.ts` (read and write), `run.ts` (what it does), `check.ts`, `docs/SCRIPT.md`. The compiler then points at what the engine (`lib/player.ts`, `components/Stage.tsx`) and the editor (`Inspector.tsx`) still have to handle.
- Writing what was read has to give the same script back. The editor depends on it, and a test holds it.
- A scene stays a straight run of steps. Do not add branches in the middle: the board, the map and the previews all rest on that.
- `core/` stays free of packages, and only `disk.ts` and `pack.ts` touch files.

| To check | Run |
|---|---|
| The rules | `npm test`. GitHub runs it on every pull request, with `check` on every story |
| Types | `npx tsc --noEmit` inside `engine/` and inside `editor/`, which also covers `core/` |
| The game in the browser | `npm run web` inside `engine/` |
| The editor in the browser | `npm run dev` inside `editor/`, at `localhost:1420` |
| Play, inside the editor | `npm run build:player` inside `editor/` after any change to `engine/` |

`engine/story/`, `editor/public/player/` and `out/` are made by commands. Do not edit them.
