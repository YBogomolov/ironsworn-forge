/** The 63.5 x 88.9 mm Ironsworn asset card. All values are from the official print sheets, in points. */
import { type TemplateResult, html, nothing, render } from "lit-html"
import type { AssetCard, AssetDeck, AssetTrack } from "../domain/AssetDeck.ts"
import type { Ability } from "../domain/Deck.ts"
import { IRONSWORN_MOVES, moveMatcher } from "../domain/moves.ts"
import { type Block, type Inline, parseAssetBlocks, parseAssetText } from "../domain/richText.ts"
import {
  type FitStep,
  type RenderContext,
  type RenderedCard,
  type TextFit,
  balanceLines,
  createCard,
  fitText,
  queryElement,
} from "./RenderedCard.ts"
import { type TypographyShape, heightOf, widthOf } from "./Typography.ts"
import { backIcon, discIcon } from "./icon.ts"

const TITLE = '"Asset Title",Impact,sans-serif'
const TRACK = '"Asset Track","Arial Black",sans-serif'
const TEXT = '"Asset Text",serif'

const INNER_WIDTH = 162
const MAX_TITLE_WIDTH = 123
const RULE_DISTANCE = 17.08

/** The official cards use tracking down to about -0.05 em, and leading from 11.52 down to 11 pt. */
const OFFICIAL_STEPS: ReadonlyArray<FitStep> = [
  ...[0, -0.005, -0.01, -0.015, -0.02].map((tracking) => ({ tracking, leading: 11.52, size: 9.6 })),
  { tracking: -0.02, leading: 11.25, size: 9.6 },
  ...[-0.02, -0.03, -0.035, -0.04, -0.05].map((tracking) => ({ tracking, leading: 11, size: 9.6 })),
]
const SMALLER_STEPS: ReadonlyArray<FitStep> = [9.4, 9.2, 9, 8.8, 8.6, 8.4, 8.2, 8].map((size) => ({
  tracking: -0.03,
  leading: Number(((size * 11) / 9.6).toFixed(2)),
  size,
}))
const STEPS = [...OFFICIAL_STEPS, ...SMALLER_STEPS]

export const describeAssetFit = (fit: TextFit): string => {
  if (!fit.fits)
    return `The text is too long. Remove about ${fit.excessLines} ${fit.excessLines === 1 ? "line" : "lines"}.`
  if (fit.step === 0) return "The text fits at the standard spacing."
  return fit.step < OFFICIAL_STEPS.length
    ? "The text fits with tighter spacing, as on the dense official cards."
    : `The text fits at ${fit.size} pt. The official size is 9.6 pt.`
}

type DrawText = (text: string) => ReadonlyArray<TemplateResult | string>

const drawInline = (part: Inline): TemplateResult | string => {
  switch (part.kind) {
    case "bold":
      return html`<b>${part.text}</b>`
    case "italic":
    case "move":
      return html`<em>${part.text}</em>`
    case "text":
      return part.text
    case "clock":
    case "tally":
      return "" // only on Starforged cards
  }
}

const textDrawer = (deck: AssetDeck): DrawText => {
  const moves = deck.autoMoves ? moveMatcher(IRONSWORN_MOVES, deck.moves) : null
  return (text) => parseAssetText(text, moves).map(drawInline)
}

/** The circle of the Wingdings font: 1480/2048 em wide. It stands on the baseline. */
const ring = (filled: boolean, left: number, baseline: number) => {
  const outline = `M740 0a740 740 0 1 0 .1 0Z${filled ? "" : "M740 148a592 592 0 1 1-.1 0Z"}`
  return html`<svg class="dot" viewBox="0 0 1480 1480" style="top:${(baseline - 6.94).toFixed(3)}pt;left:${left}pt"><path fill="#231f20" fill-rule="evenodd" d=${outline}/></svg>`
}

const drawBlock = (block: Block, isFirst: boolean, baseline: number, draw: DrawText): TemplateResult => {
  switch (block.kind) {
    case "bullet":
      return html`<p class="sub"><span class="dot" style="left:1.2pt">•</span>${draw(block.text)}</p>`
    case "circle":
      return html`<p class="sub circ" style="margin-top:0">${ring(false, 1.75, baseline)}${draw(block.text)}</p>`
    case "writeIn":
      return html`<p class="fill">${draw(block.label)}:<i style="top:${(baseline + 2.38).toFixed(2)}pt"></i></p>`
    case "paragraph":
      return html`<p style=${isFirst ? "position:static" : nothing}>${draw(block.text)}</p>`
    case "choice":
      return html`` // only on Starforged cards
  }
}

