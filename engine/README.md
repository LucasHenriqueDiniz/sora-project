# The engine

The half of [Sora Engine](../README.md) that plays a story, on Android, iOS and the web from one codebase.

- **Reading:** text letter by letter, a log of what was said, going back a line, automatic pages, and skipping what was already read.
- **Saves:** every line is saved by itself, and there are slots to save by hand.
- **Settings:** text size and speed, and the volume of music, sounds and voices.
- **Endings:** the title screen lists the ones already found.

## Running it

```bash
npm install
npm run web                                         # or: npm run android, npm run ios
SORA_STORY=../stories/my-story npm run web          # with more than one story
npm run build                                       # the game for the browser, in dist/
```

Each of these first packs a story into `story/`, because Metro only bundles files it can see in the code. That folder is made by `node ../sora.ts pack`: change the story in `stories/` instead.

## An Android app

```bash
npm run apk                      # the sample, in ../out/
npm run apk -- my-story          # another one of stories/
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
  settings.ts   what the player chose
```

What a story can do is in [`core/`](../core), not here. This half only shows it.

## Inside the editor

The editor opens the engine with `?preview`, and leaves the open story in `localStorage` under `sora:preview`. The engine follows it as it changes, stays on the same line, and never touches the player's saves.
