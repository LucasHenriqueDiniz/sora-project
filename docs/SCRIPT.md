# Writing a story

A story is a folder of plain text. Say who is in it and where it happens, and then just tell it: what someone says, what they feel, where they go. The engine takes care of how that looks.

```
stories/my-story/
├── story.json                title, people, values
├── scenes/01-morning.vn      the script, in as many files as you like
├── places/street.webp        @place street
├── people/rin/happy.webp     rin happy: Hello!
├── items/old_key.webp        a value called old_key, that the player carries
├── games/fishing.html        @play fishing
├── videos/opening.mp4        @play opening
├── music/jazzy.mp3           @music jazzy
├── sounds/school-bell.mp3    @sound school-bell
└── voices/hello.mp3          @voice hello
```

The name of a file is the name the script uses, so nothing is registered anywhere. Names take letters, numbers, `-` and `_`.

**No picture is needed to start.** The engine draws a place or a person that has none, with the name on it, and `check` keeps the list of what is still to make. Write first, draw later.

## A whole script

```
// Notes start like this. The player never sees them.

== morning_walk "Morning walk"
@chapter Chapter 1: Morning
@place street at morning
@music jazzy
@show rin

It's a beautiful morning.
rin happy: I hope today will be a good day.
Something shines on the ground. It's a ¥1000 bill!

* Take the money -> finders_keepers
    @set money +1000
    @notice You got ¥1000
* Leave it there -> honest
* Ask Rin -> ask_rin [if rin_likes >= 5]

== honest
@place street at morning

rin proud: You did the right thing.
@set rin_likes +5

-> good_day [if saved_cat and money >= 100]
-> plain_day

== plain_day
@place street at sunset with rain

The day goes by.

@ending "A quiet day" Nothing happened, and that was fine.
```

(`finders_keepers`, `ask_rin` and `good_day` are left out here. `check` would say so.)

## Scenes

A scene starts with `== its_id "Its name"`. The name is only for people, and can be left out: `morning_walk` reads as "Morning walk".

**A scene runs straight from top to bottom, and only branches at its end.** That is what lets every picture of the story be drawn without playing it. What depends on a choice goes in the scene the choice leads to.

**A scene starts on an empty stage.** It says its place and who is there again, even when the scene before was in the same spot. The music is the exception: it goes on until another `@music`.

A scene ends in one of three ways:

| Ending | Written |
|---|---|
| Goes on | `-> next_scene`. With conditions, one per line, the first that holds wins. Leave the last one without a condition |
| Asks | `* What the player picks -> scene`, once per choice. They show up on the last line of the scene |
| Ends the story | `@ending "Title" The text under it.` |

Indented under a choice goes what picking it does: `@set`, `@notice`, `@sound` and `@later`. Nothing else, because the scene is over by then.

**When there is no time to think**, say under the choices where the story goes if nobody picks, and after how long. A bar runs out while the player decides.

```
@place hallway at dark

Someone is coming up the stairs!

* Hide under the bed -> under_the_bed
* Lock the door -> locked_in
-> caught after 6s
```

## Lines

