import { type SVGTemplateResult, nothing, svg } from "lit-html"
import type { CardIcon } from "../../domain/Icon.ts"
import type { Ink } from "../../domain/StarDeck.ts"
import { type RenderContext, uniqueId } from "../RenderedCard.ts"
import { artImage, iconScale, placement } from "../icon.ts"
import { INK, type StarLook, type Tint, hexagon, polar } from "./style.ts"

interface Disc {
  readonly x: number
  readonly y: number
  readonly radius: number
}

type Attribute = string | typeof nothing
type Shade = "light" | "middle" | "strong"
type Cell = readonly [x: number, y: number, shade: Shade]

/** The small hexagons around the icon of a Starforged card */
const FRONT_CELLS: ReadonlyArray<Cell> = [
  [116.7, 2.7, "light"],
  [128, 2.7, "light"],
  [122.36, 12.6, "middle"],
  [133.68, 12.6, "strong"],
  [116.7, 22.5, "middle"],
  [128, 22.5, "strong"],
  [176.35, 37.3, "strong"],
  [170.7, 47.2, "strong"],
  [182, 47.2, "middle"],
  [176.35, 57.1, "light"],
]
/** The same for the back, in steps from the centre */
const BACK_CELLS: ReadonlyArray<Cell> = [
  [-3, -1, "light"],
  [-2, -1, "middle"],
  [2, -1, "strong"],
  [3, -1, "light"],
  [-2.5, 0, "middle"],
  [2.5, 0, "middle"],
  [-3, 1, "light"],
  [-2, 1, "strong"],
  [2, 1, "middle"],
  [3, 1, "light"],
]

const drawIcon = (
  icon: CardIcon,
  ink: Ink,
  { x, y, radius }: Disc,
  look: StarLook,
  tint: Tint,
  { shapes }: RenderContext,
): SVGTemplateResult => {
  const id = uniqueId()
  const isles = look === "isles"
  const inner = isles ? radius : radius * 0.866
  const drawDisc = (fill: Attribute, stroke: Attribute, width: Attribute) =>
    isles
      ? svg`<circle cx=${x} cy=${y} r=${radius} fill=${fill} stroke=${stroke} stroke-width=${width}/>`
      : svg`<path d=${hexagon(x, y, radius)} fill=${fill} stroke=${stroke} stroke-width=${width}/>`
  const drawArt = () => {
    if (icon.art) return artImage(icon.art)
    const path = shapes.get(icon.ref)
    if (!path) return nothing
    if (ink !== "outline") return svg`<path fill=${ink === "dark" ? INK : "#fff"} d=${path}/>`
    const outline = ((1.1 * radius) / 20 / iconScale(icon, inner)).toFixed(1)
    return svg`<path fill="#fff" stroke=${INK} stroke-width=${outline} stroke-linejoin="round" paint-order="stroke" d=${path}/>`
  }
  return svg`<clipPath id=${id}>${drawDisc(nothing, nothing, nothing)}</clipPath>${drawDisc(tint.light, nothing, nothing)}<g clip-path="url(#${id})"><g transform=${placement(icon, inner, x, y)}>${drawArt()}</g></g>${drawDisc("none", INK, ((1.12 * radius) / 20).toFixed(2))}`
}

const degrees = (angle: number): number => (angle * Math.PI) / 180

const drawArc = (opacity: string | typeof nothing) => (span: readonly [number, number]) => {
  const [from, to] = span.map((angle) => polar(26, degrees(angle)).join(" "))
  return svg`<path d="M${from}A26 26 0 0 1 ${to}" opacity=${opacity}/>`
}

const drawPoint = (inner: number, outer: number, width: number, colour: string) => (angle: number) =>
  svg`<g transform="rotate(${angle})"><path d="M${inner} ${-width}L${outer} 0L${inner} ${width}Z" fill="#fff" stroke=${colour} stroke-width=".55" stroke-linejoin="round"/><path d="M${inner} 0H${outer}L${inner} ${width}Z" fill=${colour}/></g>`

/** The compass ring of Sundered Isles. The lower part fades on the front of a card. */
const drawCompass = (x: number, y: number, scale: number, tint: Tint, full: boolean): SVGTemplateResult => {
  const ticks = Array.from({ length: 72 }, (_, i) => i * 5)
    .filter((angle) => full || angle >= 175 || angle <= 5)
    .map((angle) => `M${polar(20.9, degrees(angle)).join(" ")}L${polar(23.2, degrees(angle)).join(" ")}`)
    .join("")
  const upperArcs = [
    [188, 220],
    [230, 262],
    [278, 310],
    [320, 352],
  ] as const
  const fullArcs = [
    [5, 40],
    [50, 85],
    [95, 130],
    [140, 175],
  ] as const
  const fadedArcs = [
    [8, 40],
    [140, 172],
  ] as const
  return svg`<g transform="translate(${x} ${y}) scale(${scale})" fill="none"><path d=${ticks} stroke=${tint.middle} stroke-width=".25"/><circle r="23.8" stroke=${tint.type} stroke-width=".95" stroke-dasharray=${full ? nothing : "100.5 49.04"} transform=${full ? nothing : "rotate(159.5)"}/><g stroke=${tint.middle} stroke-width=".8">${upperArcs.map(drawArc(nothing))}${full ? fullArcs.map(drawArc(nothing)) : fadedArcs.map(drawArc(".45"))}</g>${(full ? [225, 315, 45, 135] : [225, 315]).map(drawPoint(26.2, 31.6, 2, tint.middle))}${(full ? [180, 270, 0, 90] : [180, 270, 0]).map(drawPoint(23.9, 34.3, 2.5, tint.type))}</g>`
}

export const drawFrontFrame = (
  icon: CardIcon,
  ink: Ink,
  look: StarLook,
  tint: Tint,
  context: RenderContext,
): SVGTemplateResult =>
  look === "isles"
    ? svg`${drawCompass(143.3, 29.2, 1, tint, false)}${drawIcon(icon, ink, { x: 143.3, y: 29.2, radius: 19.8 }, look, tint, context)}`
    : svg`${FRONT_CELLS.map(([x, y, shade]) => svg`<path d=${hexagon(x, y, 5.9)} fill=${tint[shade]}/>`)}${drawIcon(icon, ink, { x: 152.23, y: 29.78, radius: 20.14 }, look, tint, context)}`

export const drawBackFrame = (
  icon: CardIcon,
  look: StarLook,
  tint: Tint,
  context: RenderContext,
): SVGTemplateResult => {
  const centre = { x: 90, y: 118 }
  const { x, y } = centre
  return look === "isles"
    ? svg`${drawCompass(x, y, 1.75, tint, true)}${drawIcon(icon, "outline", { ...centre, radius: 34.6 }, look, tint, context)}`
    : svg`${BACK_CELLS.map(([column, row, shade]) => svg`<path d=${hexagon(x + column * 22.4, y + row * 19.4, 11.7)} fill=${tint[shade]}/>`)}${drawIcon(icon, "outline", { ...centre, radius: 38 }, look, tint, context)}`
}
