# Sora Engine

A small visual novel maker: write the story in one half, play it in the other. It started in November 2024 as a test and is kept as a base to build on, not as a finished product.

| [`editor/`](editor) | [`engine/`](engine) |
|---|---|
| ![The editor: scenes joined by arrows, and the selected scene open on the right](docs/editor.webp) | ![The engine at phone size: the title, Rin on the street, and a choice about a cat in a box](docs/engine.webp) |
| Where the story is written, on the desktop. | What plays it, on phones and in the browser. |
| Tauri 2, Rust, React, TypeScript | Expo 52, React Native, TypeScript, Zustand |

## What works

- **Engine:** the sample story plays from the title to one of its three endings. It saves on every line and picks up from there, and text speed, page turning and volumes can be changed.
- **Editor:** create a project, open it, write scenes, lines, choices and conditions, undo, and save. The scene map, the preview and the code view all show the open project.
- **Between the two:** the editor's Play button runs the story in the real engine, saved or not, from the title or from the selected scene.

![The ending screen in the browser](docs/ending.webp)

## What does not

- Stories can only use the art, music and voices that come with the engine. There is no way to import your own from the editor.
- The editor does not export a game. To ship a story, copy its `story.json` over [`engine/data/story.json`](engine/data/story.json) and build the engine.
- The engine was tested in the browser, at phone and desktop sizes. Android and iOS share the code but have not been tried on a device.
- The desktop app was only tried on Windows.

## How it fits together

A story is one JSON file: scenes, lines, choices, conditions, and what each choice changes. [`engine/lib/story`](engine/lib/story) defines the format and the rules, as plain functions that both halves use.

## Running it

The engine, in the browser:

```bash
cd engine
npm install
npm run web
```

The editor. Install the engine first, because `build:player` puts it inside the editor for the Play button:

```bash
cd editor
npx yarn
npm run build:player
npm run dev            # in the browser, at localhost:1420. Projects stay in the browser.
npm run tauri dev      # the desktop app. Needs Rust. Projects are folders on the computer.
```

The tests of the story rules, with Node 22.18 or newer: `npm test` inside `engine`.

## Credits and license

The code is under the [Apache License 2.0](LICENSE). The art, the sound and the fonts belong to other people and keep their own terms, listed in [CREDITS.md](CREDITS.md). The music is for non-commercial use only.