| Written | Means |
|---|---|
| `It's a beautiful morning.` | The narrator |
| `rin happy: Hello.` | Rin, who is happy from here on. If she was not there, she comes in |
| `rin: Hello.` | Rin, who goes on feeling the same |
| `You have {money}.` | The value goes in the text, without its unit: write `¥{money}` |
| `That was *so* close. **Run!**` | Italics and bold |
| `\rin: is how a line starts.` | `\` keeps a line of the narrator from being read as something else |

One line of the file is one box of text on the screen. Keep it under about 140 letters, so it fits on a phone. Everyone who talks is in `people` of `story.json`.

## What people feel

Write the feeling after the name, and the person is there and shows it: `rin angry: Go away!`. That is all it takes to bring someone in. `@show rin angry` is for who comes in without a word, or to say where they stand.

`neutral` `happy` `laughing` `excited` `love` `shy` `smug` `sad` `crying` `worried` `scared` `surprised` `angry` `confused` `thinking` `bored` `sleepy` `pain`

Words close to these work too, in English, Portuguese and Spanish: `proud`, `furious`, `triste`. Any other name, such as `uniform`, is a picture of its own.

How it shows depends on what is in the folder of the person. The script stays the same:

| In `people/rin/` | What the player sees |
|---|---|
| Nothing | A doll with her name. A mark such as 💢 and a small movement say what she feels |
| `neutral.webp` | Her picture, with the mark and the movement |
| `happy.webp`, `sad.webp`... | The picture of the feeling |
| `happy-talk.webp` and `happy-blink.webp`, next to `happy.webp` | Her mouth moves while the words come out, and she blinks. An animated `webp` or `gif` plays too |
| `model.vrm` | A 3D body. It makes every face by itself, talks, blinks and breathes. [VRoid Studio](https://vroid.com/en/studio) makes one for free |

So one picture per person is enough for a whole story. A 3D body moves in the browser. An app for phones uses pictures of it, which `node sora.ts faces rin` takes.

Two kinds of people talk without being in the picture:

- **A voice:** someone who was not there, and whose line names no feeling. They may be in the next room, or already drawn in the picture of the place.
- **The player**, who has `"you": true` in `story.json`. What they feel goes next to their name, with their face when there is a picture of it. Only `@show` puts them on stage.

## Where it happens

One picture of a place is enough for any hour and any weather:

`@place street at night with rain`

- **Light:** `at morning`, `sunset`, `night`, `dark` or `memory`. With none, the picture as it is.
- **Weather:** `with rain`, `storm`, `snow`, `petals`, `leaves`, `fog` or `fireflies`.
- **How it comes:** it fades. Add `cut`, or `black` to go through a dark screen.

`@place black` and `@place white` need no picture.

## Commands

| Command | Notes |
|---|---|
| `@chapter Chapter 1: Morning` | A card over the screen when the scene opens |
| `@place street at night` | See above |
| `@show rin happy at left bounce` | Only the name is needed. Spot: `far-left`, `left`, `center`, `right`, `far-right`. Move: `slide`, `bounce`, `jump`, `nod`, `shake`, `tremble`, `sink`. With none they fade in, and `cut` shows them at once. Use it again on someone already there to move them or change what they feel |
| `@hide rin`, `@hide all` | They fade out |
| `@zoom rin`, `@zoom out` | The camera gets close to someone |
| `@shake`, `@flash` | The screen |
| `@music jazzy`, `@music stop` | It plays twice, rests, and comes back when the music changes. Add `loop` for what never rests, such as rain or a crowd |
| `@sound school-bell` | |
| `@voice hello` | Goes right before the line it belongs to |
| `@notice You got ¥100` | A small message on top of the scene |
| `@set money +100` | Also `-100`, `= 5`, `= true`, `= false`, `= "text"` |
| `@later 3 cat_jumpscare` | Once three more lines have gone by, that scene comes in before the next scene opens. If it has no exit, the story then goes on to where it was going. `@later stop cat_jumpscare` calls it off |

## Games, questions, messages and maps

Each of these goes in the middle of a scene, and the story goes on from there.

**A game** gives back one value: a number, or if the player won.

```
@play timing fish level=2 rounds=3
kai excited: {fish} fish! [if fish >= 2]
```

`fish` is a value of `story.json`. One that starts as a number gets how many, and one that starts as `false` gets if the player won. What comes after it are options for the game. Three games come with the engine:

| Game | Options | Gives back |
|---|---|---|
| `timing`: stop the light inside the mark | `level` from 1 to 5, `rounds` | How many went in, or if at least half did |
| `memory`: find the pairs | `pairs` from 2 to 10, `time` in seconds | How many were found, or if all were |
| `code`: a lock or a password | `answer`, `tries`, `hint="two words"` | If it opened, or the tries that were left |

Any other is a page in `games/`: see [Making a game](#making-a-game). Until it is there, the player picks the result from a list, so the story can already be played.

**A video**, such as an opening, plays the same way and gives nothing back: `@play opening`, with the file in `videos/opening.mp4`. The player can skip it.

**A question** puts what the player writes in a value that starts as text:

`@ask player_name What is your name?`

**Messages.** After `@chat rin` the lines are messages on a phone, until `@chat end` or the end of the scene. `@chat rin on computer` is a computer. A name that is nobody's, such as `@chat School club`, is a group. The lines of the narrator are notes in the middle, and what the player picks is what they send. Each conversation keeps what was said before, and the player can read it again in the menu.

```
@chat rin
rin: are you awake?

