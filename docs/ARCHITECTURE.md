# How Sora is put together

One idea holds everything else up: **the story says what happens, and never how it looks.**

`rin sad: I lost it.` has a person, a feeling and some words. It says nothing about pictures, sizes or animations. So the same line works on the first day, when Rin is a doll with her name on it, and on the last, when she is a 3D body that lowers her eyes. Nobody has to go back and change the script when better art shows up, and nobody has to wait for art to write.

It is also what makes a visual novel cheap to make here. One picture for each person and one for each place are enough for a whole story: feelings, light and weather are the engine's work.

## The parts

```
stories/   a folder for each story: plain text, art and sound
   │
 core/     the rules, with no packages and no screen: read, check, play, draw
   ├────────────┬──────────────┐
engine/      editor/        sora.ts
the game     to see and     the same from a terminal,
             change it      for people and for AIs
```

The files are the truth. The editor, the running game and an AI with the folder open all read the same ones, and see what the others wrote about a second later.

## A story

**A scene is a straight run of steps.** A step is a line, a feeling, a sound, a change of light. The story only branches where a scene ends: it goes on, asks the player, or is over. And each scene starts on an empty stage.

Those two rules cost a few repeated words, and buy a lot. Any moment of any scene can be drawn without playing up to it. That is how the flow has a picture of every scene, how the editor shows the line under the cursor, and how a mistake can be pointed at with a file and a line.

**The story runs until something stops it.** There are three stops: a line to read, a game to play, a question to answer. Everything between two stops happens on the way to the second one. `core/run.ts` is that and little else, as pure functions: progress in, progress out. The engine, the editor, the tests and the command line all run on it.

**A system is a value and a way to show it.** Nothing in the engine knows what fishing or friendship is. There are values, conditions that ask about them, and a few ways to put them on the screen:

| To have | Use |
|---|---|
| Money, energy, hunger | A value shown as `money`, `number` or `bar`, and `always` to keep it on the screen |
| An inventory | Values shown as `item`. The bag is made of the ones the player has |
| Friendship, romance | A value shown as `friend` |
| A shop | A scene with choices that have a price: `[if coins >= 2]` and `@set coins -2` |
| A phone, a computer | `@chat`. What was said stays in the menu |
| A map, travel | A place with points on it, and scenes that go back to it |
| A calendar, time of day | A value shown as `date`, and the light of `@place` |
| A minigame, a puzzle, a fight | `@play`, which gives one value back |
| Exploring a room, looking for clues | A place with points on it, and conditions that take away the ones already seen |
| Little time to think | `-> caught after 6s`, after the choices |
| An opening, a scene in motion | `@play` with a video |
| A glossary, what we know about someone | `words` in `story.json`, and `about` of a person |
| The past, another world | `@timeline` |
| A route that opens the second time | A value with `keep` |

## What makes the art cheap

| Module | What it does |
|---|---|
| `core/moods.ts` | The feelings a script can name. For each one: the words that mean it in three languages, the mark and the movement for who has a single picture, and the face for a 3D body |
| `core/look.ts` | The light and the weather, as numbers. The engine, the editor and the pages all draw from the same ones |
| `core/standin.ts` | What takes the place of a picture that does not exist yet |
| `core/art.ts` | What there is, what nobody uses, and what is still to make |

`wanted` in `story.json` says what each missing thing should be. It is a list for whoever draws, or for an AI that makes pictures, and the stand-ins show it on the screen meanwhile.

