# The engine

The half of [Sora Engine](../README.md) that plays a story, on Android, iOS and the web from one codebase.

It has no rules of its own: what a story can do is in [`core/`](../core), and what every game has by itself is [in the guide](../docs/SCRIPT.md#what-every-game-has-by-itself).

## Running it

```bash
npm install
SORA_STORY=tour npm run web        # or: npm run android, npm run ios
SORA_STORY=tour npm run build      # the game for the browser, in dist/
```

`SORA_STORY` is the name of a folder of `stories/`, and can be left out when there is only one. Each of these first packs that story into `story/`, because Metro only bundles files it can see in the code. That folder is made by `node ../sora.ts pack`: change the story in `stories/` instead.

## An Android app

```bash
npm run apk -- my-story          # a folder of stories/. The app goes to ../out/
```

It is built on this computer, with no account and nothing sent anywhere. It needs the Android SDK, with `ANDROID_HOME` pointing at it, and Java 17 or 21. The first time downloads about 1 GB. Each story gets its own name and id, so two of them can be on the same phone. `--arm32` builds only for old phones, which is quicker: 20 minutes the first time here, and 9 after that.

The app is signed with a test key: good to install by hand, not for a store.

## Where things are

```
App.tsx         loads the fonts and picks the screen
components/     title, stage, people, menus, log, saves, ending
lib/
  bundle.ts     the packed story, or the one the editor sends
  player.ts     the current playthrough, its saves and its log
  audio.ts      music, sounds and voices
  screen.ts     how much room there is
  pad.ts        the arrows and the gamepad, in a browser
  settings.ts   what the player chose
  words.ts      what the engine itself says, in each language
body/           people in 3D, built apart into public/body.js
```

A file that ends in `.web.tsx` is the same part for the browser. There, a minigame opens in a frame and a person can have a 3D body. On a phone, a minigame opens in a WebView, and `node sora.ts faces <person>` turns the 3D body into pictures.

## Inside the editor

The editor opens the engine with `?preview`, and leaves the open story in `sessionStorage` under `sora:preview`. The engine follows it as it changes, stays on the same line, and never touches the player's saves.
