# Writing a story

A story is a folder. The names of the files are the names the script uses, so nothing has to be registered anywhere.

```
stories/my-story/
├── story.json           title, people, values
├── scenes/
│   ├── 01-morning.vn    the script, in as many files as you like
│   └── 02-school.vn
├── places/street.webp               @place street
├── people/rin/happy.webp            @show rin happy
├── music/jazzy.mp3                  @music jazzy
├── sounds/school-bell.mp3           @sound school-bell
└── voices/hello.mp3                 @voice hello
```

Pictures are `webp`, `png`, `jpg` or `jpeg`. Sounds are `mp3`, `ogg`, `wav` or `m4a`. File names use letters, numbers, `-` and `_`.

`node sora.ts new stories/my-story "My Story"` starts one that already plays.

## A whole script

```
// Notes start like this. The player never sees them.

== morning_walk "Morning walk"
@chapter Chapter 1: Morning
@place street
@music jazzy
@show rin fade

It's a beautiful morning.
rin happy: I hope today will be a good day.

-> money_on_the_ground

== money_on_the_ground
@place street

Something catches your eye. It's a ¥1000 bill!

* Take the money -> finders_keepers
    @set money +1000
    @notice You got ¥1000
* Leave it there -> honest
* Ask Rin -> ask_rin [if rin_bond >= 2]

== honest
@place street
@show rin happy

rin: You did the right thing.

-> good_day [if saved_cat and money >= 100]
-> plain_day

== plain_day
@place street

The day goes by.

@ending "A quiet day" Nothing happened, and that was fine.
```

(`finders_keepers`, `ask_rin` and `good_day` are left out here. `check` would say so.)

## Scenes

A scene starts with `== its_id "Its name"`. The name is only for people, and can be left out: `morning_walk` reads as "Morning walk".

**A scene runs straight from top to bottom, and only branches at its end.** That is what lets every picture of the story be drawn without playing it. Anything that depends on a choice goes in the scene the choice leads to.

**A scene starts on an empty stage.** It says its place and who is there again, even when the scene before was in the same spot. The music is the exception: it keeps playing until another `@music`.

A scene ends in one of three ways:

| Ending | Written |
|---|---|
| Goes on | `-> next_scene`. With conditions, one per line, the first that holds wins. Leave the last one without a condition. |
| Asks | `* What the player picks -> scene`, once per choice. They show up on the last line of the scene. |
| Ends the story | `@ending "Title" The text under it.` |

Indented under a choice goes what picking it does: `@set`, `@notice`, `@sound` and `@later`. Nothing else, because the scene is over by then.

## Lines

| Written | Means |
|---|---|
| `It's a beautiful morning.` | The narrator |
| `rin: Hello.` | Rin, with the face she already had |
| `rin happy: Hello.` | Rin, who changes to `people/rin/happy` |
| `You have {money}.` | The value goes in the text, without its unit: write `¥{money}` |
| `\rin: is how a line starts.` | `\` keeps a line of the narrator from being read as something else |

One line of the file is one box of text on the screen. Keep it under about 140 letters, so it fits on a phone.

Who talks has to be on stage for their face to show. A voice from outside just needs to be in `people` of `story.json`.

## Commands

| Command | Notes |
|---|---|
| `@chapter Chapter 1: Morning` | A card over the screen when the scene opens |
| `@place street` | Add `cut`, or `black` to go through a dark screen. It fades otherwise |
| `@show rin happy at left bounce` | Only the name is needed. Face: a file in `people/rin/`, `neutral` when there is one. Spot: `far-left`, `left`, `center`, `right`, `far-right`. Move: `fade`, `bounce`, `shake`, `slide`. Use it again on someone already there to move them or change their face |
| `@hide rin`, `@hide all` | |
| `@music jazzy`, `@music stop` | |
| `@sound school-bell` | |
| `@voice hello` | Goes right before the line it belongs to |
| `@shake`, `@flash` | The screen |
| `@notice You got ¥100` | A small message on top of the scene |
| `@set money +100` | Also `-100`, `= 5`, `= true`, `= false`, `= "text"` |
| `@later 3 cat_jumpscare` | Three lines from now, that scene cuts in, wherever the story is. If it has no exit, the story goes back to where it was |

## Values and conditions

Every value is in `story.json`, with what it starts as. A name that is not there is an error, so a typo never becomes a silent bug.

A condition goes at the end of a line, a command, a choice or an exit: `[if money >= 100 and not met_cat]`. It takes `==`, `!=`, `>`, `>=`, `<`, `<=`, `and` and `not`. There is no `or`: write two exits instead.

A line with a condition is skipped when it does not hold.

## story.json

```json
{
  "title": "My Story",
  "author": "Shown under the title",
  "start": "morning_walk",
  "cover": "street",
  "theme": "jazzy",
  "people": {
    "rin": { "name": "Rin", "color": "#ff9b73" }
  },
  "values": {
    "money": { "start": 0, "label": "Wallet", "unit": "¥", "show": "money" },
    "rin_bond": { "start": 0, "show": "friend", "who": "rin" },
    "saved_cat": { "start": false }
  },
  "credits": [{ "what": "Music", "who": "Someone" }]
}
```

`cover` is a place and `theme` is a music, both for the title screen. `coverFocus`, from 0 to 1, says which part of the cover a phone keeps in view. `show` puts a value in the phone menu of the game: `money`, `friend` (needs `who`) or `number`. The ones without it stay hidden from the player. `label` is the name they see there and `unit` goes before the number.
