# VN Engine

The half of [Sora Engine](../README.md) that plays the story: a visual novel engine for Android, iOS and the web, from one codebase.

- **Scenes:** dialogue with branching choices, written as plain TypeScript objects.
- **Memory:** flags, money, friendships and events that fire after a number of scenes or a stretch of time.
- **Sound:** music, effects and voice lines through `expo-av`.
- **Characters:** sprites with one picture per emotion, and entrance animations.
- **Interface:** main menu, settings, a phone menu and short notices.

## Writing a scene

No scripting language, only data:

```ts
money_scene: {
  id: "money_scene",
  sceneBackground: backgrounds.street,
  dialog: [
    { characterId: "narrator", text: "It's a ¥1000 bill! Someone must have dropped it." },
  ],
  choices: [
    {
      text: "Take the money",
      nextSceneId: "take_money_scene",
      onSelect: () => {
        useResourceStore.getState().addMoney(1000);
        useFlagStore.getState().setFlag("tookMoney", true);
      },
    },
  ],
},
```

## Where things are

```
app/
  components/   dialogue box, choices, sprites, menus
  scenes/       the scene player
data/
  phases/       the sample story, one file per chapter
  *.ts          the list of backgrounds, characters and sounds
lib/
  stores/       Zustand stores: game, flags, money, events, timers, settings
  types/        what a scene, a choice and a character are made of
```

## Running it

```bash
npm install
npm run web       # or: npm run android, npm run ios
npx tsc --noEmit
```
