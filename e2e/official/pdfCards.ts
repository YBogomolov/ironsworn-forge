/**
 * Reads the cards from a PDF file: from the official sheets, and from the sheets that the app prints. Both go through
 * the same code, so a test can compare them.
 */
import { Predicate } from "effect"
import { OPS, getDocument } from "pdfjs-dist/legacy/build/pdf.mjs"

/** The place of the cards on a page, in points. The grid is in the centre of the page. */
export interface Grid {
  readonly width: number
  readonly height: number
  readonly columns: number
  readonly rows: number
  readonly gap: number
}

/** A line of text. The position is from the top left corner of the card to the start of the baseline. */
export interface Line {
  readonly text: string
  readonly x: number
  readonly y: number
  readonly right: number
  readonly size: number
  readonly font: string
}

export type Emphasis = "bold" | "italic" | "underline"

export interface PdfCard {
  readonly page: number
  readonly lines: ReadonlyArray<Line>
  /** The words with emphasis, in reading order */
  readonly emphasis: Readonly<Record<Emphasis, ReadonlyArray<string>>>
  /** The markers of the abilities, from top to bottom. True is a filled marker. Only the official sheets have them. */
  readonly markers: ReadonlyArray<boolean>
}

/** In the official sheets, characters of these fonts are the markers of the abilities and of the options. */
const SYMBOL_FONT = /Wingdings|StarforgedSymbols|ProximaNova-Regular/
/** The filled marker of Ironsworn and of Starforged. Sundered Isles has the same character in another colour. */
const FILLED_MARKERS = new Set(["\uF098", "["])
const MARKERS = /^[\uF098\uF0A1[\]●]$/
const COLOURED_MARKER = "●"
const MARKER_COLUMN = 15

/** The ligatures of Minion Pro have no Unicode character, so Chrome writes these private characters. */
const LIGATURES = new Map([
  ["\uE020", "Th"],
  ["\uE062", "Th"],
  ["\uE038", "ft"],
  ["\uE09D", "ft"],
])
const expandLigatures = (text: string): string =>
  text.normalize("NFKC").replaceAll(/[\uE000-\uF8FF]/g, (character) => LIGATURES.get(character) ?? character)

type Matrix = readonly [number, number, number, number, number, number]
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0]
const multiply = (a: Matrix, b: Matrix): Matrix => [
  a[0] * b[0] + a[2] * b[1],
  a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3],
  a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4],
  a[1] * b[4] + a[3] * b[5] + a[5],
]

const numbersOf = (value: unknown): ReadonlyArray<number> =>
  (Array.isArray(value) || value instanceof Float32Array ? Array.from<unknown>(value) : []).filter(
    Predicate.isNumber,
  )
const isMatrix = (values: ReadonlyArray<number>): values is Matrix => values.length === 6

interface Rule {
  readonly left: number
  readonly right: number
  /** From the bottom of the page */
  readonly y: number
}

interface Drawing {
  /** The thin horizontal lines. An underline is one of them. */
  readonly rules: ReadonlyArray<Rule>
  /** The fill of each coloured marker, in the order of the text */
  readonly markerFills: ReadonlyArray<string>
  /** The width of the characters of each font */
  readonly widths: ReadonlyMap<string, ReadonlyMap<string, number>>
}

interface Operators {
  readonly fnArray: ReadonlyArray<unknown>
  readonly argsArray: ReadonlyArray<unknown>
}