* Yes -> awake
* (Say nothing) -> asleep
```

**A map** is a place with points on it. Give each choice where it is on the picture, in percent from the left and from the top:

```
== town
@place town_map

* School at 22,58 -> school_gate
* Beach at 80,62 with rin -> beach [if has_bike]
```

`with rin` puts her face on the point, for the player to know who is there. To let the player come and go, end the other scenes with `-> town`. A computer writes the names on the picture. A phone shows the whole picture with a number on each point, and the names in a list under it. Where a point leads to another place, the player sees a picture of it before going.

## Another time

`@timeline Ten years ago` puts a scene, and the ones after it in the file, in another time. `@timeline end` comes back.

```
== old_photo
@timeline Ten years ago
@place station at memory

little_rin sad: Mom said she would be back by nine.

-> back_home

== back_home
@timeline end
@place kitchen at night

rin: That was the last train.
```

The player sees the name of the time over the screen, and the flow draws its scenes in a band of their own. Values are the same everywhere, so what happens in the past can open something in the present.

Someone who looks different there is one more person with the same name: `"little_rin": { "name": "Rin" }`.

## Values and conditions

Every value is in `story.json`, with what it starts as. A name that is not there is an error, so a typo never becomes a silent bug.

A condition goes at the end of a line, a command, a choice or an exit: `[if money >= 100 and not met_cat]`. It takes `==`, `!=`, `>`, `>=`, `<`, `<=`, `and` and `not`. There is no `or`: write two exits instead. What has a condition is skipped when it does not hold.

A value stays hidden from the player until it says how to show:

| `"show"` | What the player sees |
|---|---|
| `"money"`, `"number"` | The number, with `unit` before it |
| `"bar"` | A bar, full at `max`. It never goes past it, nor below zero |
| `"friend"` | Who it is about, from `who`, and how close they are. It gets warmer at 5 and at 20, and turns cold at -10 |
| `"item"` | A thing in the bag, once it is `true` or more than zero. Its picture is in `items/`, and `about` says what it is |
| `"date"` | A page of a calendar. `from` is the day it is at the start, and `@set day +1` is the next one |

They are all in the menu of the game. `"always": true` keeps one on the screen too. `"keep": true` makes a value survive the end of the story, for what only a second time through can open.

## Recipes

Most of what other games call a system is a value, a choice with a price, and a scene that comes back to itself.

```
// A shop. What was bought is not for sale any more.
== shop
@place shop
You have ¥{money}.

* Umbrella, ¥500 -> shop [if money >= 500 and not umbrella]
    @set money -500
    @set umbrella = true
* Leave -> town

// Making one thing out of others.
== workshop
@place workshop
You have {wood} pieces of wood and {rope} of rope.

* A fishing rod: 2 wood, 1 rope -> workshop [if wood >= 2 and rope >= 1]
    @set wood -2
    @set rope -1
    @set rod = true
* Leave -> town

// A room to look into. Each thing seen leaves the picture, and the two together open the last one.
== bedroom
@place bedroom
Something here is out of place.

