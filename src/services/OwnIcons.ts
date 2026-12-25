/**
 * The icons that the user adds. An icon keeps its cleaned source, so that the user can select another style later.
 * An SVG stays a vector picture.
 */
import { Context, Effect, Layer, Option, Ref, Schema } from "effect"
import {
  type IconArt,
  type IconFit,
  type IconStyle,
  type OwnIcon,
  OwnIconsFromStorage,
  isSvgSource,
} from "../domain/Icon.ts"
import { BrowserStorage } from "./BrowserStorage.ts"
import { type ParseColour, cleanSvg, lumaOf, recolour, recolourSvg, svgDataUrl } from "./svg.ts"

const STORAGE_KEY = "asset-forge-v1-mine"
const SIZE = 512

export class IconImportError extends Schema.TaggedError<IconImportError, { readonly brand: unique symbol }>()(
  "IconImportError",
  {
    message: Schema.String,
    cause: Schema.optionalKey(Schema.Defect()),
  },
) {}

export interface ImportReport {
  readonly added: number
  /** One text for each file that is not added */
  readonly problems: ReadonlyArray<string>
  /** False if the storage is full. The icons then last until the page closes. */
  readonly kept: boolean
}

export interface OwnIconsShape {
  readonly all: Effect.Effect<ReadonlyArray<OwnIcon>>
  readonly add: (files: ReadonlyArray<File>) => Effect.Effect<ImportReport>
  readonly removeAll: Effect.Effect<void>
  /** Recolours an icon from its source. */
  readonly restyle: (source: string, style: IconStyle) => Effect.Effect<IconArt, IconImportError>
}

const importError = (cause: unknown) =>
  new IconImportError({
    message: cause instanceof Error && cause.message ? cause.message : "the browser cannot read it",
    cause,
  })

interface Picture {
  readonly canvas: HTMLCanvasElement
  readonly graphics: CanvasRenderingContext2D
  readonly pixels: ImageData
}

const createCanvas = (size: number) =>
  Effect.suspend(() => {
    const canvas = document.createElement("canvas")
    canvas.width = size
    canvas.height = size
    const graphics = canvas.getContext("2d", { willReadFrequently: true })
    return graphics
      ? Effect.succeed({ canvas, graphics })
      : Effect.fail(new IconImportError({ message: "the browser has no canvas" }))
  })

/** Draws a picture in the middle of a 512 box. */
const readPicture = Effect.fn("OwnIcons.readPicture")(function* (url: string) {
  const image = new Image()
  image.src = url
  yield* Effect.tryPromise({ try: () => image.decode(), catch: importError })
  const { canvas, graphics } = yield* createCanvas(SIZE)
  const width = image.naturalWidth || SIZE
  const height = image.naturalHeight || SIZE
  const scale = SIZE / Math.max(width, height)
  return yield* Effect.try({
    try: (): Picture => {
      graphics.drawImage(
        image,
        (SIZE - width * scale) / 2,
        (SIZE - height * scale) / 2,
        width * scale,
        height * scale,
      )
      return { canvas, graphics, pixels: graphics.getImageData(0, 0, SIZE, SIZE) }
    },
    catch: importError,
  })
})

interface Pixel {
  readonly x: number
  readonly y: number
  readonly offset: number
  readonly luma: number
  readonly alpha: number
  readonly red: number
}

const forEachPixel = ({ data }: ImageData, visit: (pixel: Pixel) => void): void => {
  for (let offset = 0, i = 0; offset < data.length; offset += 4, i += 1) {
    const [red = 0, green = 0, blue = 0, alpha = 0] = data.subarray(offset, offset + 4)
    if (alpha > 0) {
      visit({ x: i % SIZE, y: Math.floor(i / SIZE), offset, red, alpha, luma: lumaOf(red, green, blue) })
    }
  }
}

/** The centre and the scale that put the light pixels in the disc */
const fitToDisc = (pixels: ImageData): IconFit => {
  let [left, right, top, bottom] = [SIZE, 0, SIZE, 0]
  const light: Array<readonly [number, number]> = []
  forEachPixel(pixels, ({ x, y, red, alpha }) => {
    if (alpha <= 40 || red <= 150) return
    light.push([x, y])
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y)
  })
  if (light.length === 0) return null
  const centreX = (left + right + 1) / 2
  const centreY = (top + bottom + 1) / 2
  const radius = light.reduce((max, [x, y]) => Math.max(max, Math.hypot(x - centreX, y - centreY)), 8)
  return [centreX, centreY, Number((288 / radius).toFixed(4))]
}

/** Art that is all dark, or all light, has no inner contrast. Only its shape is useful. */
const chooseStyle = (pixels: ImageData): Effect.Effect<IconStyle, IconImportError> => {
  let [light, dark, lightAtEdge] = [0, 0, 0]
  forEachPixel(pixels, ({ x, y, luma, alpha }) => {
    if (alpha <= 128) return
    if (luma < 0.45) {
      dark += 1
      return
    }
    light += 1
    if (Math.min(x, y) < 3 || Math.max(x, y) > SIZE - 4) lightAtEdge += 1
  })
  const total = light + dark
  if (total === 0) return Effect.fail(new IconImportError({ message: "the image is empty" }))
  if (lightAtEdge > 1200 && dark > 0) return Effect.succeed("invert") // dark art on a light background
  return Effect.succeed(light / total < 0.04 || dark / total < 0.005 ? "solid" : "two")
}

