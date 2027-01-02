# Ironsworn Forge

Ironsworn Forge makes printable cards for the Ironsworn family of tabletop role-playing games. It runs in the browser and has four modes:

- **Ironsworn** (`#assets`): asset cards, 64 × 89 mm, nine on a sheet.
- **Delve** (`#delve`): theme and domain cards, 70 × 121 mm, four on a sheet.
- **Starforged** (`#starforged`): asset cards, 64 × 89 mm, nine on a sheet.
- **Sundered Isles** (`#sundered-isles`): asset cards, 64 × 89 mm, nine on a sheet.

The site is static. It is written in strict TypeScript 7 with [Effect](https://effect.website) 4, and [Vite](https://vite.dev) builds it.

## Run on your computer

You need Node.js 22.13 or later.

1. Run `npm install`.
2. Run `npm run dev`.
3. Open the address that the command shows in Chrome or Edge.

Do not open `index.html` as a file. The browser does not load the modules of the page from a file address.

## Deploy to GitHub Pages

1. In the repository, open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Push to the `main` branch.

The workflow in `.github/workflows/deploy.yml` checks, builds and publishes the site at `https://<user>.github.io/<repository>/`. If a check fails, the published site does not change.

## Publish to itch.io

The same workflow can also publish the site to an itch.io project. Without the variable `ITCH_TARGET`, it skips this job.

1. On itch.io, create a project and set **Kind of project** to **HTML**.
2. On the [API keys page](https://itch.io/user/settings/api-keys) of itch.io, generate a key.
3. In the repository, open **Settings → Secrets and variables → Actions**.
4. Add the key as a secret with the name `BUTLER_API_KEY`.
5. Add a variable with the name `ITCH_TARGET` and the value `<user>/<project>` from the address of the itch.io project.
6. Push to the `main` branch.
7. After the first upload, open **Edit project** on itch.io and select **This file will be played in the browser** for the `html5` upload.
8. If the project has an older upload, delete it.

If the upload to itch.io fails, the GitHub Pages site still gets the new version.

## Develop

| Command              | Result                                                              |
| -------------------- | ------------------------------------------------------------------- |
| `npm run dev`        | Starts a development server                                         |
| `npm run check`      | Checks format, lint rules and types, runs the unit tests and builds |
| `npm run e2e`        | Tests the production build in the Chromium of Playwright            |
| `npm run deck:check` | Checks a deck file                                                  |
| `npm run schema`     | Writes the JSON Schema of the deck files                            |
| `npm run format`     | Formats all files with Oxfmt                                        |
| `npm run lint`       | Runs Oxlint with the type-aware rules                               |
| `npm run typecheck`  | Runs the TypeScript compiler with the Effect diagnostics            |

Before the first run of `npm run e2e`, run `npx playwright install chromium`. On GitHub, the tests use the installed Google Chrome.

The browser tests print all 246 official cards to PDF files, then compare them with the official card sheets. The tests compare the text, the emphasis, the ability markers, the move names and the layout. The layout tests need the commercial fonts. If the fonts are not installed, the layout tests do not run. For the source of the reference data, read `e2e/official/README.md`.

`npm install` also installs a pre-commit hook. The hook formats the staged files, then runs Oxlint and the compiler. If one of them reports a problem, Git does not make the commit.

The package `@effect/tsgo` supports only specific versions of `typescript` and `oxlint`. Update these packages together.

## Decks

The commands for the deck are icons on the right side of the header. To see the name of a command, point to its icon.

The browser keeps one deck for each mode. Different addresses do not share decks. To move a deck, click **Save deck**, then open the file at the new address. A deck file opens in the correct mode automatically.

**New deck** replaces the current deck with the sample cards. The paper size does not change. To get the previous deck back, click **Undo** before you close or reload the page.

**Open deck** replaces the current deck. **Append from file** adds the cards of a file to the end of the current deck. The name and the print settings of the current deck do not change.

To print or save only some cards, select their check boxes in the card list. A bar above the list shows the number of chosen cards. **Print** and **Save** in this bar use only the chosen cards. The commands in the header always use the full deck. The page forgets the choice when you reload it or open another deck.

**From official** shows a list of the official cards. To see a preview of a card, point to its title. To add the card to the deck, click the title. On a phone or in a narrow window, there is no preview.

Starforged and Sundered Isles use the same card data, so a deck can contain cards of both games. In each of the two modes, **From official** shows the official cards of both games. An official card keeps the design of its game. To change the design of a card, use **Design** in the card editor. To convert a deck from one style to the other, open the mode that you want, then use **Append from file**. Cards with the design of the deck get the new style.

## Check a deck from the command line

The command opens a deck in the production build and reports the cards on which the text does not fit. It also reports the values that the page changes, the unknown keys and the unknown icons. Before the first check, run `npx playwright install chromium`.

```
npm run -s deck:check -- my-deck.json
```

| Option                     | Result                                     |
| -------------------------- | ------------------------------------------ |
| `--all`                    | Prints a line for each card                |
| `--json`                   | Prints the full result as JSON             |
| `--png <file>`             | Writes an image with all the cards         |
| `--card <number or title>` | Limits the check and the image to one card |

The first card has the number 1, but a path such as `cards[0].title` starts at 0. The exit code is 0 if the deck has no problem, 1 if the deck has a problem, and 2 if the command fails. A smaller text size is not a problem. The last line shows which fonts the page used, because the fit depends on them.

The file [`schema/deck.schema.json`](schema/deck.schema.json) is the JSON Schema of the deck files that the page saves. The page also opens files with missing keys. After a change of the deck format, run `npm run schema`.

## Text of Starforged and Sundered Isles cards

The page underlines the names of all moves in the Starforged playkit. You can add your own move names under **Deck and print**.

| Text                     | Result                                             |
| ------------------------ | -------------------------------------------------- |
| `_Text_`                 | Underline, for a move name                         |
| `*Text*`                 | Italic                                             |
| `**Text**`               | Bold                                               |
| `- Text`                 | Option with a star                                 |
| `o Heavy \| 5 integrity` | Coloured row for a choice                          |
| `Name: ___`              | Write-in line                                      |
| `Name: ___ [ ]`          | Write-in line with a box                           |
| `[clock 6]`              | Clock with 6 segments, with the text around it     |
| `[box]`                  | Large box for tally marks, with the text around it |

## Icons

The icon search uses the official library of [game-icons.net](https://game-icons.net), [`game-icons/icons`](https://github.com/game-icons/icons). The browser reads it through the public jsDelivr API. The list of names loads when the icon dialog opens, and each icon loads when the page shows it.

The dialog shows all icons. To make the list smaller, type a word or select tags. An icon must have all the selected tags. A search also finds icons through their tags and through the related words in `src/domain/iconSynonyms.ts`. To see the tags of an icon, point to it.

The tags are also from game-icons.net. The browser cannot read them from that site, so `src/data/icon-tags.json` contains a copy. To update the copy, run `npm run icon-tags`. New icons have no tags until the update, but a search finds them by name.

The browser keeps the icons that your decks use. Those icons continue to work without a connection.

## Fonts

The Ironsworn and Delve cards use Minion Pro, Modesto Poster and Modesto Expanded. The Starforged and Sundered Isles cards use Proxima Nova Condensed and Poster Gothic Round. These fonts are commercial, so this repository does not contain them. The page uses the fonts that are installed on the computer, or the font files that you load on the page. Without them, the page uses substitute fonts, and the text fits differently. The substitutes for the Starforged and Sundered Isles fonts are Sofia Sans Condensed and Saira. The browser loads them from jsDelivr if they are necessary.

## Files

AI agents read the short instructions in [`AGENTS.md`](AGENTS.md).

| Folder          | Content                                                                       |
| --------------- | ----------------------------------------------------------------------------- |
| `src/domain/`   | Schemas of the decks and pure functions: text markup, history, search         |
| `src/render/`   | Drawing of the cards and the print sheets                                     |
| `src/services/` | Effect services for the browser storage, the network, the icons and the fonts |
| `src/modes/`    | Definition of each mode: its schema, drawing, fonts and texts                 |
| `src/app/`      | State of the editor and all operations on it                                  |
| `src/ui/`       | Views, which draw the state with `lit-html`                                   |
| `src/data/`     | Text of the official cards                                                    |
| `scripts/`      | Commands for the command line                                                 |
| `test/`, `e2e/` | Unit tests and browser tests                                                  |

## License

The code is under the [MIT License](LICENSE). The license does not apply to the text of the official cards in `src/data/` and `e2e/official/reference/`. That text keeps its own licenses. For the license of each file, read `src/data/README.md` and `e2e/official/README.md`.

## Credits

This is an unofficial fan tool. Ironsworn, Ironsworn: Delve, Ironsworn: Starforged and Sundered Isles are by Shawn Tomkin, [tomkinpress.com](https://tomkinpress.com). The text of the official cards is used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), with one exception. The Sundered Isles text in `src/data/sundered-isles.json` is used under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Do not sell cards that contain it. The icons and their tags are from [game-icons.net](https://game-icons.net), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
