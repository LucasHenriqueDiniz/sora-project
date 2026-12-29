# Sora Engine

A visual novel maker where the story is plain text. You see all of it on screen, and an AI can write it next to you in the same files.

![The editor: the scenes joined by arrows, and the selected one open on the right](docs/editor.webp)

```
== cat_in_a_box
@place street
@show cat

You notice a small box by the side of the road.

* Help the cat -> help_cat
    @set cat_bond +1
* Ignore it and go to school -> school_gate [if not met_cat]
```

## What it does

- **Shows the story four ways:** a map of the scenes, a board with every picture of it, the script itself, and the scene you are editing. Change any of them and the others follow.
- **Keeps up with the files.** Something else writes a script, an AI for example, and the open editor shows it in about a second. Even the running game does, on the same line.
- **Plays the real game** from the title or from any line, at the size of a computer or a phone, with what the story remembers on the side.
- **Exports the game as one file.** Send it to someone and they open it in the browser, with nothing to install and no internet.
- **Finds mistakes before the player does:** scenes nobody reaches, names that do not exist, faces that would not show. Each one with its file, its line, and what to write.
- **Gives the reader what they expect:** a log, going back, skipping what was read, automatic pages, save slots, text size and volumes, and a list of endings.

![The board: each scene in a row, with its lines as the player sees them](docs/board.webp)

![The game at phone size](docs/engine.webp)

## Starting

You need [Node](https://nodejs.org) 22.18 or newer.

```bash
cd engine && npm install && cd ../editor
npx yarn
npm run build:player     # puts the game inside the editor, for the Play button
npm run dev              # the editor, at localhost:1420, with the stories in stories/
```

`npm run tauri dev` opens it as a desktop app instead, with stories anywhere on the computer. That one needs [Rust](https://www.rust-lang.org/tools/install) too.

To get a game out, press Export in the editor. The whole game becomes one page in your Downloads folder.

## Without the editor

The same rules run from the command line, with nothing to install:

```bash
node sora.ts check                       # what is wrong, with the file and the line
node sora.ts routes                      # every ending, and the choices that lead to it
node sora.ts play --pick 1,2             # reads a path as text
node sora.ts board --png out/board.png   # the whole story in one picture
node sora.ts export                      # the whole game in one file, in out/
node sora.ts new stories/my-story "My Story"
```

[docs/SCRIPT.md](docs/SCRIPT.md) has the whole script. [AGENTS.md](AGENTS.md) is the guide for an AI, and a good summary for a person.

## How it is put together

| Folder | What it is |
|---|---|
| [`stories/`](stories) | The stories. The sample has 26 scenes and three endings |
| [`core/`](core) | The rules: reads, checks, plays and draws a story. No packages |
| [`engine/`](engine) | The game. Expo, React Native |
| [`editor/`](editor) | The editor. React, and Tauri for the desktop. [How it works](editor/ARCHITECTURE.md) |

## What is missing

- The Android app was only tried on one phone, with Android 10. iOS shares the code of the game but was never tried.
- The desktop app was only tried on Windows, and has no installer to download.
- There is no translation of stories, and no moving pictures.

## Credits and license

The code is under the [Apache License 2.0](LICENSE). The art, the sound and the fonts belong to other people and keep their own terms, listed in [CREDITS.md](CREDITS.md). The music of the sample is for non-commercial use only.