const drawAbilities = (abilities: ReadonlyArray<Ability>, baseline: number, draw: DrawText) => {
  const blocks = abilities.map((ability) => parseAssetBlocks(ability.text))
  return abilities.map((ability, index) => {
    const afterBullet = blocks[index - 1]?.at(-1)?.kind === "bullet"
    return html`<div class="ab- ${index === 0 ? "first" : ""} ${afterBullet ? "x" : ""}" style="position:relative"><div class="lead" style="position:absolute;left:0;margin-top:0">${ring(ability.on, 0.04, baseline)}</div>${blocks[index]?.map((block, line) => drawBlock(block, line === 0, baseline, draw))}</div>`
  })
}

/** Fills lines from left to right. If the result is two lines, it makes their widths equal. */
const wrapLabel = (label: string, width: number, typography: TypographyShape): ReadonlyArray<string> => {
  const widthOfLine = (line: string) => typography.textWidth(line, TRACK, 8)
  const text = label.toUpperCase().trim()
  const lines: Array<string> = []
  for (const word of text.split(/\s+/)) {
    const last = lines.at(-1)
    const joined = `${last} ${word}`
    if (last !== undefined && widthOfLine(joined) <= width) lines[lines.length - 1] = joined
    else lines.push(word)
  }
  return lines.length === 2 ? (balanceLines(text, widthOfLine) ?? lines) : lines
}

/** The width of a track cell in a row of `count` cells */
const cellWidthOf = (count: number): number => 161 / count

const drawTrack = (track: AssetTrack, typography: TypographyShape) => {
  if (!track) return nothing
  const baselines = {
    track: typography.baseline(`10pt/12pt ${TRACK}`),
    opt: typography.baseline(`8pt/8pt ${TRACK}`),
  }
  const label = (x: number, cellWidth: number, y: number, text: string, kind: keyof typeof baselines) =>
    html`<div class="tt ${kind}" style="left:${x.toFixed(2)}pt;width:${cellWidth.toFixed(2)}pt;top:${(y - baselines[kind]).toFixed(2)}pt">${text}</div>`
  const drawCells = (
    count: number,
    top: number,
    bottom: number,
    slashes: string,
    labels: ReadonlyArray<TemplateResult>,
  ) => {
    const dividers = Array.from(
      { length: count + 1 },
      (_, i) => `M${9.5 + cellWidthOf(count) * i} ${top}V${bottom}`,
    ).join("")
    return html`<svg class="lines" viewBox="0 0 180 252"><path d="${slashes}M9 ${top}H171M9 ${bottom}H171${dividers}" fill="none" stroke="#6d6e71"/></svg>${labels}`
  }

  if (track.kind === "options") {
    const options = track.options.filter((option) => option.trim())
    const cell = cellWidthOf(options.length || 1)
    const labels = options.flatMap((option, i) => {
      const lines = wrapLabel(option, cell - 8, typography)
      return lines.map((line, j) =>
        label(9.5 + cell * i, cell, 232.85 - (lines.length - 1) * 4 + j * 8, line, "opt"),
      )
    })
    return drawCells(options.length || 1, 217.19, 242.85, "", labels)
  }

  const { cells } = track
  const max = Math.min(cells - 1, track.max)
  const cell = cellWidthOf(cells)
  const [top, bottom] = [220.82, 242.5]
  const labels = Array.from({ length: max + 1 }, (_, i) =>
    label(9.5 + cell * i, cell, 236.2, i === 0 ? "0" : `+${i}`, "track"),
  )
  const slashes = Array.from({ length: cells - max - 1 }, (_, i) => {
    const left = 9.5 + cell * (max + 1 + i)
    return `M${left} ${bottom}L${left + cell} ${top}`
  }).join("")
  return drawCells(cells, top, bottom, slashes, labels)
}

/** The lowest position of the text */
const textLimit = (track: AssetTrack): number => {
  if (!track) return 243.8
  return track.kind === "options" ? 212 : 215.5
}

