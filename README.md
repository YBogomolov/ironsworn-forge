# Ironsworn Forge

Ironsworn Forge makes printable cards for the Ironsworn tabletop role-playing game. It runs in the browser and has two modes:

- **Assets** (`#assets`): asset cards, 64 × 89 mm, nine on a sheet.
- **Delve** (`#delve`): theme and domain cards, 70 × 121 mm, four on a sheet.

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

## Icons

The icon search uses the official library of [game-icons.net](https://game-icons.net), [`game-icons/icons`](https://github.com/game-icons/icons). The browser reads it through the public jsDelivr API. The list of names loads at the first search, and each icon loads when the page shows it.

The browser keeps the icons that your decks use. Those icons continue to work without a connection.

## Fonts

The card layout uses Minion Pro, Modesto Poster and Modesto Expanded. These fonts are commercial, so this repository does not contain them. The page uses the fonts that are installed on the computer, or the font files that you load on the page. Without them, the page uses substitute fonts, and the text fits differently.

## Files

| File | Content |
| --- | --- |
| `js/app.js` | Decks, history, icons, editor frame and print |
| `js/helpers.js` | Helpers and checks of deck files |
| `js/mode-asset.js`, `js/mode-delve.js` | Data model, card drawing and form of each mode |
| `js/data-asset.js`, `js/data-delve.js` | Text of the official cards |
| `css/` | Styles of the page and of each card type |

## Credits

This is an unofficial fan tool. Ironsworn and Ironsworn: Delve are by Shawn Tomkin, [tomkinpress.com](https://tomkinpress.com). The text of the official cards is used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The icons are from [game-icons.net](https://game-icons.net), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
