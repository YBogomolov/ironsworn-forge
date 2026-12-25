import { Context, Duration, Effect, Layer, Option, Ref, Schema } from "effect"
import { BrowserStorage } from "./BrowserStorage.ts"

export const FontName = Schema.Literals([
  "Minion Pro",
  "Minion Pro Italic",
  "Minion Pro Bold",
  "Modesto Poster",
  "Modesto Expanded",
  "Proxima Nova Condensed",
  "Proxima Nova Condensed Italic",
  "Proxima Nova Condensed Bold",
  "Poster Gothic Round Heavy",
  "Poster Gothic Round Bold",
])
export type FontName = typeof FontName.Type

interface FontSpec {
  readonly name: FontName
  /** The family name in the styles of the cards */
  readonly family: string
  readonly descriptors?: FontFaceDescriptors
  /** The names of the font on the computer of the user */
  readonly localNames: ReadonlyArray<string>
  /** Recognises a font file of the user */
  readonly file: RegExp
  /** A free font that the page loads instead */
  readonly substitute?: string
}

const FONTS: ReadonlyArray<FontSpec> = [
  {
    name: "Minion Pro",
    family: "Asset Text",
    localNames: ["MinionPro-Regular", "Minion Pro", "Minion Pro Regular"],
    file: /minion.*pro(?!.*(bold|it|semi|med|cond|disp|capt|subh))/i,
  },
  {
    name: "Minion Pro Italic",
    family: "Asset Text",
    descriptors: { style: "italic" },
    localNames: ["MinionPro-It", "Minion Pro Italic"],
    file: /minion.*pro.*it(?!.*bold)/i,
  },
  {
    name: "Minion Pro Bold",
    family: "Asset Text",
    descriptors: { weight: "700" },
    localNames: ["MinionPro-Bold", "Minion Pro Bold"],
    file: /minion.*pro.*bold(?!.*(it|cond|disp|capt|subh))/i,
  },
  {
    name: "Modesto Poster",
    family: "Asset Title",
    localNames: ["ModestoPoster-Regular", "Modesto Poster", "Modesto Poster Regular"],
    file: /modesto.*poster/i,
  },
  {
    name: "Modesto Expanded",
    family: "Asset Track",
    localNames: ["ModestoExpanded-Regular", "Modesto Expanded Regular", "Modesto Expanded"],
    file: /modesto.*expanded/i,
  },
  {
    name: "Proxima Nova Condensed",
    family: "Star Text",
    localNames: [
      "ProximaNovaCond-Regular",
      "ProximaNovaCondensed-Regular",
      "Proxima Nova Cond Regular",
      "Proxima Nova Condensed Regular",
      "Proxima Nova Condensed",
      "Proxima Nova Cond",
    ],
    file: /proxima.*cond(?!.*(bold|bld|it|semi|light|thin|med|black))/i,
    substitute: '9pt "Star Text Sub"',
  },
  {
    name: "Proxima Nova Condensed Italic",
    family: "Star Text",
    descriptors: { style: "italic" },
    localNames: [
      "ProximaNovaCond-RegularIt",
      "ProximaNovaCondensed-RegularItalic",
      "Proxima Nova Cond Regular It",
      "Proxima Nova Cond It",
      "Proxima Nova Condensed Italic",
    ],
    file: /proxima.*cond(?!.*(bold|bld|semi|light|thin|med|black)).*it/i,
    substitute: 'italic 9pt "Star Text Sub"',
  },
  {
    name: "Proxima Nova Condensed Bold",
    family: "Star Text",
    descriptors: { weight: "700" },
    localNames: [
      "ProximaNovaCond-Bold",
      "ProximaNovaCondensed-Bold",
      "Proxima Nova Cond Bold",
      "Proxima Nova Condensed Bold",
    ],
    file: /proxima.*cond.*bold(?!.*it)(?<!semi.?bold)/i,
    substitute: 'bold 9pt "Star Text Sub"',
  },
  {
    name: "Poster Gothic Round Heavy",
    family: "Star Title",
    localNames: ["PosterGothicRoundATF-Heavy", "Poster Gothic Round ATF Heavy"],
    file: /poster.*gothic.*round(?!.*cond).*heavy/i,
    substitute: '9pt "Star Title Sub"',
  },
  {
    name: "Poster Gothic Round Bold",
    family: "Star Label",
    localNames: ["PosterGothicRoundATF-Bold", "Poster Gothic Round ATF Bold"],
    file: /poster.*gothic.*round(?!.*cond).*bold/i,
    substitute: '9pt "Star Label Sub"',
  },
]

const storageKey = (name: FontName): string => `asset-forge-v1-font-${name}`
const SUBSTITUTE_TIMEOUT = Duration.seconds(8)