const readDrawing = ({ fnArray, argsArray }: Operators): Drawing => {
  const rules: Array<Rule> = []
  const markerFills: Array<string> = []
  const widths = new Map<string, Map<string, number>>()
  let state = { matrix: IDENTITY, fill: "", font: "" }
  const saved: Array<typeof state> = []

  const readPath = (bounds: ReadonlyArray<number>) => {
    const [left = 0, bottom = 0, right = 0, top = 0] = bounds
    const [scaleX, , , scaleY, moveX, moveY] = state.matrix
    const ends = [left, right].map((x) => scaleX * x + moveX)
    if (Math.abs(scaleY * (top - bottom)) > 1.3) return
    rules.push({ left: Math.min(...ends), right: Math.max(...ends), y: scaleY * bottom + moveY })
  }
  const readGlyphs = (glyphs: unknown) => {
    const known = widths.get(state.font) ?? new Map<string, number>()
    widths.set(state.font, known)
    for (const glyph of Array.isArray(glyphs) ? glyphs.filter(Predicate.isObject) : []) {
      const { unicode, width } = glyph
      if (Predicate.isString(unicode) && Predicate.isNumber(width)) known.set(unicode, width)
      if (unicode === COLOURED_MARKER) markerFills.push(state.fill)
    }
  }

  for (const [i, operator] of fnArray.entries()) {
    const values = argsArray[i]
    const args: ReadonlyArray<unknown> = Array.isArray(values) ? values : []
    switch (operator) {
      case OPS.save:
        saved.push(state)
        break
      case OPS.restore:
        state = saved.pop() ?? state
        break
      case OPS.transform: {
        const matrix = numbersOf(args)
        if (isMatrix(matrix)) state = { ...state, matrix: multiply(state.matrix, matrix) }
        break
      }
      case OPS.setFillRGBColor:
        state = { ...state, fill: String(args[0]) }
        break
      case OPS.setFont:
        state = { ...state, font: String(args[0]) }
        break
      case OPS.constructPath:
        readPath(numbersOf(args[2]))
        break
      case OPS.showText:
        readGlyphs(args[0])
        break
      default:
    }
  }
  return { rules, markerFills, widths }
}

/** A character with its position on the card */
interface Glyph {
  readonly text: string
  readonly left: number
  readonly right: number
  readonly y: number
  readonly size: number
  readonly font: string
  readonly isUnderlined: boolean
}

const WORD = /[\p{L}\p{N}]+/gu
const GAP = 0.8

/** Joins the characters of a line, and puts a space where there is a gap. */
const joinLine = (glyphs: ReadonlyArray<Glyph>) => {
  let text = ""
  const owners: Array<Glyph> = []
  for (const [i, glyph] of glyphs.entries()) {
    const previous = glyphs[i - 1]
    const isApart = previous !== undefined && glyph.left - previous.right > GAP
    const added = isApart && !text.endsWith(" ") ? ` ${glyph.text}` : glyph.text
    text += added
    for (let n = 0; n < added.length; n++) owners.push(glyph)
  }
  return { text, owners }
}

const groupLines = (glyphs: ReadonlyArray<Glyph>): ReadonlyArray<ReadonlyArray<Glyph>> => {
  const lines: Array<Array<Glyph>> = []
  for (const glyph of glyphs.toSorted((a, b) => a.y - b.y)) {
    const line = lines.find(([first]) => first !== undefined && Math.abs(first.y - glyph.y) < 1.2)
    if (line) line.push(glyph)
    else lines.push([glyph])
  }
  return lines.map((line) => line.toSorted((a, b) => a.left - b.left))
}

const round = (value: number): number => Math.round(value * 10) / 10

const readCard = (page: number, glyphs: ReadonlyArray<Glyph>, markers: ReadonlyArray<boolean>): PdfCard => {
  const emphasis: Record<Emphasis, Array<string>> = { bold: [], italic: [], underline: [] }
  const lines = groupLines(glyphs).flatMap((line): ReadonlyArray<Line> => {
    const { text, owners } = joinLine(line)
    for (const { 0: word, index } of text.matchAll(WORD)) {
      const owner = owners[index]
      if (!owner) continue
      if (/bold/i.test(owner.font)) emphasis.bold.push(word)
      if (/it(alic)?$|oblique/i.test(owner.font)) emphasis.italic.push(word)
      const owned = owners.slice(index, index + word.length)
      if (owned.filter(({ isUnderlined }) => isUnderlined).length * 2 > word.length)
        emphasis.underline.push(word)
    }
    const [first] = line
    if (!first || !text.trim()) return []
    const right = Math.max(...line.filter((glyph) => glyph.text.trim()).map((glyph) => glyph.right))
    return [
      {
        text: text.trim(),
        x: round(first.left),
        y: round(first.y),
        right: round(right),
        size: round(first.size),
        font: first.font,
      },
    ]
  })
  return { page, lines, emphasis, markers }
}

