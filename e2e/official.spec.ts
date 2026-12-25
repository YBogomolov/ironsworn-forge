/**
 * Prints all official cards to a PDF file, and compares it with the official card sheets. The folder
 * "official/reference" has the text and the positions of the official sheets.
 */
import type { Page } from "@playwright/test"
import { expect, test } from "./fixtures.ts"
import { type Pair, REFERENCES, addOfficialCards, pairCards, printDeck, textOf } from "./official/deck.ts"
import { GAMES, type OfficialGame } from "./official/games.ts"
import type { Line } from "./official/pdfCards.ts"

/** Makes a list that is easy to read in a failure: only the cards with a problem. */
const problemsOf = (pairs: ReadonlyArray<Pair>, check: (pair: Pair) => ReadonlyArray<string>) =>
  pairs.flatMap((pair) => check(pair).map((problem) => `${pair.name}: ${problem}`))

const near = (a: number, b: number, tolerance: number): boolean => Math.abs(a - b) <= tolerance

/** The small capitals have their own font file in the official sheets. */
const fontOf = ({ font }: Line): string => font.replace(/-SC700$/, "")

const describeLine = ({ text, x, y, size, font }: Line): string => `"${text}" ${x}, ${y}, ${size} pt ${font}`

/** Looks for the fonts of the official sheets on this computer. */
const findMissingFonts = async (page: Page, { hash }: OfficialGame): Promise<ReadonlyArray<string>> => {
  await page.goto(`/#${hash}`)
  const names = [...new Set(REFERENCES[hash].flatMap(({ lines }) => lines.map(fontOf)))]
  const results = await page.evaluate(
    (fonts) =>
      Promise.allSettled(fonts.map((font, i) => new FontFace(`probe-${i}`, `local("${font}")`).load())).then(
        (loads) => loads.map(({ status }) => status === "fulfilled"),
      ),
    names,
  )
  return names.filter((_, i) => !results[i])
}

const compareLine = (official: Line | undefined, printed: Line | undefined, tolerance: Tolerance) => {
  if (!official || !printed) return ["a line is missing"]
  const isSame =
    near(official.x, printed.x, tolerance.x) &&
    near(official.y, printed.y, tolerance.y) &&
    near(official.size, printed.size, SIZE_TOLERANCE) &&
    fontOf(official) === fontOf(printed)
  return isSame ? [] : [`${describeLine(printed)}. The official line is ${describeLine(official)}`]
}

/** In points */
interface Tolerance {
  readonly x: number
  readonly y: number
}
/** The app makes the numbers of a track a little smaller if a long condition needs the space. */
const SIZE_TOLERANCE = 0.35
const HEADER_TOLERANCE: Tolerance = { x: 1.5, y: 1.2 }
const TRACK_TOLERANCE: Tolerance = { x: 2.6, y: 1.2 }
const TABLE_TOLERANCE: Tolerance = { x: 0.5, y: 1.5 }

/** The track of this card starts with an icon. The app has no such track. */
const ICON_TRACK = "FINE FAIR FOUL"
const TRACK_TOP = 220
const isTrack = ({ font, y }: Line): boolean => /Expanded|PosterGothic/.test(font) && y > TRACK_TOP
/** The labels of the write-in lines follow the text, so their position is not constant. */
const isWriteIn = ({ text }: Line): boolean => /^(NAME|RELIC)$/.test(text)

/**
 * The official sheets were made in a layout program that selects the line breaks of a complete paragraph together.
 * A browser breaks line after line, so an asset card can have some lines more or less.
 */
const MAX_LINE_DIFFERENCE = 2
const TEXT_RIGHT = 172.5
const TEXT_BOTTOM = 244

const compareAsset = ({ official, printed }: Pair): ReadonlyArray<string> => {
  const difference = printed.lines.length - official.lines.length
  const track = official.lines.filter((line) => isTrack(line) && !isWriteIn(line) && line.text !== ICON_TRACK)
  // The words of a title can be on other lines, so only the start of the title counts.
  const [type, title] = printed.lines
  const [officialType, officialTitle] = official.lines
  return [
    ...compareLine(officialType, type, HEADER_TOLERANCE),
    ...compareLine(officialTitle, title && { ...title, text: officialTitle?.text ?? "" }, HEADER_TOLERANCE),
    ...track.flatMap((line) =>
      compareLine(
        line,
        printed.lines.findLast(({ text }) => text === line.text),
        TRACK_TOLERANCE,
      ),
    ),
    ...(Math.abs(difference) > MAX_LINE_DIFFERENCE ? [`the difference is ${difference} lines`] : []),
    ...printed.lines
      .filter(({ right, y }) => right > TEXT_RIGHT || y > TEXT_BOTTOM)
      .map((line) => `${describeLine(line)} is outside the text area`),
  ]
}

/** Each row of a Delve card has a constant position, so the comparison is exact. */
const compareDelve = ({ official, printed }: Pair): ReadonlyArray<string> => [
  ...(printed.lines.length === official.lines.length ? [] : ["the number of lines is different"]),
  ...official.lines.flatMap((line, i) => compareLine(line, printed.lines[i], TABLE_TOLERANCE)),
]

// A trace of so many cards is slow, and the lists in the failures are sufficient.
test.use({ trace: "off" })

test.describe("official cards", () => {
  test.setTimeout(60_000)

  for (const game of GAMES) {
    test(`${game.hash}: the text, the emphasis and the markers are the same`, async ({ page }) => {
      await addOfficialCards(page, game)
      const deck = await printDeck(page, game)
      expect(deck.cards.map(textOf).toSorted()).toEqual(REFERENCES[game.hash].map(textOf).toSorted())

      const pairs = pairCards(game, deck)
      expect(pairs).toHaveLength(game.cardCount)
      const problems = problemsOf(pairs, ({ official, printed, markers }) => [
        ...game.emphasis
          .filter((style) => official.emphasis[style].join(" ") !== printed.emphasis[style].join(" "))
          .map(
            (style) =>
              `${style} is "${printed.emphasis[style].join(" ")}". The official words are "${official.emphasis[style].join(" ")}"`,
          ),
        ...(official.markers.join(" ") === markers.join(" ")
          ? []
          : [`the markers are ${markers.join(", ")}`]),
      ])
      expect(problems).toEqual([])
    })

    test(`${game.hash}: the layout is the same`, async ({ page }) => {
      const missing = await findMissingFonts(page, game)
      test.skip(missing.length > 0, `These fonts are not installed: ${missing.join(", ")}`)

      await addOfficialCards(page, game)
      const pairs = pairCards(game, await printDeck(page, game))
      expect(pairs).toHaveLength(game.cardCount)
      expect(problemsOf(pairs, game.hash === "delve" ? compareDelve : compareAsset)).toEqual([])
    })
  }
})
