/** The 63.5 x 88.9 mm asset card of Starforged and Sundered Isles. All values are from the official sheets, in points. */
import { type TemplateResult, html, nothing, render, svg } from "lit-html"
import { STARFORGED_MOVES, moveMatcher } from "../../domain/moves.ts"
import { curlyQuotes } from "../../domain/richText.ts"
import type { StarCard, StarDeck, StarTrack } from "../../domain/StarDeck.ts"
import {
  type FitStep,
  type RenderContext,
  type RenderedCard,
  type TextFit,
  balanceLines,
  createCard,
  fitText,
  queryElement,
} from "../RenderedCard.ts"
import { type TypographyShape, heightOf } from "../Typography.ts"
import { backIcon } from "../icon.ts"
import { drawBackFrame, drawFrontFrame } from "./frame.ts"
import { FAINT, INK, LABEL, type StarLook, TEXT, TITLE, drawFittedLabel, drawLabel, tintOf } from "./style.ts"
import { type TextStyle, drawBlocks, drawMarker } from "./text.ts"
import { drawTrack } from "./track.ts"

interface LookSpec {
  readonly titleWidth: number
  /** The write-in line of a card with one field */
  readonly ruleY: number
  /** Where a write-in line stops, to stay clear of the frame: up to `y`, it ends at `x` */
  readonly ruleEnds: ReadonlyArray<{ readonly y: number; readonly x: number }>
  /** The space beside the opening text that the icon frame needs */
  readonly gapWidth: number
}

const LOOKS: Readonly<Record<StarLook, LookSpec>> = {
  starforged: {
    titleWidth: 101,
    ruleY: 46,
    ruleEnds: [
      { y: 39, x: 129.2 },
      { y: 47, x: 135.4 },
      { y: 52, x: 146.2 },
    ],
    gapWidth: 44,
  },
  isles: {
    titleWidth: 100,
    ruleY: 44,
    ruleEnds: [
      { y: 40, x: 115 },
      { y: 45, x: 121.7 },
      { y: 52, x: 130 },
      { y: 56, x: 146 },
    ],
    gapWidth: 56,
  },
}

/** The official cards use 9 pt with a leading of 10 to 10.5 pt. */
const OFFICIAL_STEPS: ReadonlyArray<FitStep> = [
  { tracking: 0, leading: 10.4, size: 9 },
  { tracking: 0, leading: 10.2, size: 9 },
  { tracking: 0, leading: 10, size: 9 },
  { tracking: -0.005, leading: 10, size: 9 },
  { tracking: -0.01, leading: 10, size: 9 },
  { tracking: -0.015, leading: 9.9, size: 9 },
  { tracking: -0.02, leading: 9.8, size: 9 },
]
const SMALLER_STEPS: ReadonlyArray<FitStep> = [8.8, 8.6, 8.4, 8.2, 8, 7.8, 7.6, 7.4].map((size) => ({
  tracking: -0.01,
  leading: Number((size * 1.1).toFixed(2)),
  size,
}))
const STEPS = [...OFFICIAL_STEPS, ...SMALLER_STEPS]

export const describeStarFit = (fit: TextFit): string => {
  if (!fit.fits)
    return `The text is too long. Remove about ${fit.excessLines} ${fit.excessLines === 1 ? "line" : "lines"}.`
  if (fit.step === 0) return "The text fits at the standard spacing."
  return fit.step < OFFICIAL_STEPS.length
    ? "The text fits with tighter spacing."
    : `The text fits at ${fit.size} pt. The official size is 9 pt.`
}

const ABILITIES_TOP = 58
const FRAME_BOTTOM = 52.5
/** The opening text starts higher if it has more lines: at most one line, two lines, or more. */
const OPENING_STARTS = [
  { top: 43.1, maxLines: 1 },
  { top: 40, maxLines: 2 },
  { top: 37.1, maxLines: 9 },
]

const textLimit = (track: StarTrack): number => {
  if (!track) return 242.3
  return track.kind === "options" ? 218.5 : 219
}

/** One line in capitals, or two lines of about the same width */
const wrapHeading = (
  text: string,
  family: string,
  size: number,
  maxWidth: number,
  typography: TypographyShape,
): ReadonlyArray<string> => {
  const heading = curlyQuotes(text).trim().toUpperCase()
  const widthOfLine = (line: string) => typography.textWidth(line, family, size)
  return (widthOfLine(heading) > maxWidth ? balanceLines(heading, widthOfLine) : undefined) ?? [heading]
}

interface Heading {
  readonly template: TemplateResult["values"][number]
  /** Where the text starts, or undefined if there are no write-in fields */
  readonly textTop: number | undefined
  /** The title has two lines, which move the text down */
  readonly isTall: boolean
}