/** Finds the position of each character. The file has only the position and the width of the complete text. */
const placeCharacters = (
  { str, width }: { readonly str: string; readonly width: number },
  x: number,
  widths: ReadonlyMap<string, number> | undefined,
) => {
  const characters = Array.from(str)
  const advances = characters.map((character) => widths?.get(character) ?? 500)
  const unit = width / (advances.reduce((sum, advance) => sum + advance, 0) || 1)
  let end = x
  return characters.map((character, i) => {
    const start = end
    end += (advances[i] ?? 0) * unit
    return { character, start, end }
  })
}

/** An underline is a little below the baseline. A cut mark or the frame of a card is longer. */
const isUnderline = ({ left, right, y }: Rule, x: number, baseline: number, maxWidth: number): boolean =>
  left <= x && right >= x && baseline - y > 0.3 && baseline - y < 3 && right - left < maxWidth

export const readPdfCards = async (data: Uint8Array, grid: Grid): Promise<ReadonlyArray<PdfCard>> => {
  const task = getDocument({ data, verbosity: 0, fontExtraProperties: true })
  const document = await task.promise
  const cards: Array<PdfCard> = []

  for (let number = 1; number <= document.numPages; number++) {
    const page = await document.getPage(number)
    const { rules, markerFills, widths } = readDrawing(await page.getOperatorList())
    const { items } = await page.getTextContent()
    const [, , pageWidth = 0, pageHeight = 0] = page.view
    const stepX = grid.width + grid.gap
    const stepY = grid.height + grid.gap
    const left = (pageWidth - stepX * grid.columns + grid.gap) / 2
    const top = (pageHeight - stepY * grid.rows + grid.gap) / 2
    const cells = Array.from({ length: grid.columns * grid.rows }, () => ({
      glyphs: new Array<Glyph>(),
      markers: new Map<number, boolean>(),
    }))

    let colouredMarkers = 0
    for (const item of items) {
      if (!("str" in item) || item.str === "") continue
      const [, , skew = 0, scale = 0, x = 0, baseline = 0] = numbersOf(item.transform)
      const column = Math.floor((x - left) / stepX)
      const row = Math.floor((pageHeight - baseline - top) / stepY)
      const cell = column >= 0 && column < grid.columns ? cells[row * grid.columns + column] : undefined
      const loaded: unknown = page.commonObjs.get(item.fontName)
      const font =
        Predicate.hasProperty(loaded, "name") && Predicate.isString(loaded.name)
          ? loaded.name.replace(/^[A-Z]{6}\+/, "")
          : ""
      const y = pageHeight - baseline - top - row * stepY

      if (SYMBOL_FONT.test(font)) {
        const isMarker = MARKERS.test(item.str)
        // Each layer of a coloured marker has its own fill. The last layer is on top.
        const isFilled =
          item.str === COLOURED_MARKER
            ? markerFills[colouredMarkers++]?.toLowerCase() !== "#ffffff"
            : FILLED_MARKERS.has(item.str)
        // The markers of the options are farther to the right.
        if (isMarker && x - left - column * stepX < MARKER_COLUMN) cell?.markers.set(round(y), isFilled)
        continue
      }
      if (!cell) continue

      const shift = left + column * stepX
      for (const { character, start, end } of placeCharacters(item, x, widths.get(item.fontName))) {
        cell.glyphs.push({
          text: expandLigatures(character),
          left: start - shift,
          right: end - shift,
          y,
          size: Math.hypot(skew, scale),
          font,
          isUnderlined: rules.some((rule) => isUnderline(rule, (start + end) / 2, baseline, grid.width)),
        })
      }
    }
    for (const { glyphs, markers } of cells) {
      if (glyphs.length === 0) continue
      const ordered = [...markers].toSorted(([a], [b]) => a - b).map(([, isFilled]) => isFilled)
      cards.push(readCard(number, glyphs, ordered))
    }
  }
  await task.destroy()
  return cards
}