class FontLoadError extends Schema.TaggedError<FontLoadError, { readonly brand: unique symbol }>()(
  "FontLoadError",
  { cause: Schema.Defect() },
) {}

const fontError = (cause: unknown) => new FontLoadError({ cause })

export const fontOfFile = (fileName: string): FontName | undefined => {
  const name = fileName.replace(/\.\w+$/, "")
  return FONTS.find((font) => font.file.test(name))?.name
}

export const hasSubstitute = (name: FontName): boolean =>
  FONTS.some((font) => font.name === name && font.substitute !== undefined)

export interface FontsShape {
  /** Loads the fonts from this browser or this computer. Gives the names of the fonts that are missing. */
  readonly load: Effect.Effect<ReadonlyArray<FontName>>
  /** Loads the free substitutes of missing fonts. Gives true if a new font arrived. */
  readonly loadSubstitutes: (missing: ReadonlyArray<FontName>) => Effect.Effect<boolean>
  /** Keeps font files in this browser. Gives a text for each file that is not used. */
  readonly keepFiles: (files: ReadonlyArray<File>) => Effect.Effect<ReadonlyArray<string>>
}

const loadFace = Effect.fnUntraced(function* (font: FontSpec, source: string) {
  const face = yield* Effect.try({
    try: () => new FontFace(font.family, source, font.descriptors),
    catch: fontError,
  })
  yield* Effect.tryPromise({ try: () => face.load(), catch: fontError })
  document.fonts.add(face)
})

const readDataUrl = (file: File) =>
  Effect.callback<string, FontLoadError>((resume) => {
    const reader = new FileReader()
    reader.addEventListener("load", () => {
      resume(
        typeof reader.result === "string" ? Effect.succeed(reader.result) : Effect.fail(fontError("no text")),
      )
    })
    reader.addEventListener("error", () => resume(Effect.fail(fontError(reader.error))))
    reader.readAsDataURL(file)
    return Effect.sync(() => reader.abort())
  })

const make = Effect.gen(function* () {
  const storage = yield* BrowserStorage
  const loaded = yield* Ref.make<ReadonlySet<FontName>>(new Set())

  /** Tries the file of the user first, and then the fonts of the computer. */
  const loadFont = Effect.fnUntraced(function* (font: FontSpec) {
    const kept = yield* storage.readText(storageKey(font.name))
    const sources = [
      ...Option.toArray(Option.map(kept, (url) => `url(${url})`)),
      ...font.localNames.map((name) => `local("${name}")`),
    ]
    const found = yield* Effect.firstSuccessOf(sources.map((source) => loadFace(font, source))).pipe(
      Effect.as(true),
      Effect.orElseSucceed(() => false),
    )
    if (found) yield* Ref.update(loaded, (names) => new Set(names).add(font.name))
    return found
  })

  return Fonts.of({
    load: Effect.gen(function* () {
      const found = yield* Effect.forEach(FONTS, loadFont, { concurrency: "unbounded" })
      return FONTS.filter((_, i) => found[i] !== true).map((font) => font.name)
    }).pipe(Effect.withSpan("Fonts.load")),

    loadSubstitutes: Effect.fn("Fonts.loadSubstitutes")(function* (missing: ReadonlyArray<FontName>) {
      const needed = FONTS.flatMap((font) =>
        missing.includes(font.name) && font.substitute !== undefined && !document.fonts.check(font.substitute)
          ? [font.substitute]
          : [],
      )
      const arrived = yield* Effect.forEach(
        needed,
        (font) =>
          Effect.tryPromise({ try: () => document.fonts.load(font), catch: fontError }).pipe(
            Effect.timeout(SUBSTITUTE_TIMEOUT),
            Effect.as(true),
            Effect.tapError((error) => Effect.logWarning("A substitute font did not load", error)),
            Effect.orElseSucceed(() => false),
          ),
        { concurrency: "unbounded" },
      )
      return arrived.includes(true)
    }),

    keepFiles: Effect.fn("Fonts.keepFiles")(function* (files: ReadonlyArray<File>) {
      const [, problems] = yield* Effect.partition(files, (file) => {
        const name = fontOfFile(file.name)
        if (name === undefined) return Effect.fail(file.name)
        return readDataUrl(file).pipe(
          Effect.flatMap((url) => storage.writeText(storageKey(name), url)),
          Effect.catchTags({
            StorageError: () => Effect.fail(`${file.name} (too large to keep)`),
            FontLoadError: () => Effect.fail(file.name),
          }),
        )
      })
      return problems
    }),
  })
})

export class Fonts extends Context.Service<Fonts, FontsShape>()("forge/services/Fonts") {
  static readonly layer = Layer.effect(Fonts, make)
}
