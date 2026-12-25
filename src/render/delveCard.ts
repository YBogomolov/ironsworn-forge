/** The 70 x 121 mm Delve theme and domain card. All values are from the official print sheets, in points. */
import { type TemplateResult, html, nothing } from "lit-html"
import { type DelveCard, type DelveDeck, TABLES, type TableName, headerOf } from "../domain/DelveDeck.ts"
import { curlyQuotes } from "../domain/richText.ts"
import {
  type RenderContext,
  type RenderedCard,
  balanceLines,
  createCard,
  queryElement,
} from "./RenderedCard.ts"
import { type TypographyShape, widthOf } from "./Typography.ts"
import { backIcon, discIcon } from "./icon.ts"

const TITLE = '"Asset Title",Impact,sans-serif'
const TRACK = '"Asset Track","Arial Black",sans-serif'
const TEXT = '"Asset Text",serif'

const TABLES_TOP = 73.45
const TABLES_END = 332.6
const ROW_HEIGHT = 14.103
const SMALLEST_ROW_HEIGHT = 11.4
const MAX_HEADER_WIDTH = 138
const BACK_MIDDLE = 116
const LARGEST_SIZE = 9.6

export interface DelveFit {
  /** The rows that are too long, by index */
  readonly longRows: Readonly<Record<TableName, ReadonlyArray<number>>>
  readonly longTagline: boolean
  readonly tooManyRows: boolean
  readonly smallRows: number
  readonly emptyRows: number
}

export const delveFits = (fit: DelveFit): boolean =>
  !fit.longTagline && !fit.tooManyRows && TABLES.every((table) => fit.longRows[table].length === 0)

export const describeDelveFit = (fit: DelveFit): string => {
  const { smallRows: small, emptyRows: empty } = fit
  const long = TABLES.reduce((count, table) => count + fit.longRows[table].length, 0)
  const messages = [
    fit.longTagline && "The description is too long.",
    long > 0 &&
      `${long} ${long === 1 ? "row is" : "rows are"} too long. Shorten the marked ${long === 1 ? "row" : "rows"}.`,
    fit.tooManyRows && "The card has too many rows.",
    delveFits(fit) && small > 0 && `${small} long ${small === 1 ? "row uses" : "rows use"} smaller text.`,
    empty > 0 && `${empty} ${empty === 1 ? "row is" : "rows are"} empty.`,
  ].filter((message) => message !== false)
  return messages.join(" ") || "All rows fit."
}

interface LineFit {
  readonly size: number
  /** Letter spacing in em */
  readonly tracking: number
  readonly fits: boolean
}

const SIZES = [9.6, 9.4, 9.2, 9, 8.8, 8.6, 8.4]
const TIGHTEST = -0.03

/** Fits a text in one line: first with tighter tracking, as on the official cards, then with a smaller size. */
const fitLine = (text: string, width: number, typography: TypographyShape): LineFit => {
  const widthPerPoint = typography.textWidth(text, TEXT, LARGEST_SIZE) / LARGEST_SIZE
  const length = Array.from(text).length || 1
  for (const size of SIZES) {
    const tracking = Math.min(0, (width - widthPerPoint * size) / (length * size))
    if (tracking >= TIGHTEST) return { size, tracking, fits: true }
  }
  return { size: 8.4, tracking: TIGHTEST, fits: false }
}

