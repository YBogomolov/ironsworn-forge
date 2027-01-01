import { Schema } from "effect"
import { lenient, toNumber, toRecord, toText } from "./lenient.ts"

/** How an own icon is recoloured for the dark disc of a card. */
export const IconStyle = Schema.Literals(["two", "full", "tones", "solid", "invert"])
export type IconStyle = typeof IconStyle.Type
export const isIconStyle = Schema.is(IconStyle)

export const ICON_STYLE_LABELS: Readonly<Record<IconStyle, string>> = {
  two: "Two tones, more detail",
  full: "Two tones, fuller shapes",
  tones: "Shades of grey",
  solid: "Solid white shape",
  invert: "Two tones, inverted",
}

/** Centre x, centre y and scale of the light pixels in a 512 box. */
const IconFit = Schema.NullOr(Schema.Tuple([Schema.Finite, Schema.Finite, Schema.Finite]))
export type IconFit = typeof IconFit.Type
const isIconFit = Schema.is(IconFit)

/** The recoloured picture of an own icon, and the cleaned source that it was made from. */
export const IconArt = Schema.Struct({
  data: Schema.String,
  fit: IconFit,
  source: Schema.NullOr(Schema.Struct({ src: Schema.String, style: IconStyle })),
})
export type IconArt = typeof IconArt.Type

/** The icon of a card. An own picture replaces the library reference. */
export const CardIconFields = Schema.Struct({
  /** "author/name" in the library of game-icons.net, or an empty string */
  ref: Schema.String,
  /** Size in percent of the disc */
  scale: Schema.Finite,
  /** Position in percent of the disc diameter */
  x: Schema.Finite,
  y: Schema.Finite,
  /** Rotation in degrees */
  rot: Schema.Finite,
  flip: Schema.Boolean,
  art: Schema.NullOr(IconArt),
})
export type CardIcon = typeof CardIconFields.Type

export const DEFAULT_PLACEMENT = { scale: 80, x: 0, y: 0, rot: 0, flip: false } as const

/** The optional placement centres an icon by eye. */
export const libraryIcon = (
  ref = "",
  placement: Partial<Pick<CardIcon, "scale" | "x" | "y">> = {},
): CardIcon => ({ ref, ...DEFAULT_PLACEMENT, ...placement, art: null })

export const ICON_SCALE = { fallback: DEFAULT_PLACEMENT.scale, min: 1, max: 1000 }
export const ICON_POSITION = { fallback: 0, min: -500, max: 500 }
export const ICON_ROTATION = { fallback: 0, min: -360, max: 360 }

const isImageData = (value: unknown): value is string =>
  typeof value === "string" && value.startsWith("data:image/")

/** The source of an SVG icon is markup. The source of any other icon is a data URL. */
export const isSvgSource = (source: string): boolean => !source.startsWith("data:")

const toIconArt = (input: unknown): IconArt | null => {
  const { data, fit, src, style } = toRecord(input)
  if (!isImageData(data)) return null
  const hasSource = typeof src === "string" && (isSvgSource(src) || isImageData(src))
  return {
    data,
    fit: isIconFit(fit) ? fit : null,
    source: hasSource ? { src, style: isIconStyle(style) ? style : "two" } : null,
  }
}

const fromIconArt = (art: IconArt | null) => art && { data: art.data, fit: art.fit, ...art.source }

/** Deck files keep the picture next to the position, in "data", "fit", "src" and "style". */
export const IconArtFromFile = lenient(Schema.NullOr(IconArt), toIconArt, fromIconArt)

export const CardIconFromFile = lenient(
  CardIconFields,
  (input) => {
    const icon = toRecord(input)
    return {
      ref: toText(icon["ref"]),
      scale: toNumber(icon["scale"], ICON_SCALE),
      x: toNumber(icon["x"], ICON_POSITION),
      y: toNumber(icon["y"], ICON_POSITION),
      rot: toNumber(icon["rot"], ICON_ROTATION),
      flip: Boolean(icon["flip"]),
      art: toIconArt(icon),
    }
  },
  ({ art, ...icon }) => ({ ...icon, ...fromIconArt(art) }),
)

/** An icon that the user added to the library of this browser. */
export const OwnIcon = Schema.Struct({ name: Schema.String, art: IconArt })
export type OwnIcon = typeof OwnIcon.Type

const isOwnIcon = Schema.is(OwnIcon)

export const OwnIconsFromStorage = lenient(
  Schema.Array(OwnIcon),
  (input) =>
    (Array.isArray(input) ? input : [])
      .map((item: unknown) => ({ name: toText(toRecord(item)["name"], "Icon"), art: toIconArt(item) }))
      .filter(isOwnIcon),
  (icons) => icons.map(({ name, art }) => ({ name, ...fromIconArt(art) })),
)

export const isIconReference = (ref: string): boolean => /^[a-z0-9-]+\/[a-z0-9-]+$/.test(ref)

export const authorOf = (ref: string): string => ref.split("/")[0] ?? ""

export const authorName = (author: string): string =>
  author
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
