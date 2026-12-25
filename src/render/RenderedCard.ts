import { type TemplateResult, render } from "lit-html"
import type { TypographyShape } from "./Typography.ts"

/** What a renderer needs besides the card and its deck. */
export interface RenderContext {
  readonly typography: TypographyShape
  /** Path data of the library icons that are loaded, by "author/name" */
  readonly shapes: ReadonlyMap<string, string>
}

export interface RenderedCard<Fit> {
  readonly element: HTMLElement
  readonly fit: Fit
}

/** The result of the fit steps: the step that fits, or the number of lines that are too many. */
export type TextFit =
  | { readonly fits: true; readonly step: number; readonly size: number }
  | { readonly fits: false; readonly excessLines: number }

/** One attempt to fit the text of a card */
export interface FitStep {
  /** Letter spacing in em */
  readonly tracking: number
  readonly leading: number
  readonly size: number
}

/** Tolerance in points for text that touches its limit */
const TOLERANCE = 0.05

/** Tries the steps in order. `layOut` applies a step and gives the height above the limit, in points. */
export const fitText = (
  steps: ReadonlyArray<FitStep>,
  smallestLeading: number,
  layOut: (step: FitStep) => number,
): TextFit => {
  let excess = 0
  for (const [index, step] of steps.entries()) {
    excess = layOut(step)
    if (excess <= TOLERANCE) return { fits: true, step: index, size: step.size }
  }
  return { fits: false, excessLines: Math.ceil(excess / smallestLeading) }
}

export const createCard = (className: string, content: TemplateResult): HTMLElement => {
  const element = document.createElement("div")
  element.className = `card ${className}`
  render(content, element)
  return element
}

export const queryElement = (root: ParentNode, selector: string): HTMLElement => {
  const element = root.querySelector<HTMLElement>(selector)
  if (!element) throw new TypeError(`The template has no element "${selector}"`)
  return element
}

let lastId = 0
/** An id for references inside an SVG. The same card can be in the document more than once. */
export const uniqueId = (): string => {
  lastId += 1
  return `svg-${lastId}`
}

/** Splits the words into two lines of about the same width. Gives undefined for a single word. */
export const balanceLines = (
  text: string,
  widthOfLine: (line: string) => number,
): readonly [string, string] | undefined => {
  const words = text.trim().split(/\s+/)
  const widest = (lines: readonly [string, string]) => Math.max(...lines.map(widthOfLine))
  return words
    .slice(1)
    .map((_, index) => [words.slice(0, index + 1).join(" "), words.slice(index + 1).join(" ")] as const)
    .toSorted((a, b) => widest(a) - widest(b))[0]
}
