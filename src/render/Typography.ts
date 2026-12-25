import { Context, Effect, Layer } from "effect"

/** CSS pixels in a point */
export const PIXELS_PER_POINT = 96 / 72

/** Text measurement. All sizes and results are in points. */
export interface TypographyShape {
  /** The distance from the top of a line box to its baseline, for a CSS font such as `9pt/12pt "Asset Title"`. */
  readonly baseline: (font: string) => number
  readonly textWidth: (text: string, family: string, size: number) => number
  /** Puts the element in the document while `read` measures it. */
  readonly measure: <A>(element: HTMLElement, read: () => A) => A
  /** Forgets all baselines. Call it after a font changes. */
  readonly reset: Effect.Effect<void>
}

export const heightOf = (element: Element): number =>
  element.getBoundingClientRect().height / PIXELS_PER_POINT
export const widthOf = (element: Element): number => element.getBoundingClientRect().width / PIXELS_PER_POINT

const make = Effect.sync((): TypographyShape => {
  const lab = document.createElement("div")
  lab.className = "lab"
  lab.ariaHidden = "true"
  document.body.append(lab)
  const canvas = document.createElement("canvas").getContext("2d")
  const baselines = new Map<string, number>()

  const measure = <A>(element: HTMLElement, read: () => A): A => {
    lab.append(element)
    const result = read()
    element.remove()
    return result
  }

  const measureBaseline = (font: string): number => {
    const line = document.createElement("div")
    line.style.cssText = `position:absolute;font:${font};white-space:nowrap;text-rendering:geometricPrecision`
    const foot = document.createElement("span")
    foot.style.cssText = "display:inline-block;width:1px;height:0"
    line.append("H", foot)
    return measure(
      line,
      () => (foot.getBoundingClientRect().bottom - line.getBoundingClientRect().top) / PIXELS_PER_POINT,
    )
  }

  return {
    measure,
    // The distance is different in each font file. Exact baselines need a measurement.
    baseline: (font) => {
      const known = baselines.get(font)
      if (known !== undefined) return known
      const value = measureBaseline(font)
      baselines.set(font, value)
      return value
    },
    textWidth: (text, family, size) => {
      if (!canvas) return 0
      canvas.font = `${size * 10}px ${family}` // a large size gives a more accurate width
      return canvas.measureText(text).width / 10
    },
    reset: Effect.sync(() => baselines.clear()),
  }
})

export class Typography extends Context.Service<Typography, TypographyShape>()("forge/render/Typography") {
  static readonly layer = Layer.effect(Typography, make)
}
