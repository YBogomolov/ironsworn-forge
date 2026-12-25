/** Reads and changes SVG pictures. All functions are synchronous and work on markup. */
import { Schema } from "effect"
import type { IconStyle } from "../domain/Icon.ts"

export class InvalidSvgError extends Schema.TaggedError<InvalidSvgError, { readonly brand: unique symbol }>()(
  "InvalidSvgError",
  {
    message: Schema.String,
  },
) {}

export const parseSvg = (markup: string): Element => {
  const parsed = new DOMParser().parseFromString(markup, "image/svg+xml")
  if (parsed.querySelector("parsererror") || parsed.documentElement.localName !== "svg") {
    throw new InvalidSvgError({ message: "not a valid SVG" })
  }
  return parsed.documentElement
}

/** The path data of an icon of game-icons.net: the white paths on the black background. */
export const readLibraryShape = (markup: string): string =>
  [...parseSvg(markup).querySelectorAll('path[fill="#fff"]')]
    .map((path) => path.getAttribute("d") ?? "")
    .join("")

const DROPPED_ELEMENTS = /^(metadata|script|foreignObject|title|desc|animate.*|set)$/
const SVG_NAMESPACE = "http://www.w3.org/2000/svg"

const isDroppedAttribute = ({ name, prefix, localName }: Attr): boolean =>
  /^on/i.test(name) ||
  (prefix !== null && !/^(xlink|xml|xmlns)$/.test(prefix)) ||
  (prefix === "xmlns" && localName !== "xlink")

const removeComments = (root: Element): void => {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_COMMENT)
  const comments: Array<Comment> = []
  while (walker.nextNode()) {
    if (walker.currentNode instanceof Comment) comments.push(walker.currentNode)
  }
  for (const comment of comments) comment.remove()
}

/** Removes scripts, metadata and editor attributes, and sets the size to 512. */
export const cleanSvg = (markup: string): string => {
  const root = parseSvg(markup)
  for (const element of root.querySelectorAll("*")) {
    if (element.namespaceURI !== SVG_NAMESPACE || DROPPED_ELEMENTS.test(element.localName)) element.remove()
  }
  for (const element of [root, ...root.querySelectorAll("*")]) {
    for (const attribute of Array.from(element.attributes)) {
      if (isDroppedAttribute(attribute)) element.removeAttributeNode(attribute)
    }
  }
  removeComments(root)
  if (!root.getAttribute("viewBox")) {
    // The size can have a unit, such as "24px".
    const size = (name: string) => Number(/^[\d.]+/.exec(root.getAttribute(name) ?? "")?.[0]) || 512
    root.setAttribute("viewBox", `0 0 ${size("width")} ${size("height")}`)
  }
  root.setAttribute("width", "512")
  root.setAttribute("height", "512")
  root.removeAttribute("preserveAspectRatio")
  return new XMLSerializer().serializeToString(root).replaceAll(/>\s+</g, "><")
}

export const svgDataUrl = (markup: string): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`

type Rgb = readonly [red: number, green: number, blue: number]
/** The colour of the disc that is behind the icons */
const DARK: Rgb = [65, 64, 66]

/** The share of white for a brightness from 0 to 1 */
const lightness = (luma: number, style: IconStyle): number => {
  switch (style) {
    case "solid":
      return 1
    case "tones":
      return luma
    case "invert":
      return luma < 0.45 ? 1 : 0
    case "full":
      return luma >= 0.2 ? 1 : 0
    case "two":
      return luma >= 0.45 ? 1 : 0
  }
}

export const recolour = (luma: number, style: IconStyle): Rgb => {
  const share = lightness(luma, style)
  const mix = (dark: number) => Math.round(dark + (255 - dark) * share)
  return [mix(DARK[0]), mix(DARK[1]), mix(DARK[2])]
}

export const lumaOf = (red: number, green: number, blue: number): number =>
  (red * 0.299 + green * 0.587 + blue * 0.114) / 255

export interface ParsedColour {
  readonly luma: number
  readonly alpha: number
}
/** Gives undefined for a value that is not a plain colour, such as none, url() or var(). */
export type ParseColour = (value: string) => ParsedColour | undefined

const PAINT_ATTRIBUTES = ["fill", "stroke", "stop-color", "color"]
const PAINT_DECLARATION = /(^|[;{\s])(fill|stroke|stop-color|color)(\s*:\s*)([^;}!]+)/gi

const replaceColours = (root: Element, replace: (value: string) => string | undefined): void => {
  const replaceDeclarations = (css: string) =>
    css.replaceAll(
      PAINT_DECLARATION,
      (all: string, start: string, name: string, colon: string, value: string) => {
        const colour = replace(value)
        return colour === undefined ? all : `${start}${name}${colon}${colour}`
      },
    )
  for (const element of [root, ...root.querySelectorAll("*")]) {
    if (element.closest("mask")) continue // a mask uses brightness as data
    if (element.localName === "style") {
      element.textContent = replaceDeclarations(element.textContent)
      continue
    }
    for (const name of PAINT_ATTRIBUTES) {
      const value = element.getAttribute(name)
      const colour = value === null ? undefined : replace(value)
      if (colour !== undefined) element.setAttribute(name, colour)
    }
    const css = element.getAttribute("style")
    if (css !== null) element.setAttribute("style", replaceDeclarations(css))
  }
}

const hexByte = (value: number): string => value.toString(16).padStart(2, "0")

/** Changes all colours of a clean SVG for the dark disc. */
export const recolourSvg = (markup: string, style: IconStyle, parseColour: ParseColour): string => {
  const root = parseSvg(markup)
  const hex = (luma: number) => `#${recolour(luma, style).map(hexByte).join("")}`
  replaceColours(root, (value) => {
    const colour = parseColour(value)
    if (!colour) return undefined
    return `${hex(colour.luma)}${colour.alpha < 0.995 ? hexByte(Math.round(colour.alpha * 255)) : ""}`
  })
  // A shape without a colour is black.
  for (const name of ["fill", "color"]) if (!root.getAttribute(name)) root.setAttribute(name, hex(0))
  return new XMLSerializer().serializeToString(root)
}
