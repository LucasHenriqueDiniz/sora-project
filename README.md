# Sora Engine

A visual novel maker in two halves, started in November 2024 as a test. It stopped early and is kept here as an archive.

| [`editor/`](editor) | [`engine/`](engine) |
|---|---|
| ![The editor, with two scenes of the sample story as nodes](docs/editor.webp) | ![The engine playing a scene: a girl in a café garden and a line of dialogue](docs/engine.webp) |
| Where the story would be written, on the desktop: projects, files, code tabs and a node view. | What plays the story, on phones and the web: dialogue, choices, flags, money, friendships, timed events and voices. |
| Tauri 2, Rust, React, TypeScript | Expo 52, React Native, TypeScript, Zustand |

## How far it got

- **Engine:** the sample story plays to its last line in the browser, and then there is no ending screen. Android and iOS share the same code, but were not tested again when the two halves were put together.
- **Editor:** it has the screens to create a project, open it and edit its files. The node view and the scene viewer only show the sample story.
- **Between the two:** nothing yet. The engine reads its story from [`engine/data`](engine/data), not from an editor project.

## Running it

```bash
# Engine, in the browser
cd engine
npm install
npm run web

# Editor: the interface in the browser, or the desktop app (needs Rust)
cd editor
yarn
yarn dev
yarn tauri dev
```

## Credits and license

The code is under the [Apache License 2.0](LICENSE). The art and the sound of the sample story belong to other people and keep their own terms, listed in [CREDITS.md](CREDITS.md). The music is for non-commercial use only.
