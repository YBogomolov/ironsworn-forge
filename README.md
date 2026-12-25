# Ironsworn Forge

Ironsworn Forge makes printable cards for the Ironsworn family of tabletop role-playing games. It runs in the browser and has four modes:

- **Ironsworn** (`#assets`): asset cards, 64 × 89 mm, nine on a sheet.
- **Delve** (`#delve`): theme and domain cards, 70 × 121 mm, four on a sheet.
- **Starforged** (`#starforged`): asset cards, 64 × 89 mm, nine on a sheet.
- **Sundered Isles** (`#sundered-isles`): asset cards, 64 × 89 mm, nine on a sheet.

The site is static. It has no build step and no dependencies to install.

## Deploy to GitHub Pages

1. Push the contents of this folder to the `main` branch of a GitHub repository.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Select `main` and `/ (root)`, then click **Save**.

GitHub publishes the site at `https://<user>.github.io/<repository>/`. Each push to `main` updates the site.

## Run on your computer

Open `index.html` in Chrome or Edge.

## Decks

The browser keeps one deck for each mode. Different addresses do not share decks. To move a deck, click **Save deck**, then open the file at the new address. A deck file opens in the correct mode automatically.

**Open deck** replaces the current deck. **Append from file** adds the cards of a file to the end of the current deck. The name and the print settings of the current deck do not change.

Starforged and Sundered Isles use the same card data. To convert a deck from one style to the other, open the mode that you want, then use **Append from file**.

## Text of Starforged and Sundered Isles cards

The page underlines the names of all moves in the Starforged playkit. You can add your own move names under **Deck and print**.

| Text | Result |
| --- | --- |
| `_Text_` | Underline, for a move name |
| `*Text*` | Italic |
| `**Text**` | Bold |
| `- Text` | Option with a star |
| `o Heavy \| 5 integrity` | Coloured row for a choice |
| `Name: ___` | Write-in line |
| `Name: ___ [ ]` | Write-in line with a box |
| `[clock 6]` | Clock with 6 segments, with the text around it |
| `[box]` | Large box for tally marks, with the text around it |

## Icons

The icon search uses the official library of [game-icons.net](https://game-icons.net), [`game-icons/icons`](https://github.com/game-icons/icons). The browser reads it through the public jsDelivr API. The list of names loads at the first search, and each icon loads when the page shows it.

The browser keeps the icons that your decks use. Those icons continue to work without a connection.

## Fonts

The Ironsworn and Delve cards use Minion Pro, Modesto Poster and Modesto Expanded. The Starforged and Sundered Isles cards use Proxima Nova Condensed and Poster Gothic Round. These fonts are commercial, so this repository does not contain them. The page uses the fonts that are installed on the computer, or the font files that you load on the page. Without them, the page uses substitute fonts, and the text fits differently. The substitutes for the Starforged and Sundered Isles fonts are Sofia Sans Condensed and Saira. The browser loads them from jsDelivr if they are necessary.

## Files

| File | Content |
| --- | --- |
| `js/app.js` | Decks, history, icons, editor frame and print |
| `js/helpers.js` | Helpers and checks of deck files |
| `js/mode-asset.js`, `js/mode-delve.js` | Data model, card drawing and form of each mode |
| `js/mode-star.js` | The same for Starforged and Sundered Isles |
| `js/data-*.js` | Text of the official cards |
| `css/` | Styles of the page and of each card type |

## Credits

This is an unofficial fan tool. Ironsworn, Ironsworn: Delve, Ironsworn: Starforged and Sundered Isles are by Shawn Tomkin, [tomkinpress.com](https://tomkinpress.com). The text of the official cards is used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), with one exception. The Sundered Isles text in `js/data-isles.js` is used under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Do not sell cards that contain it. The icons are from [game-icons.net](https://game-icons.net), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