const recolourPicture = ({ canvas, graphics, pixels }: Picture, style: IconStyle): string => {
  forEachPixel(pixels, ({ offset, luma }) => pixels.data.set(recolour(luma, style), offset))
  graphics.putImageData(pixels, 0, 0)
  return canvas.toDataURL("image/png")
}

const NOT_A_COLOUR = /^(none|transparent|inherit|initial|unset|currentcolor|context-|url|var)/i

const colourParser = createCanvas(1).pipe(
  Effect.map(({ graphics }): ParseColour => {
    return (input) => {
      const value = input.trim()
      if (!value || NOT_A_COLOUR.test(value) || !CSS.supports("color", value)) return undefined
      graphics.clearRect(0, 0, 1, 1)
      graphics.fillStyle = value
      graphics.fillRect(0, 0, 1, 1)
      const [red = 0, green = 0, blue = 0, alpha = 0] = graphics.getImageData(0, 0, 1, 1).data
      return alpha > 0 ? { luma: lumaOf(red, green, blue), alpha: alpha / 255 } : undefined
    }
  }),
)

const restyle = Effect.fn("OwnIcons.restyle")(function* (source: string, style: IconStyle) {
  let data: string
  if (isSvgSource(source)) {
    const parseColour = yield* colourParser
    data = yield* Effect.try({
      try: () => svgDataUrl(recolourSvg(source, style, parseColour)),
      catch: importError,
    })
  } else {
    data = recolourPicture(yield* readPicture(source), style)
  }
  const { pixels } = yield* readPicture(data)
  return { data, fit: fitToDisc(pixels), source: { src: source, style } } satisfies IconArt
})

const isSvgFile = (file: File): boolean => /\.svg$/i.test(file.name) || file.type === "image/svg+xml"

const readSource = (file: File) =>
  isSvgFile(file)
    ? Effect.tryPromise({ try: () => file.text(), catch: importError }).pipe(
        Effect.flatMap((markup) => Effect.try({ try: () => cleanSvg(markup), catch: importError })),
      )
    : Effect.acquireUseRelease(
        Effect.sync(() => URL.createObjectURL(file)),
        (url) => readPicture(url).pipe(Effect.map(({ canvas }) => canvas.toDataURL("image/png"))),
        (url) => Effect.sync(() => URL.revokeObjectURL(url)),
      )

const importFile = Effect.fn("OwnIcons.importFile")(function* (file: File) {
  const source = yield* readSource(file)
  const { pixels } = yield* readPicture(isSvgSource(source) ? svgDataUrl(source) : source)
  return yield* restyle(source, yield* chooseStyle(pixels))
})

/** Makes icon names from file names, without the words that all files share at the start and at the end. */
export const shortNames = (fileNames: ReadonlyArray<string>): ReadonlyArray<string> => {
  const names = fileNames.map((name) =>
    name
      .replace(/\.\w+$/, "")
      .split(/[\s_-]+/)
      .filter(Boolean),
  )
  const allShare = (position: number) => {
    const word = names[0]?.at(position)
    return names.length > 1 && names.every((words) => words.length > 1 && words.at(position) === word)
  }
  while (allShare(0)) for (const words of names) words.shift()
  while (allShare(-1)) for (const words of names) words.pop()
  return names.map((words) => words.join(" ") || "Icon")
}

const StoredIcons = Schema.Struct({ icons: OwnIconsFromStorage })
const decode = Schema.decodeUnknownSync(StoredIcons)
const encode = Schema.encodeSync(StoredIcons)

const make = Effect.gen(function* () {
  const storage = yield* BrowserStorage
  const read = storage.readJson(STORAGE_KEY).pipe(Effect.map(Option.map((icons) => decode({ icons }).icons)))
  const cached = yield* Ref.make<ReadonlyArray<OwnIcon>>([])

  // Another tab can change the list, so the storage comes first.
  const all = read.pipe(
    Effect.flatMap(
      Option.match({ onNone: () => Ref.get(cached), onSome: (icons) => Ref.setAndGet(cached, icons) }),
    ),
  )
  const save = Effect.fnUntraced(function* (icons: ReadonlyArray<OwnIcon>) {
    yield* Ref.set(cached, icons)
    return yield* storage.writeJson(STORAGE_KEY, encode({ icons }).icons).pipe(
      Effect.as(true),
      Effect.orElseSucceed(() => false),
    )
  })

  return OwnIcons.of({
    all,
    restyle,
    removeAll: Effect.asVoid(save([])),
    add: Effect.fn("OwnIcons.add")(function* (files: ReadonlyArray<File>) {
      const names = shortNames(files.map((file) => file.name))
      const [added, problems] = yield* Effect.partition(files, (file, i) =>
        importFile(file).pipe(
          Effect.map((art): OwnIcon => ({ name: names[i] ?? "Icon", art })),
          Effect.mapError((error) => `${file.name}: ${error.message}`),
        ),
      )
      const icons = new Map((yield* all).map((icon) => [icon.name, icon]))
      for (const icon of added) icons.set(icon.name, icon)
      const kept = yield* save([...icons.values()])
      return { added: added.length, problems, kept }
    }),
  })
})

export class OwnIcons extends Context.Service<OwnIcons, OwnIconsShape>()("forge/services/OwnIcons") {
  static readonly layer = Layer.effect(OwnIcons, make)
}