* Drawer at 30,60 -> drawer [if not saw_drawer]
* Window at 70,30 -> window [if not saw_window]
* I know who did it at 50,88 -> accuse [if saw_drawer and saw_window]
```

- **A medal** is a value shown as `item`, with `keep`: once won, it is in the bag for good.
- **Other clothes** are one more picture, `@show rin uniform`. When she has feelings in them, they are one more person with the same name: `"rin_uniform": { "name": "Rin" }`.
- **A day with parts** is the same town in another light: `@place town_map at night [if tired]`, right after the one without a condition.

## story.json

```json
{
  "title": "My Story",
  "author": "Shown under the title",
  "language": "en",
  "start": "morning_walk",
  "cover": "street",
  "theme": "jazzy",
  "people": {
    "rin": { "name": "Rin", "color": "#ff9b73", "about": "She lives next door and is always late." },
    "me": { "name": "Me", "you": true }
  },
  "values": {
    "money": { "start": 0, "label": "Wallet", "unit": "¥", "show": "money", "always": true },
    "energy": { "start": 5, "show": "bar", "max": 10 },
    "rin_likes": { "start": 0, "show": "friend", "who": "rin" },
    "old_key": { "start": false, "show": "item", "about": "It smells like the sea." },
    "day": { "start": 1, "show": "date", "from": "2026-07-30", "always": true },
    "player_name": { "start": "Alex" },
    "saved_cat": { "start": false }
  },
  "words": {
    "Night Market": "It opens once a year, and nobody remembers the way back."
  },
  "wanted": {
    "places/street": "A quiet street with a vending machine, seen from the sidewalk",
    "people/rin": "Pink short hair, school uniform, always in a hurry",
    "games/fishing": "Pull the rod when the fish bites"
  },
  "credits": [{ "what": "Music", "who": "Someone" }]
}
```

- `language` is the one of the buttons of the game: `en`, `pt` or `es`.
- `cover` is a place and `theme` is a music, both for the title screen. `coverFocus`, from 0 to 1, says which part of the cover a phone keeps in view.
- `label` is the name of a value for the player. With none, `old_key` reads as "Old key".
- `you` marks who the player is: their messages go on the other side of a chat, and they [talk without being in the picture](#what-people-feel).
- `words` says what some words of the story mean. They stand out in a line, and a tap opens them. The menu keeps the ones the player has met, next to the people who have an `about`.
- `wanted` says what each thing still to make should be. Use the path the file will have, without its ending, or `people/rin` for how she looks in every picture.

## What every game has by itself

None of this needs a word in the script:

- **Saves**, by itself on every line and by hand in 8 places.
- **Reading:** back line by line, a list of all that was said, pages that turn by themselves, and a skip that stops at what is new.
- **A menu** with the messages, the bag, the values the player sees, and the notes: the people they met and the words you explain.
- **An album** with the places, the songs and the endings they found, and the **routes**: the scenes they have been to, drawn as a flow, to go back to any of them. It opens from the title, from the menu and after an ending.
- **Settings:** size and speed of the text, volumes and mute, less movement on the screen, and no hurry in the choices with little time.
- **Any screen**, from a phone standing up or on its side to a television, by touch, mouse, keyboard or gamepad.

## Files

Pictures are `webp`, `png`, `jpg`, `jpeg` or `gif`. Sounds are `mp3`, `ogg`, `wav` or `m4a`. Videos are `mp4` or `webm`.

- **Places** fill the screen: 1920×1080 is a good size. A phone standing up shows the middle of it.
- **People** have a see-through background and no empty border. They stand behind the text, cut at the legs, so the whole body or down to the knees both work. Keep every picture of someone the same size.
- **Something small**, such as a cat, is a picture as wide as it is tall. It sits on top of the text instead.

## Making a game

A game is one web page in `games/`, with everything inside it. The engine opens it in a room apart, over the scene, with an object called `sora`:

| | |
|---|---|
| `sora.end(result)` | Call it once, when the game is over. The story goes on with the result |
| `sora.values.money` | What the story remembers |
| `sora.options.level` | What the script asked for. It may be missing |
| `sora.art("places/street")` | The address of a picture or sound of the story. Write the name whole, inside the quotes |
| `sora.language` | `en`, `pt`, `es`... |

The background, the text and the buttons already look like the rest of the game. This is a whole one, `games/coin.html`:

```html
<h1>Heads or tails?</h1>
<button onclick="sora.end(Math.random() < 0.5)">Heads</button>
<button onclick="sora.end(Math.random() < 0.5)">Tails</button>
```

It has to work by touch, on a screen of any size, and with no internet. `node sora.ts brief --game fishing` writes all of this down for an AI to make one.