A 3D body is a [VRM](https://vrm.dev/en/) file. The format is open, every body has the same names for its faces, and there are free programs to make one. Live2D was left out: its core is not open, and a game that uses it needs a license from its owner. The 3D code is big, so it lives in a file of its own (`engine/body/`), which is only loaded, and only goes into an exported game, when somebody in the story needs it.

## Games

A game is a web page in a single file: the one thing that anyone, or any AI, can make without learning this engine. It runs in a room apart: a frame with no access to the page around it in the browser, a WebView on a phone. It gets the values of the story, the options from the script and the pictures it asks for by name. It gives back one value. Nothing else goes in or out, so a game cannot break a story, and any game fits any story.

The three that come with the engine are in `core/games.ts`, written in the same way.

## The other rules

| Module | What it does |
|---|---|
| `core/types.ts` | What a story is, once read. Start here |
| `core/script.ts` | Reads and writes the script. Writing what was read gives the same text back, which is what lets the editor change a file someone else is writing |
| `core/project.ts` | A whole folder: `story.json`, the scripts and the names of the files |
| `core/check.ts` | Everything wrong with a story, each with its line and what to write instead |
| `core/explore.ts` | Plays every choice there is, to find the ways to each ending and the scenes nobody reaches |
| `core/tell.ts` | Plays a story as text |
| `core/direct.ts` | Turns pointing into script: dragging someone to the left writes `at left` where a person would |
| `core/flow.ts` | Where each scene goes in the flow: a band for each chapter and each timeline |
| `core/draw.ts`, `core/pages.ts` | One moment as a picture, and the cards and pages made of them |
| `core/album.ts` | What a story has to find, what the player found, and the flow with only the scenes they have been to |
| `core/merge.ts` | Joins what two hands wrote in the same file, and keeps the way each one lays out their script |
| `core/brief.ts` | What an AI with no access to the folder needs to know, and a way to read what it answers |
| `core/export.ts` | The whole game in one page |
| `core/disk.ts`, `core/pack.ts`, `core/browser.ts` | The only ones that touch files or other programs |

## The engine

Expo and React Native, so Android, iOS and the browser come from one codebase. It shows what `core/` says and has no rules of its own. The parts and how to run them are in [engine/README.md](../engine/README.md).

- `lib/player.ts` holds the playthrough: the progress, the lines before it, the saves. Every line saves by itself.
- `lib/bundle.ts` finds the story: packed in the app, inside an exported page, or sent by the editor.
- `lib/screen.ts` says how much room there is. In a browser, everything grows as one on a big screen. Ask it, and not React Native, for the size of the window.
- `lib/pad.ts` walks from button to button with the arrows, and turns a gamepad into keys. It finds the buttons by their role and by `testID`, so a new screen needs nothing from it.
- `components/Stage.tsx` puts together what is on the screen.

## The editor

React, in the browser or in a Tauri window. `src/store.ts` holds the text of `story.json` and of every script, as they are on the disk. What is on screen is read from those texts on every change, so the views can never disagree with each other or with the files.

- A change made by pointing goes through `edit()`. It changes a copy of the story, writes it back as script, and puts only the lines that came out different into the files. The spaces, the empty lines and the order someone chose stay as they were.
- A change typed in Script goes through `type()`, straight to the text.
- Undo keeps texts, so it covers both.
- Everything is saved by itself, 0.4 s after the last change. There is no save button.
- Once a second it asks when each file last changed. What another program wrote shows up by itself, and can be undone. When both wrote in the same script, both stay. If it was in the same line, the one on the screen stays, and Undo brings the other.
- A script with something that could not be read is never rewritten from the screen, because that would lose the line. It can only be changed as text until it is fixed.

| File | What it is |
|---|---|
| `FlowView.tsx` | The scenes, their pictures and their arrows. The layout comes from `core/flow.ts` and is never saved |
| `StageView.tsx` | One moment, as large as it fits: who is there, what they feel, what they say |
| `ArtView.tsx`, `StoryView.tsx` | The files with what is still to make, and `story.json` |
| `ScriptView.tsx` | The scripts as text, with completion and errors in place |
| `Inspector.tsx` | The scene step by step, next to the flow and the stage |
| `WithAI.tsx` | Takes the story to an AI that only talks, and brings back what it writes |
| `Player.tsx` | The real engine in a frame, with what the story remembers next to it |

`src/disk.ts` has two ways to the same files. In the browser, [`server.ts`](../editor/server.ts) serves the folder `stories/` of this repository, and only answers the editor's own page. On the desktop, [`main.rs`](../editor/src-tauri/src/main.rs) opens a folder anywhere on the computer. Both only write scripts, `story.json` and art in its place, and both write a second file first and then swap it in, so a crash halfway never leaves half a script.

**Play** runs the engine that `npm run build:player` leaves in `editor/public/player/`, with no story inside. The editor leaves the open story in `sessionStorage` under `sora:preview` and opens the engine with `?preview`. It follows the story as it changes, stays on the same line, and never touches the player's saves. **Export** writes that same engine, the story and the art it uses into a single page.

## Adding something

**First see if a value already does it.** Most systems need no code: see the table above.

**A game** needs no code here either: it is a page in the folder of the story.

**A screen that is the same in every story**, such as the album, goes in the engine alone. The story must not have to know about it.

**A new command** goes through `core/` in this order: `types.ts`, `script.ts` (read and write), `run.ts` (what it does), `check.ts`, a test, and [SCRIPT.md](SCRIPT.md). The compiler then points at what the engine and the editor still have to show. If it can only be drawn after playing, or if it branches in the middle of a scene, it does not fit: the flow, the stage and the check all rest on that.

## What it does not do

- A story in more than one language at once.
- Export with more than about 370 MB of art and sound, which is what one page holds. With 200 MB it opens in two seconds from the disk.
- 3D bodies inside the phone app. They show as pictures there.