const drawHeading = (
  card: StarCard,
  look: StarLook,
  typeColour: string,
  typography: TypographyShape,
): Heading => {
  const spec = LOOKS[look]
  const titleLines = wrapHeading(card.title, TITLE, 13, spec.titleWidth, typography)
  const isTall = titleLines.length > 1
  const type = drawFittedLabel(
    curlyQuotes(card.type).toUpperCase(),
    { x: 9, y: 15.04, family: LABEL, size: 8, fill: typeColour, maxWidth: 101, spacing: 0.37 },
    typography,
  )
  const title = titleLines.map((line, i) =>
    drawFittedLabel(
      line,
      {
        x: 9,
        y: 26.4 + 12 * i,
        family: TITLE,
        size: 13,
        fill: INK,
        maxWidth: spec.titleWidth + 4,
        spacing: 0.11,
      },
      typography,
    ),
  )
  const isSingle = card.fields.length === 1
  const ruleY = (i: number) => (isSingle ? (isTall ? 51.8 : spec.ruleY) : 38.5 + 12.5 * i + (isTall ? 11 : 0))
  const fields = card.fields.map((field, i) => {
    const y = ruleY(i)
    const end = spec.ruleEnds.find((limit) => y < limit.y)?.x ?? 171
    const label = drawLabel(curlyQuotes(field).toUpperCase(), {
      x: 9,
      y: y - 1.6,
      family: LABEL,
      size: 7.5,
      fill: FAINT,
    })
    return svg`${label}<path d="M9 ${y}H${end}" stroke=${INK}/>`
  })
  const lastRule = card.fields.length > 0 ? ruleY(card.fields.length - 1) : undefined
  return {
    template: svg`${type}${title}${fields}`,
    textTop: lastRule === undefined ? undefined : lastRule + (isSingle ? 14 : 13),
    isTall,
  }
}

const drawGap = (width: number, height: number): TemplateResult =>
  html`<div class="gap" style="width:${width}pt;height:${height}pt"></div>`

/** Draws the opening text around the icon frame. Gives the position of its first baseline. */
const layOutOpening = (
  element: HTMLElement,
  text: string,
  heading: Heading,
  hasAbilities: boolean,
  { baseline, leading, look, style }: { baseline: number; leading: number; look: StarLook; style: TextStyle },
): number => {
  const blocks = drawBlocks(text, baseline, style)
  const place = (): number => {
    if (heading.textTop !== undefined) {
      const gap = look === "isles" ? nothing : drawGap(16, 64 - heading.textTop)
      render(html`${gap}${blocks}`, element)
      return heading.textTop
    }
    let top = ABILITIES_TOP
    for (const start of OPENING_STARTS) {
      top = start.top + (heading.isTall ? 10 : 0)
      render(html`${drawGap(LOOKS[look].gapWidth, FRAME_BOTTOM - top)}${blocks}`, element)
      if (heightOf(element) <= leading * start.maxLines + 0.5) break
    }
    return top
  }
  element.style.paddingBottom = ""
  const top = place()
  if (hasAbilities)
    element.style.paddingBottom = `${Math.max(ABILITIES_TOP - top - heightOf(element), 3.2)}pt`
  return top
}

export const renderStar =
  (look: StarLook) =>
  (card: StarCard, deck: StarDeck, context: RenderContext): RenderedCard<TextFit> => {
    const { typography } = context
    const tint = tintOf(card)
    const style: TextStyle = {
      look,
      tint,
      moves: deck.autoMoves ? moveMatcher(STARFORGED_MOVES, deck.moves) : null,
    }
    const heading = drawHeading(card, look, tint.type, typography)
    const element = createCard(
      `star ${look}`,
      html`<svg class="art" viewBox="0 0 180 252">${drawFrontFrame(card.icon, card.ink, look, tint, context)}${heading.template}${drawTrack(card.track, look, typography)}</svg><div class="body"></div><div class="edge"></div>`,
    )
    const body = queryElement(element, ".body")
    const opening = card.preamble.trim()
    const hasAbilities = card.abilities.length > 0

    const layOut = ({ tracking, leading, size }: FitStep): number => {
      const baseline = typography.baseline(`${size}pt/${leading}pt ${TEXT}`)
      body.style.cssText = `font-size:${size}pt;line-height:${leading}pt;letter-spacing:${tracking}em`
      const abilities = card.abilities.map(
        (ability) =>
          html`<div class="ab-">${drawMarker(ability.on, baseline, look)}${drawBlocks(ability.text, baseline, style)}</div>`,
      )
      render(html`${opening ? html`<div class="pre"></div>` : nothing}${abilities}`, body)
      const top = opening
        ? layOutOpening(queryElement(body, ".pre"), opening, heading, hasAbilities, {
            baseline,
            leading,
            look,
            style,
          })
        : (heading.textTop ?? ABILITIES_TOP)
      body.style.top = `${top - baseline}pt`
      const lastBaseline = top - baseline + heightOf(body) - (leading - baseline)
      return lastBaseline - textLimit(card.track)
    }

    const fit = typography.measure(element, () => fitText(STEPS, 8.2, layOut))
    return { element, fit }
  }

export const renderStarBack =
  (look: StarLook) =>
  (card: StarCard, deck: StarDeck, context: RenderContext): HTMLElement => {
    const { typography } = context
    const tint = tintOf(card)
    const word = wrapHeading(deck.backWord, TITLE, 19, 150, typography)
    const type = wrapHeading(card.type, LABEL, 14, 150, typography)
    const wordTop = word.length > 1 ? 34 : 44
    const common = { x: 90, maxWidth: 154, centred: true }
    return createCard(
      `star back ${look}`,
      html`<svg class="art" viewBox="0 0 180 252">${drawBackFrame(backIcon(deck, 80), look, tint, context)}${word.map(
        (line, i) =>
          drawFittedLabel(
            line,
            { ...common, y: wordTop + 18 * i, family: TITLE, size: 19, fill: INK },
            typography,
          ),
      )}${type.map((line, i) =>
        drawFittedLabel(
          line,
          { ...common, y: 204 + 15 * i, family: LABEL, size: 14, fill: tint.type },
          typography,
        ),
      )}</svg>${deck.backBorder ? html`<div class="edge"></div>` : nothing}`,
    )
  }