export const renderDelve = (
  card: DelveCard,
  _deck: DelveDeck,
  context: RenderContext,
): RenderedCard<DelveFit> => {
  const { typography } = context
  const textBaseline = (size: number) => typography.baseline(`${size}pt/14.1pt ${TEXT}`)

  const drawLine = (text: string, x: number, y: number, width: number, className: string) => {
    const line = fitLine(text, width, typography)
    const top = (y - textBaseline(line.size)).toFixed(2)
    const template = html`<div class=${className} style="left:${x}pt;transform:translateY(${top}pt);font-size:${line.size}pt;letter-spacing:${line.tracking.toFixed(4)}em">${text}</div>`
    return { line, template }
  }

  // The official themes have a little more air above the second heading.
  const isStandardTheme = card.features.length === 5 && card.dangers.length === 12
  const headingSpace = isStandardTheme ? 18.96 : 17.24
  const rowCount = card.features.length + card.dangers.length
  const rowHeight = Math.min(ROW_HEIGHT, (TABLES_END - TABLES_TOP - headingSpace) / Math.max(1, rowCount))
  const headBaseline = typography.baseline(`8pt/10pt ${TITLE}`)

  const drawTable = (table: TableName, top: number) => {
    const rows = card[table].map((row, i) => {
      const y = top + rowHeight * i
      const baseline = y + rowHeight / 2 + 3.16
      const text = drawLine(curlyQuotes(row.t), 42.48, baseline, 144.1, "t")
      const template = html`<div class="n" style="transform:translateY(${(baseline - textBaseline(LARGEST_SIZE)).toFixed(2)}pt)">${row.r}</div>${text.template}`
      const band = i % 2 === 0 ? `M10.8 ${y.toFixed(3)}h176.4v${rowHeight.toFixed(3)}h-176.4z` : ""
      return { template, band, line: text.line }
    })
    return {
      template: html`<div class="head" style="transform:translateY(${(top - 4.32 - headBaseline).toFixed(2)}pt)">${table}</div>${rows.map((row) => row.template)}`,
      bands: rows.map((row) => row.band).join(""),
      long: rows.flatMap((row, i) => (row.line.fits ? [] : [i])),
      small: rows.filter((row) => row.line.size < LARGEST_SIZE).length,
    }
  }

  const tagline = drawLine(curlyQuotes(card.tagline), 10.8, 52.98, 176.4, "tag")
  const features = drawTable("features", TABLES_TOP)
  const dangers = drawTable("dangers", TABLES_TOP + rowHeight * card.features.length + headingSpace)
  const typeTop = 16.27 - typography.baseline(`9pt/12pt ${TITLE}`)
  const titleTop = 39.3 - typography.baseline(`13pt/15pt ${TITLE}`)
  const element = createCard(
    "delve front",
    html`<div class="bar"></div><div class="type" style="top:${typeTop}pt">${headerOf(card)}</div><div class="title" style="top:${titleTop}pt">${curlyQuotes(card.title)}</div><svg class="bands" viewBox="0 0 198 342"><path fill="#dcddde" d="${features.bands}${dangers.bands}"/></svg>${tagline.template}${features.template}${dangers.template}${discIcon(card.icon, context, 18.36, 16.56)}<div class="edge"></div>`,
  )
  typography.measure(element, () => {
    for (const selector of [".title", ".type"]) {
      const header = queryElement(element, selector)
      const width = widthOf(header)
      if (width > MAX_HEADER_WIDTH) header.style.transform = `scaleX(${MAX_HEADER_WIDTH / width})`
    }
  })
  return {
    element,
    fit: {
      longRows: { features: features.long, dangers: dangers.long },
      longTagline: !tagline.line.fits,
      tooManyRows: rowHeight < SMALLEST_ROW_HEIGHT,
      smallRows: features.small + dangers.small,
      emptyRows: [...card.features, ...card.dangers].filter((row) => !row.t.trim()).length,
    },
  }
}

/** The same design as the back of an Ironsworn asset card, 10% larger. */
export const renderDelveBack = (card: DelveCard, deck: DelveDeck, context: RenderContext): HTMLElement => {
  const { typography } = context
  const header = headerOf(card)
  const headerWidth = (line: string) => typography.textWidth(line.toUpperCase(), TITLE, 28.6)
  const lines = (headerWidth(header) > 180 ? balanceLines(header, headerWidth) : undefined) ?? [header]
  const headerTop = BACK_MIDDLE + 39.3 - typography.baseline(`28.6pt/25pt ${TITLE}`)
  const wordTop = BACK_MIDDLE - 18.9 - typography.baseline(`17pt/20pt ${TRACK}`)
  const wordScale = Math.min(1, 176 / typography.textWidth(deck.backWord.toUpperCase(), TRACK, 17))
  const drawHeader = (line: string, i: number): TemplateResult =>
    html`<div class="cat" style="top:${(headerTop + 25.3 * i).toFixed(2)}pt"><span style="transform:scale(${Math.min(1, 176 / headerWidth(line))});transform-origin:50% 60%">${line}</span></div>`
  return createCard(
    "delve back",
    html`<div class="word" style="top:${wordTop.toFixed(2)}pt"><span style="transform:scale(${wordScale})">${deck.backWord}</span></div><div class="ln" style="left:9.9pt;top:${BACK_MIDDLE - 0.5}pt"></div><div class="ln" style="left:113.8pt;top:${BACK_MIDDLE - 0.5}pt"></div>${discIcon(backIcon(deck, 88), context, 11.76, 11.76, `top:${BACK_MIDDLE - 11.76}pt`)}${lines.map(drawHeader)}${deck.backBorder ? html`<div class="edge"></div><div class="in"></div>` : nothing}`,
  )
}
