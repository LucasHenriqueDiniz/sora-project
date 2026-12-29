# How the editor works

## A project on disk

```
My story/
├── My story.sora   name, author and id of the project
└── story.json      the whole story, in the engine's format
```

`src-tauri/src/main.rs` has the four commands the editor uses: suggest a folder, create, open and save. Creating refuses a folder that already has something in it. Saving writes a temporary file first and then swaps it in.

In the browser there is no disk, so `src/studio/storage.ts` keeps projects in `localStorage` behind the same functions.

## The screens

Everything on screen is in `src/studio/`:

- `store.ts` holds the open story, the undo history and the selection. Every change goes through `edit()`.
- `NodesView.tsx`, `CodeView.tsx` and `Inspector.tsx` are three ways to change that same story.
- `Preview.tsx` draws one line of the selected scene. `PlayOverlay.tsx` runs the real engine in a frame.

The story format, its checks and the art come straight from `../engine`, so the two halves cannot drift apart.

## The Play button

`npm run build:player` exports the engine to `public/player/`. The editor leaves the story in `localStorage` and opens that page with `?preview`. In a preview the engine never touches the player's save.
