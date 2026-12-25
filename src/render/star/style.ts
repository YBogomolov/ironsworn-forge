import { type SVGTemplateResult, nothing, svg } from "lit-html"
import { type StarCard, type TintName, isOwnColour, isTintName } from "../../domain/StarDeck.ts"
import type { TypographyShape } from "../Typography.ts"

/** The two looks of the card format. Starforged uses hexagons, and Sundered Isles uses circles. */
export type StarLook = "starforged" | "isles"

export const TITLE = '"Star Title","Star Title Sub",Impact,sans-serif'
export const LABEL = '"Star Label","Star Label Sub","Arial Black",sans-serif'
export const TEXT = '"Star Text","Star Text Sub","Arial Narrow",sans-serif'

export const INK = "#231f20"
export const FAINT = "#b5bac2"
export const SPARE = "#9aa3ae"

/** The colours of a card, from the type name to the background of the icon */
export interface Tint {
  readonly type: string
  readonly light: string
  readonly middle: string
  readonly strong: string
}

export const TINTS: Readonly<Record<TintName, Tint & { readonly label: string }>> = {
  command: {
    label: "Command vehicle, grey",
    type: "#9aa3ae",
    light: "#dcdde1",
    middle: "#c3c7cd",
    strong: "#abb2bc",
  },
  module: {
    label: "Module, purple",
    type: "#7f5a90",
    light: "#cec2d6",
    middle: "#ae97b8",
    strong: "#9274a1",
  },
  support: {
    label: "Support vehicle, indigo",
    type: "#4a5790",
    light: "#bdbcd4",
    middle: "#9090b7",
    strong: "#696ea0",
  },
  path: { label: "Path, blue", type: "#3f7faa", light: "#c1cedf", middle: "#93adca", strong: "#6991b7" },
  companion: {
    label: "Companion, teal",
    type: "#3d8b8a",
    light: "#c1d1d2",
    middle: "#94b5b5",
    strong: "#689d9c",
  },
  deed: { label: "Deed, green", type: "#4b974f", light: "#c1d0b8", middle: "#95b389", strong: "#6c9b60" },
}

const tintOfType = (type: string): TintName => {
  const name = type.toLowerCase()
  if (/command|incidental/.test(name)) return "command"
  if (name.includes("vehicle")) return "support"
  return (
    Object.keys(TINTS)
      .filter(isTintName)
      .find((tint) => name.includes(tint)) ?? "path"
  )
}

const tintOfColour = (colour: string): Tint => {
  const channels = [1, 3, 5].map((start) => Number.parseInt(colour.slice(start, start + 2), 16))
  const mixWithWhite = (share: number) =>
    `#${channels
      .map((channel) =>
        Math.round(255 - (255 - channel) * share)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")}`
  return { type: colour, light: mixWithWhite(0.32), middle: mixWithWhite(0.58), strong: mixWithWhite(0.82) }
}

export const tintOf = ({ colour, type }: Pick<StarCard, "colour" | "type">): Tint => {
  if (isOwnColour(colour)) return tintOfColour(colour)
  return TINTS[isTintName(colour) ? colour : tintOfType(type)]
}

type Point = readonly [x: string, y: string]

export const polar = (radius: number, angle: number): Point => [
  (radius * Math.cos(angle)).toFixed(2),
  (radius * Math.sin(angle)).toFixed(2),
]

/** The path of a hexagon that stands on a corner */
export const hexagon = (x: number, y: number, radius: number): string => {
  const corners = Array.from({ length: 6 }, (_, i) => {
    const [dx, dy] = polar(radius, -Math.PI / 2 + (i * Math.PI) / 3)
    return `${(x + Number(dx)).toFixed(2)} ${(y + Number(dy)).toFixed(2)}`
  })
  return `M${corners.join("L")}Z`
}

export interface LabelStyle {
  readonly family: string
  readonly size: number
  readonly fill: string
}

export interface FittedLabel extends LabelStyle {
  readonly x: number
  readonly y: number
  readonly maxWidth: number
  readonly centred?: boolean
  /** Letter spacing in points */
  readonly spacing?: number
}

export const drawLabel = (
  text: string,
  { x, y, family, size, fill, centred = false }: LabelStyle & { x: number; y: number; centred?: boolean },
): SVGTemplateResult =>
  svg`<text x=${x} y=${y} font-family=${family} font-size=${size} fill=${fill} text-anchor=${centred ? "middle" : nothing}>${text}</text>`

/** A label that becomes narrower if it is too wide. */
export const drawFittedLabel = (
  text: string,
  label: FittedLabel,
  typography: TypographyShape,
): SVGTemplateResult => {
  const { x, y, family, size, fill, maxWidth, centred = false, spacing = 0 } = label
  const width = typography.textWidth(text, family, size) + spacing * text.length
  const scale = Math.min(1, maxWidth / width)
  return svg`<text x="0" y="0" font-family=${family} font-size=${size} fill=${fill} transform="translate(${x} ${y}) scale(${scale} 1)" text-anchor=${centred ? "middle" : nothing} letter-spacing=${spacing || nothing}>${text}</text>`
}
