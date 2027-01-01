# Instructions for agents

Ironsworn Forge is a static site that makes printable cards for Ironsworn, Delve, Starforged and Sundered Isles. Agents usually write deck files for it or change its code. For more information, read the [README](README.md).

## Commands

| Command                              | Result                                                  |
| ------------------------------------ | ------------------------------------------------------- |
| `npm run -s deck:check -- deck.json` | Checks the values, the icons and the text fit of a deck |
| `npm run check`                      | Checks the format, lint rules, types, unit tests, build |
| `npm run e2e`                        | Runs the browser tests                                  |
| `npm run schema`                     | Writes `schema/deck.schema.json`                        |
| `npm run format`                     | Formats all files                                       |

For the options of `deck:check`, read [Check a deck](README.md#check-a-deck-from-the-command-line).

## Rules

- After a text edit of a deck, run `deck:check`. Do not open a browser and do not make a PNG.
- Make a PNG with `--png <file>` only for a layout change, or if the user asks for one.
- If a text is too long, make it shorter. A reduced text size is permitted.
- Before you finish a code change, run `npm run check` and `npm run e2e`.
- After a change of the deck format, run `npm run schema`.
- Do not commit the official PDF files or the commercial fonts.

## Source map

| Folder          | Content                                                         |
| --------------- | --------------------------------------------------------------- |
| `src/domain/`   | Deck schemas and pure functions. `strictDeck.ts` is the format. |
| `src/modes/`    | One definition for each game                                    |
| `src/render/`   | Drawing of the cards and the text fit                           |
| `src/services/` | Effect services: storage, network, icons, fonts                 |
| `src/app/`      | State of the editor and its operations                          |
| `src/ui/`       | Views with `lit-html`                                           |
| `src/data/`     | Official cards, which are good examples of the text             |
| `scripts/`      | `deck:check` and the commands that update files                 |

## Deck format

A deck is a JSON object with a list `cards`. If a key is missing, the app uses its default value. An unknown key is a problem, except the `id` and the `copies` of a card in older files. `schema/deck.schema.json` describes the complete file that the app saves, so a deck with missing keys does not agree with it.

The app finds the game from the content:

- `"game": "starforged"` or `"game": "sundered-isles"` selects that game.
- Without `game`, a card with `features` or `dangers` selects Delve.
- Without `game`, a card with `abilities` selects Ironsworn.

Fields of all decks: `name`, `backWord`, `backIcon`, `paper` (`A4` or `Letter`), `backs`, `backBorder`, `credits`. All decks except Delve also have `autoMoves` and `moves`, which highlight the move names.

Fields of all cards: `title`, `icon`, `official` (only for copies of official cards).

| Cards                      | More fields                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------------- |
| Ironsworn                  | `type`, `fields`, `preamble`, `abilities`, `track`                                                |
| Starforged, Sundered Isles | The same fields, `colour`, `ink` (`outline`, `dark` or `white`, for the icon), `design`, `source` |
| Delve                      | `kind` (`Theme` or `Domain`), `label`, `tagline`, `features`, `dangers`, `own`                    |

- `fields` has a maximum of 3 labels for write-in lines.
- `abilities` is a list of `{ "on": true, "text": "..." }`. `on` marks the ability at the start. Official cards have three.
- `features` and `dangers` are lists of `{ "r": "1-4", "t": "..." }`. `r` is the roll range.
- `design` is `starforged` or `sundered-isles`. If it is missing or empty, the card has the design of the deck.
- `source` is `starforged` or `sundered-isles`, for official text. It selects the credits. If it is missing, the app uses the game of the file.
- `own` is `true` if the card does not use the standard roll ranges.

### Tracks

`track` is `null` or one of these objects:

- Ironsworn numbers: `{ "kind": "numbers", "max": 5, "cells": 6 }`. `max` is 1 to 8. `cells` is 2 to 9. Boxes above `max` get a slash.
- Starforged numbers: `{ "kind": "numbers", "max": 5, "spare": 0, "conditions": ["Battered"] }`. `spare` is the number of gray boxes for the highest values. The maximum is two conditions.
- Words, for both: `{ "kind": "options", "options": ["Fine", "Fair", "Foul"] }`. The maximum is four words.

### Icons

`icon` is `{ "ref": "author/name" }`, with a name from [game-icons.net](https://game-icons.net). To find a name, search `src/data/icon-tags.json`. Optional keys: `scale` (80 is the default), `x`, `y`, `rot` and `flip`.

### Colors of custom asset types

In Starforged and Sundered Isles, the color comes from the words in `type`: `command`, `module`, `support`, `path`, `companion` or `deed`. Another type gets the color of `path`. To select a color for a custom type, set `colour` to one of these six words or to a value such as `"#7f5a90"`.

## Text markup

The markup works in the `text` of an ability. In `preamble`, use only bold, italic and move names. Delve cards have no markup. A new line in the text is `\n` in JSON.

| Text                     | Result                     | Games                      |
| ------------------------ | -------------------------- | -------------------------- |
| `**Keen Nose**`          | Bold                       | All except Delve           |
| `*very* old`             | Italic                     | All except Delve           |
| `_Face Danger_`          | Move name                  | Starforged, Sundered Isles |
| `- Take +1 momentum`     | Option on its own line     | All except Delve           |
| `o Strong hit: take +1`  | Option with a circle       | Ironsworn                  |
| `o Heavy \| 5 integrity` | Colored row with two texts | Starforged, Sundered Isles |
| `Name: ___`              | Write-in line              | All except Delve           |
| `Name: ___ [ ]`          | Write-in line with a box   | Starforged, Sundered Isles |
| `[clock 6]`              | Clock with 6 segments      | Starforged, Sundered Isles |
| `[box]`                  | Box for tally marks        | Starforged, Sundered Isles |

In Ironsworn, an option cannot be the first line of an ability.

## Minimal decks

Starforged:

```json
{
  "game": "starforged",
  "cards": [{ "type": "Path", "title": "Scout", "abilities": [{ "on": true, "text": "When you _Face Danger_, add +1." }] }]
}
```

Delve:

```json
{ "cards": [{ "kind": "Theme", "title": "Flooded", "features": [{ "r": "1-4", "t": "Rising water" }], "dangers": [{ "r": "1-5", "t": "Strong current" }] }] }
```
