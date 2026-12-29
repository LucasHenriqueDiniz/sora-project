# Working on Sora Engine

A visual novel maker. A story is a folder of plain scripts, `core/` knows the rules, `engine/` plays it and `editor/` shows and edits it. The idea behind it: **the story says what happens, and never how it looks.**

| Folder | What it is |
|---|---|
| `stories/` | The stories. Writing one never needs a change anywhere else |
| `core/` | Reads, checks, plays and draws a story. Plain TypeScript with no packages. The other parts all use it |
| `sora.ts` | The command line, on top of `core/` |
| `engine/` | The game: Expo, for phones and the browser |
| `editor/` | The editor: React, in the browser or in a Tauri window |

Everything in the repository is in English. A story is in whatever language its writer wants.

## Writing or changing a story

The format is in [docs/SCRIPT.md](docs/SCRIPT.md). Read it whole before the first script. `stories/tour` has one small scene for each thing the engine does, to copy from. Then go around this loop, with the name of the story at the end of each command:

1. Look at what there is: `node sora.ts map my-story`, and `node sora.ts art my-story --png out/art.png` for the pictures with their names. The names of the files are the names to use.
2. Write in `scenes/*.vn`. A new story starts with `node sora.ts new stories/my-story My Story`.
3. `node sora.ts check my-story` until there are no errors. Each problem has its file and line, and says what to write.
4. `node sora.ts routes my-story` to see that every ending can be reached. It gives one way to each, as the `--pick` that plays it.
5. `node sora.ts play my-story --pick 1,2` to read one path as the player does. `--pick` is what they do, in order: the number of a choice, `late` when nobody picks in time, `name=June` for a question, `fish=3` for a game. `--from 02-school:14` starts at a line, and `--set money=100` changes a value first.
6. **Look at it.** `node sora.ts flow my-story --png out/flow.png` has every scene with its pictures and where it goes, and `--lines` adds all that is said. A long story comes out as more than one picture. `--scene a,b` draws only some.
7. `node sora.ts photo my-story --from 02-school:14 --phone --png out/line.png` is the real game at one line. The first one builds the engine, which needs `npm install` inside `engine/`.

The ones with pictures need Edge or Chrome. Apart from `photo`, `export`, `faces` and `edit`, nothing needs an install.

Someone may have the story open in the editor. It picks up what you write in about a second, and what they change there comes back to the same files. Read a script again before you change it.

### What makes a good one

- Name the feeling in the line, `rin worried: ...`, whenever it changes. It costs one word, and it is what makes people look alive.
- Give each scene its light and its weather. A place seen at sunset and then at night needs no second picture.
- Short lines, one thought each. Two people talking is better than one explaining.
- A choice should change something the player notices later: a value, a line, a scene.
- Use the systems when the story asks for them, and only then: a map to walk around, messages, an item that opens a door, a game where something is at stake.

### Art

Do not invent art that is not there. A person or a place with no file is drawn by the engine, so write on, and say what it should be in `wanted` of `story.json`: that is the list someone will draw from. Whatever comes from outside needs a license that allows it, a line in [CREDITS.md](CREDITS.md) and one in `credits` of `story.json`. Art copied from another story here only needs the second.

A game is one HTML file in `games/`. [docs/SCRIPT.md](docs/SCRIPT.md#making-a-game) has all it needs.

## Changing the code

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) first. In short:

- **A rule of the story** (a new command, a new check) goes in `core/`, with a test. In order: `types.ts`, `script.ts` (read and write), `run.ts` (what it does), `check.ts`, `docs/SCRIPT.md`. The compiler then points at what the engine (`lib/player.ts`, `components/Stage.tsx`) and the editor (`StageView.tsx`, `Inspector.tsx`) still have to handle.
- Writing what was read has to give the same script back. The editor depends on it, and a test holds it.
- A scene stays a straight run of steps. Do not add branches in the middle: the flow, the stage and the check all rest on that.
- `core/` stays free of packages, and only `disk.ts`, `pack.ts` and `browser.ts` touch files or other programs.

| To check | Run |
|---|---|
| The rules | `npm test`. GitHub runs it on every pull request, with `check` on every story |
| Types | `npx tsc --noEmit` inside `engine/` and inside `editor/`, which also covers `core/` |
| The game in the browser | `npm run web` inside `engine/`, with `SORA_STORY` set to the name of a story |
| The editor in the browser | `npm start`, at `localhost:1420`. `SORA_STORIES` opens another folder of stories, to try things without touching the ones here |
| Play, inside the editor | `npm run build:player` inside `editor/` after a change to `engine/` or `core/`. `npm start` does it by itself |

`engine/story/`, `engine/public/body.js`, `editor/public/player/` and `out/` are made by commands. Do not edit them.
