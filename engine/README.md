# VN Engine

The half of [Sora Engine](../README.md) that plays the story: a visual novel engine for Android, iOS and the web, from one codebase.

- **Scenes:** dialogue, branching choices and endings, read from one JSON file.
- **Memory:** facts, money, friendships, and scenes that come back after a number of lines.
- **Saves:** progress is stored on every line and picked up from the title screen.
- **Sound:** music, effects and voice lines through `expo-av`, each with its volume.
- **Characters:** sprites with one picture per emotion, and entrance animations.

## Writing a scene

The [editor](../editor) writes this file for you. By hand, a scene in [`data/story.json`](data/story.json) looks like this:

```json
"money_scene": {
  "name": "Money on the ground",
  "background": "street",
  "lines": [
    { "text": "It's a ¥1000 bill! Someone must have dropped it." }
  ],
  "choices": [
    {
      "text": "Take the money",
      "to": "take_money_scene",
      "effects": { "money": 1000, "flags": { "took_money": true }, "notice": "You got ¥1000" }
    },
    { "text": "Leave it there", "to": "leave_money_scene" }
  ]
}
```

Without choices, `next` says where the scene goes, with a condition when it depends on what happened, and `ending` closes the story. Every field is described in [`lib/story/types.ts`](lib/story/types.ts).

Backgrounds, characters and sounds go by the names in [`data/library.json`](data/library.json). A new one also needs its `require` in `backgrounds.ts`, `characters.ts` or `sounds.ts`, because Metro only bundles files it can see in the code. A test checks that the lists match.

## Where things are

```
app/            the screen Expo opens
components/     title, stage, sprites, menus, ending
data/           the sample story and the library of art and sound
lib/
  story/        the story format, its rules and their tests
  player.ts     the current playthrough and its save
  audio.ts      music, effects and voices
```

## Running it

```bash
npm install
npm run web       # or: npm run android, npm run ios
npm test
npx tsc --noEmit
```