const shrinkToWidth = (element: HTMLElement, max: number): void => {
  const width = widthOf(element)
  if (width <= max) return
  element.style.transform = `scaleX(${max / width})`
  element.style.transformOrigin = "0 0"
}

export const renderAsset = (
  card: AssetCard,
  deck: AssetDeck,
  context: RenderContext,
): RenderedCard<TextFit> => {
  const { typography } = context
  const draw = textDrawer(deck)
  const typeTop = 16.38 - typography.baseline(`9pt/12pt ${TITLE}`)
  const titleTop = 38.5 - typography.baseline(`12pt/14pt ${TITLE}`)
  const fieldBaseline = typography.baseline(`9.6pt/11.52pt ${TEXT}`)
  const fields = card.fields.map((field, i) => {
    const top = 54.2 + RULE_DISTANCE * i - fieldBaseline
    return html`<div style="left:9pt;top:${top.toFixed(2)}pt">${draw(`${field}:`)}</div><div class="rule" style="left:9pt;width:${INNER_WIDTH}pt;top:${57.02 + RULE_DISTANCE * i}pt"></div>`
  })
  const element = createCard(
    "asset front",
    html`<div class="bar"></div><div class="type" style="top:${typeTop}pt">${card.type}</div><div class="title" style="top:${titleTop}pt">${card.title.replaceAll("'", "’")}</div>${fields}<div class="body"></div>${drawTrack(card.track, typography)}${discIcon(card.icon, context, 18.36, 16.56)}<div class="edge"></div>`,
  )
  const body = queryElement(element, ".body")
  const firstBaseline = card.fields.length > 0 ? 71.16 + RULE_DISTANCE * (card.fields.length - 1) : 52.9
  const limit = textLimit(card.track)

  const layOut = ({ tracking, leading, size }: FitStep): number => {
    const baseline = typography.baseline(`${size}pt/${leading}pt ${TEXT}`)
    const top = firstBaseline - baseline
    body.style.cssText = `top:${top}pt;font-size:${size}pt;line-height:${leading}pt;letter-spacing:${tracking}em`
    const preamble = card.preamble.trim() ? html`<p class="pre">${draw(card.preamble)}</p>` : nothing
    render(html`${preamble}${drawAbilities(card.abilities, baseline, draw)}`, body)
    const lastBaseline = top + heightOf(body) - (leading - baseline)
    return lastBaseline - limit
  }

  const fit = typography.measure(element, () => {
    const result = fitText(STEPS, 9.2, layOut)
    shrinkToWidth(queryElement(element, ".title"), MAX_TITLE_WIDTH)
    shrinkToWidth(queryElement(element, ".type"), MAX_TITLE_WIDTH)
    return result
  })
  return { element, fit }
}

export const renderAssetBack = (card: AssetCard, deck: AssetDeck, context: RenderContext): HTMLElement => {
  const { typography } = context
  const typeWidth = (line: string) => typography.textWidth(line.toUpperCase(), TITLE, 26)
  const lines = (typeWidth(card.type) > 164 ? balanceLines(card.type, typeWidth) : undefined) ?? [card.type]
  const wordWidth = typography.textWidth(deck.backWord.toUpperCase(), TRACK, 15.5)
  const wordStyle = `position:static;display:inline-block${wordWidth > 160 ? `;transform:scale(${160 / wordWidth})` : ""}`
  const wordTop = 64.21 - typography.baseline(`15.5pt/18pt ${TRACK}`)
  const typeTop = 117.13 - typography.baseline(`26pt/23pt ${TITLE}`)
  return createCard(
    "asset back",
    html`<div class="word" style="top:${wordTop}pt"><span style=${wordStyle}>${deck.backWord}</span></div><div class="ln" style="left:9pt"></div><div class="ln" style="left:103.41pt"></div>${discIcon(backIcon(deck, 88), context, 10.69, 10.69)}${lines.map(
      (line, i) =>
        html`<div class="cat" style="top:${typeTop + 23.01 * i}pt"><span style="position:static;display:inline-block;transform:scale(${Math.min(1, 160 / typeWidth(line))});transform-origin:50% 60%">${line}</span></div>`,
    )}${deck.backBorder ? html`<div class="edge"></div><div class="in"></div>` : nothing}`,
  )
}
