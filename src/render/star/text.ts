import { type TemplateResult, html, nothing, svg } from "lit-html"
import { type Block, type Inline, parseStarBlocks, parseStarText } from "../../domain/richText.ts"
import { clamp } from "../../domain/lenient.ts"
import { INK, type StarLook, type Tint, hexagon, polar } from "./style.ts"

const drawClock = (count: number, look: StarLook, tint: Tint): TemplateResult => {
  const segments = clamp(count, 2, 12)
  const isles = look === "isles"
  const radius = isles ? 19.5 : 18.4
  const spokes = Array.from(
    { length: segments },
    (_, i) => `M0 0L${polar(radius, -Math.PI / 2 + (i * 2 * Math.PI) / segments).join(" ")}`,
  ).join("")
  return html`<svg class="clock" viewBox="-20.2 -20.2 40.4 40.4"><g fill=${isles ? tint.light : "#fff"} stroke=${INK} stroke-width=${isles ? 1 : 1.3}><circle r=${radius}/><path d=${spokes}/></g></svg>`
}

const TALLY_BOX = html`<svg class="tally" viewBox="0 0 77 59"><rect x="2" y="2" width="75" height="57" rx="3" fill="#231f20"/><rect x=".5" y=".5" width="74.7" height="57" rx="3" fill="#fff" stroke="#231f20"/></svg>`
const CHECK_BOX = html`<svg class="check" viewBox="0 0 18.5 18.6"><rect x="1" y="1" width="17.5" height="17.6" rx="3" fill="#231f20"/><rect x=".5" y=".5" width="16.5" height="16.5" rx="2.6" fill="#fff" stroke="#231f20"/></svg>`

const BULLET_STAR = Array.from({ length: 4 }, (_, i) => {
  const [x, y] = polar(2.3, (i * Math.PI) / 4)
  return `M${x} ${y}L${-Number(x)} ${-Number(y)}`
}).join("")

/** The circle or hexagon at the start of an ability */
export const drawMarker = (filled: boolean, baseline: number, look: StarLook): TemplateResult => {
  const isles = look === "isles"
  const fill = filled ? INK : "#fff"
  const shape = isles
    ? svg`<circle r="4.15" fill=${fill} stroke=${INK} stroke-width="1.1"/>`
    : svg`<path d=${hexagon(0, 0, 4.35)} fill=${fill} stroke=${INK} stroke-width="1.25"/>`
  return html`<svg class="mk" style="top:${baseline - (isles ? 7.6 : 8.1)}pt" viewBox="-5 -5 10 10">${shape}</svg>`
}

export interface TextStyle {
  readonly look: StarLook
  readonly tint: Tint
  /** Finds the move names, or null if the deck does not highlight them */
  readonly moves: RegExp | null
}

const drawInline =
  ({ look, tint }: TextStyle) =>
  (part: Inline): TemplateResult | string => {
    switch (part.kind) {
      case "bold":
        return html`<b>${part.text}</b>`
      case "italic":
        return html`<em>${part.text}</em>`
      case "move":
        return html`<u>${part.text}</u>`
      case "clock":
        return drawClock(part.segments, look, tint)
      case "tally":
        return TALLY_BOX
      case "text":
        return part.text
    }
  }

/** Draws paragraphs, options, write-in lines and choice rows. */
export const drawBlocks = (
  text: string,
  baseline: number,
  style: TextStyle,
): ReadonlyArray<TemplateResult> => {
  const draw = (line: string) => parseStarText(line, style.moves).map(drawInline(style))
  const blocks = parseStarBlocks(text)
  return blocks.map((block: Block, i) => {
    switch (block.kind) {
      case "bullet":
        return html`<p class="sub"><svg class="st" style="top:${(baseline - 5.6).toFixed(2)}pt" viewBox="-3 -3 6 6"><path d=${BULLET_STAR} stroke=${INK} stroke-width=".6"/></svg>${draw(block.text)}</p>`
      case "choice":
        return html`<p class="pick" style="background:${style.tint.light}"><i></i><span>${draw(block.left)}</span><span>${draw(block.right)}</span></p>`
      case "writeIn":
        return html`<p class="fill"><span>${block.label}</span>${block.box ? CHECK_BOX : nothing}</p>`
      case "paragraph":
      case "circle":
        return html`<p class=${blocks[i - 1]?.kind === "bullet" ? "after" : nothing}>${draw(block.text)}</p>`
    }
  })
}
