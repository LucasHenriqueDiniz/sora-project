# Sora Engine

A visual novel maker for people and for AIs. The story says what happens, and never how it looks. The engine takes care of the rest.

![The editor: the story as a flow, each scene with its picture and an arrow to the next one](docs/flow.webp)

```
== station "The last train"
@place station at night with rain

rin worried: Did we miss it?
kai happy: There's one more. Look!
@play timing doors level=2
kai laughing: We made it! [if doors]

* Sit next to Rin -> train
    @set rin_likes +5
* Look out of the window -> window
-> window after 8s
```

Nobody had to put Rin on the screen, draw the station at night or make it rain. A person comes in when a line says what they feel. `@play` opens a minigame, and the last line is for whoever takes too long to choose.

## Cheap to make

- **People:** a name is enough to start. With one picture, the engine shows every feeling with a mark and a movement. With one picture for each feeling, it uses them. With a 3D body, which the free [VRoid Studio](https://vroid.com/en/studio) makes, every feeling comes ready, and they breathe, blink and move their lips.
- **Places:** one picture for each. Morning, sunset, night, rain and snow are the engine's work.
- **No art at all** on the first day. The engine draws whatever is missing, and keeps the list of what is still to make.

![The same line of the script before and after the art](docs/art.webp)

## What it does

- **Shows the whole story as a flow.** Every scene is a picture, every choice an arrow, every chapter and timeline a band. Drop an arrow on nothing, and there is a new scene.
- **Lets you direct by pointing.** On the Stage you click a feeling, drag someone to the left, change the light, and type the line on the screen it belongs to.
- **Has what a real visual novel needs:** maps to walk around, phone and computer chats, a bag, friendships, money, a calendar, choices with little time, videos, minigames, chapters and other timelines.
- **Lets an AI work next to you.** It writes in the same files, and the open editor shows it in about a second. For an AI that only talks, a button copies all it has to know, and another one brings back what it wrote.
- **Finds mistakes before the player does:** scenes nobody reaches, names that do not exist, ways that lead nowhere. Each one with its file, its line and what to write instead.
- **Gives the player what they expect:** saves, a log, skip, an album, the routes they took, and more, [with no work for you](docs/SCRIPT.md#what-every-game-has-by-itself).
- **Exports the game as one file.** Send it to someone, and they open it in the browser, with nothing to install and no internet. It can be an [Android app](engine/README.md#an-android-app) too.

![Directing on the Stage: the picture, the feelings under it, and the scene step by step on the right](docs/stage.webp)

![On a phone: a scene, a map, a chat, a minigame and the routes of the player](docs/phones.webp)

## Starting

You need [Node](https://nodejs.org) 22.18 or newer.

```bash
npm start
```

The first time, it gets the packages of the engine and of the editor, which takes some minutes. Then the editor opens at `localhost:1420`, with the stories in `stories/`. Start with **A Tour of Sora**, which shows one thing in each scene.

To have it as a desktop app, with stories anywhere on the computer, install [Rust](https://www.rust-lang.org/tools/install) too, and run `npm run tauri dev` inside `editor/`.

## With an AI

Open this folder in Claude Code, Codex, or any other AI that can read files and run commands, and ask for a story. [AGENTS.md](AGENTS.md) tells it how to work here. It writes the script, and then checks and looks at it with commands that need nothing installed:

```bash
node sora.ts new stories/my-story My Story
node sora.ts check my-story                        # what is wrong, with the file and the line
node sora.ts routes my-story                       # every ending, and the choices that lead to it
node sora.ts play my-story --pick 1,2              # reads one path as text
node sora.ts flow my-story --png out/flow.png      # the whole story in pictures
```

`node sora.ts` alone lists all of them. [docs/SCRIPT.md](docs/SCRIPT.md) has all that a script can say, for people and for AIs.

## How it is put together

| Folder | What it is |
|---|---|
| [`stories/`](stories) | The stories: a tour of what the engine does, and a small one with art, music and three endings |
| [`core/`](core) | The rules: reads, checks, plays and draws a story. Plain TypeScript with no packages |
| [`engine/`](engine) | The game, with Expo and React Native |
| [`editor/`](editor) | The editor, with React, and Tauri for the desktop |

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) says why it is like this, and where to add something.

## What is missing

- A story is in one language. To translate it, copy its folder.
- There is no screen of its own for a shop, for crafting or for dressing up. The guide [has recipes](docs/SCRIPT.md#recipes) that make them out of choices and values.
- On a phone app, people in 3D show as pictures.
- The Android app was only tried on one phone, with Android 10. iOS shares the code of the game, and was never tried.
- The desktop app was only tried on Windows, and has no installer to download.

## Credits and license

The code is under the [Apache License 2.0](LICENSE). The art, the sound and the fonts belong to other people and keep their own terms, listed in [CREDITS.md](CREDITS.md). The music of the sample is for non-commercial use only.
