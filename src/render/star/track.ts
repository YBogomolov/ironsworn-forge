import { type SVGTemplateResult, nothing, svg } from "lit-html"
import type { StarTrack } from "../../domain/StarDeck.ts"
import type { TypographyShape } from "../Typography.ts"
import { FAINT, INK, LABEL, SPARE, type StarLook, drawFittedLabel, drawLabel, hexagon } from "./style.ts"

const LEFT = 9.65
const ROUNDING = 2.95

interface Box {
  readonly x: number
  readonly width: number
  readonly top: number
  readonly bottom: number
  readonly isFirst: boolean
  readonly isLast: boolean
  readonly colour: string
}

/** A box with rounded corners at the outer ends of the row */
const roundedPath = ({ x, width, top, bottom, isFirst, isLast }: Box): string => {
  const r = ROUNDING
  const right = isLast ? `a${r} ${r} 0 0 1 ${r} ${r}V${bottom - r}a${r} ${r} 0 0 1-${r} ${r}` : `V${bottom}`
  const left = isFirst ? `a${r} ${r} 0 0 1-${r}-${r}V${top + r}a${r} ${r} 0 0 1 ${r}-${r}` : ""
  const start = x + (isFirst ? r : 0)
  return `M${start} ${top}H${x + width - (isLast ? r : 0)}${right}H${start}${left}Z`
}

/** A box in the shape of a hexagon that stands on a corner */
const hexagonPath = ({ x, width, top, bottom }: Box): string => {
  const slope = Math.min(8.37, width / 2)
  const end = x + width
  return `M${x + slope} ${top}L${x} ${top + 4.83}V${bottom - 4.83}L${x + slope} ${bottom}H${end - slope}L${end} ${bottom - 4.83}V${top + 4.83}L${end - slope} ${top}Z`
}

const drawBox = (box: Box, look: StarLook): SVGTemplateResult =>
  svg`<path d=${look === "isles" ? roundedPath(box) : hexagonPath(box)} fill="#fff" stroke=${box.colour} stroke-width="1.31"/>`

/** The place of a condition. The x values start at the end of the boxes. */
interface ConditionPlace {
  readonly markX: number
  readonly pillX: number
  readonly textX: number
  readonly pillTop: number
  readonly baseline: number
  readonly markTop: number
}

const place = (
  ...[markX, pillX, textX, pillTop, baseline, markTop]: [number, number, number, number, number, number]
) => ({ markX, pillX, textX, pillTop, baseline, markTop }) satisfies ConditionPlace

const UPPER_ISLES = place(-0.9, 4.5, 10.45, 222.51, 229.81, 222.04)
const LOWER_ISLES = place(-0.9, 4.5, 10.45, 233.46, 240.76, 232.91)
const CONDITION_PLACES: Readonly<
  Record<
    StarLook,
    { readonly one: ReadonlyArray<ConditionPlace>; readonly two: ReadonlyArray<ConditionPlace> }
  >
> = {
  isles: { one: [LOWER_ISLES], two: [UPPER_ISLES, LOWER_ISLES] },
  starforged: {
    one: [place(-2.93, 1.9, 7.8, 228, 235.3, 227.4)],
    two: [place(-4.58, 0, 5.05, 220.57, 227.86, 219.99), place(-1.4, 2.6, 8.54, 232.65, 239.94, 232)],
  },
}

const drawConditions = (
  conditions: ReadonlyArray<string>,
  end: number,
  look: StarLook,
  typography: TypographyShape,
) => {
  const names = conditions.map((name) => name.trim().toUpperCase()).filter(Boolean)
  const places = CONDITION_PLACES[look][names.length > 1 ? "two" : "one"]
  const pills = names.flatMap((name, i) => {
    const spot = places[i]
    if (!spot) return []
    const pillEnd = end + spot.textX + typography.textWidth(name, LABEL, 7.5) + 2.9
    const markX = end + spot.markX
    const mark =
      look === "isles"
        ? svg`<rect x=${markX} y=${spot.markTop} width="9.8" height="10.2" rx="2" fill="#fff" stroke=${INK}/>`
        : svg`<path d=${hexagon(markX + 4.51, spot.markTop + 5.21, 5.21)} fill="#fff" stroke=${INK}/>`
    const pill = `M${end + spot.pillX} ${spot.pillTop}H${pillEnd - 3.6}a3.6 3.6 0 0 1 3.6 3.6v1.93a3.6 3.6 0 0 1-3.6 3.6H${end + spot.pillX}Z`
    const label = drawLabel(name, {
      x: end + spot.textX,
      y: spot.baseline,
      family: LABEL,
      size: 7.5,
      fill: "#fff",
    })
    return [{ pillEnd, template: svg`<path d=${pill} fill=${INK}/>${mark}${label}` }]
  })
  return {
    templates: pills.map((pill) => pill.template),
    end: Math.max(end, ...pills.map((pill) => pill.pillEnd)),
  }
}

export const drawTrack = (track: StarTrack, look: StarLook, typography: TypographyShape) => {
  if (!track) return nothing

  if (track.kind === "options") {
    const options = track.options.filter((option) => option.trim())
    const count = options.length || 1
    const width = 160.7 / count
    const boxes = Array.from({ length: count }, (_, i) =>
      drawBox(
        {
          x: LEFT + width * i,
          width,
          top: 226,
          bottom: 242.34,
          isFirst: i === 0,
          isLast: i === count - 1,
          colour: INK,
        },
        look,
      ),
    )
    const labels = options.map((option, i) =>
      drawFittedLabel(
        option.toUpperCase(),
        {
          x: LEFT + width * (i + 0.5),
          y: 237.1,
          family: LABEL,
          size: 8,
          fill: SPARE,
          maxWidth: width - 6,
          centred: true,
        },
        typography,
      ),
    )
    return svg`${boxes}${labels}`
  }

  const count = track.max + 1
  const isles = look === "isles"
  const boxX = (i: number) => LEFT + (isles ? 16.705 : 16.79) * i
  const width = 16.73
  const drawCell = (_: unknown, i: number) =>
    drawBox(
      {
        x: boxX(i),
        width,
        top: isles ? 222.83 : 222.93,
        bottom: isles ? 242.34 : 242.24,
        isFirst: i === 0,
        isLast: i === count - 1,
        colour: i < track.spare ? SPARE : INK,
      },
      look,
    )
  const labels = Array.from({ length: count }, (_, i) =>
    drawLabel(String(track.max - i), {
      x: Number((boxX(i) + 8.36).toFixed(2)),
      y: 236.1,
      family: LABEL,
      size: 9,
      fill: FAINT,
      centred: true,
    }),
  )
  const conditions = drawConditions(track.conditions, boxX(count - 1) + width, look, typography)
  const content = svg`${Array.from({ length: count }, drawCell)}${labels}${conditions.templates}`
  // Long conditions make the full track smaller, so that it stays inside the card.
  const scale = Math.min(1, 162 / (conditions.end - 9))
  return scale < 1
    ? svg`<g transform="translate(9 242.9) scale(${scale}) translate(-9 -242.9)">${content}</g>`
    : content
}
