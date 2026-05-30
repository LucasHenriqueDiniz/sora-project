# vn-engine

A visual novel engine built with **React Native + Expo**, designed to run on Android, iOS and Web from a single codebase.

![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS%20%7C%20Web-blue)
![Stack](https://img.shields.io/badge/stack-React%20Native%20%2B%20Expo-blueviolet)
![Language](https://img.shields.io/badge/language-TypeScript-blue)

## Features

- **Scene engine** — data-driven dialog system with branching choices and flags
- **Audio system** — background music, sound effects and voice lines via `expo-av`
- **Character sprites** — multiple characters with swappable expressions
- **State management** — Zustand stores for game state, resources and flags
- **Main menu & HUD** — fully functional UI with settings screen
- **Toast notifications** — in-game feedback system
- **Phone HUD** — custom UI element for in-game interactions
- **Chapter system** — structured phases with multiple scenes each

## Stack

| Tech | Role |
|---|---|
| React Native + Expo SDK 52 | Cross-platform runtime |
| Expo Router | File-based navigation |
| TypeScript | Type safety |
| Zustand | State management |
| expo-av | Audio playback |
| expo-linear-gradient | UI effects |

## Project Structure

```
app/
  components/     # Reusable UI (DialogBox, CharacterSprite, HUD, ChoiceMenu...)
  scenes/         # Scene renderer
data/
  phases/         # Game content — chapters, scenes, dialogs, choices
  backgrounds/    # Background image mappings
  sounds/         # Audio asset mappings
lib/
  stores/         # Zustand stores (game, resources, flags)
  types/          # TypeScript types for the engine
assets/
  audio/          # Music, SFX, voice lines
  characters/     # Character sprite sheets
  backgrounds/    # Scene backgrounds
```

## Getting Started

```bash
npm install
npm start
```

Scan the QR code with **Expo Go** or run on an emulator:

```bash
npm run android
npm run ios
npm run web
```

## How the engine works

Scenes are defined as plain TypeScript objects — no special scripting language needed:

```ts
morning_start: {
  id: "morning_start",
  sceneBackground: backgrounds.street,
  playSoundOnStart: soundEffects.morning_ambience,
  dialog: [
    { characterId: "narrator", text: "It's a beautiful morning..." },
    { characterId: "protagonist", text: "I hope today will be a good day." },
  ],
  onSceneFinish: () => gameStore.goToNextScene("next_scene"),
},
```

Choices update flags and resources, and can branch the story dynamically:

```ts
choices: [
  {
    text: "Take the money",
    nextSceneId: "take_money_scene",
    onSelect: () => {
      resourceStore.addMoney(1000);
      flagStore.setFlag("tookMoney", true);
    },
  },
],
```
