import { html, nothing, svg } from "lit-html"
import type { Paper } from "../domain/Deck.ts"
import type { PageSize, SheetLayout } from "../modes/Mode.ts"

const PAGE_SIZES: Readonly<Record<Paper, PageSize>> = {
  A4: { width: 595.276, height: 841.89 },
  Letter: { width: 612, height: 792 },
}

/** The CSS name of the page format */
export const pageRule = (paper: Paper): string => `@page{size:${paper === "A4" ? "A4" : "letter"};margin:0}`

export interface PrintedCard {
  readonly front: () => HTMLElement
  readonly back: () => HTMLElement
}

export interface SheetOptions {
  readonly id: string
  readonly paper: Paper
  readonly card: PageSize
  readonly layout: SheetLayout
  readonly backs: boolean
  readonly backBorder: boolean
  /** An empty text prints no credits */
  readonly credits: string
}

const chunk = <A>(items: ReadonlyArray<A>, size: number): ReadonlyArray<ReadonlyArray<A>> =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size))

/** Draws the pages. Each page of fronts comes before its backs, for two-sided print that flips on the long edge. */
export const drawSheets = (cards: ReadonlyArray<PrintedCard>, options: SheetOptions) => {
  const { id, paper, card, layout, backs, backBorder, credits } = options
  const { columns, rows, gap, markStyle } = layout
  const page = PAGE_SIZES[paper]
  const stepX = card.width + gap
  const stepY = card.height + gap
  const left = (page.width - stepX * columns + gap) / 2
  const top = (page.height - stepY * rows + gap) / 2

  const place = (element: HTMLElement, column: number, row: number): HTMLElement => {
    element.style.left = `${left + stepX * column}pt`
    element.style.top = `${top + stepY * row}pt`
    return element
  }
  const drawPage = (content: ReadonlyArray<HTMLElement>, hasMarks: boolean, note: string) => {
    const marks = hasMarks ? layout.cutMarks(page, left, top) : []
    const bottom = layout.creditBottom?.[paper]
    // The height is a little less than the page, because rounding can otherwise add an empty page.
    return html`<div class="sheet ${id}" style="width:${page.width}pt;height:${page.height - 0.6}pt"><svg style="left:0;top:0;width:${page.width}pt;height:${page.height}pt" viewBox="0 0 ${page.width} ${page.height}" stroke=${markStyle.stroke} stroke-width=${markStyle.width} stroke-dasharray=${markStyle.dashes}>${marks.map((mark) => svg`<path d=${mark}/>`)}</svg>${content}${
      note
        ? html`<p style=${bottom === undefined ? nothing : `bottom:${bottom}`}><span>${note}</span></p>`
        : nothing
    }</div>`
  }

  const row = (i: number) => Math.floor(i / columns)
  return chunk(cards, columns * rows).map((group) => {
    const fronts = group.map((printed, i) => place(printed.front(), i % columns, row(i)))
    const front = drawPage(fronts, true, credits)
    if (!backs) return front
    const mirrored = group.map((printed, i) => place(printed.back(), columns - 1 - (i % columns), row(i)))
    return html`${front}${drawPage(mirrored, backBorder, "")}`
  })
}
