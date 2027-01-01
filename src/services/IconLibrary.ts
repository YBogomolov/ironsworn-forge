/**
 * The icons of game-icons.net, from its official repository github.com/game-icons/icons, through the public jsDelivr
 * API. (The site itself does not let other sites read its files.) A card stores only "author/name". The browser keeps
 * the shapes that the decks use, so a deck also works offline later.
 */
import { Cache, Context, Duration, Effect, Exit, Layer, Option, Predicate, Ref, Schema } from "effect"
import { BUILT_IN_ICONS } from "../domain/builtInIcons.ts"
import { isIconReference } from "../domain/Icon.ts"
import { type IndexedIcon, refOf } from "../domain/iconSearch.ts"
import { BrowserStorage } from "./BrowserStorage.ts"
import { Http } from "./Http.ts"
import { readLibraryShape } from "./svg.ts"

const INDEX_URL = "https://data.jsdelivr.com/v1/packages/gh/game-icons/icons@master?structure=flat"
const STORAGE_KEY = "ironsworn-forge-icons"

export const iconUrl = (ref: string): string =>
  `https://cdn.jsdelivr.net/gh/game-icons/icons@master/${ref}.svg`

export class IconLibraryError extends Schema.TaggedError<
  IconLibraryError,
  { readonly brand: unique symbol }
>()("IconLibraryError", {
  message: Schema.String,
  cause: Schema.optionalKey(Schema.Defect()),
}) {}

const PackageIndex = Schema.fromJsonString(
  Schema.Struct({ files: Schema.Array(Schema.Struct({ name: Schema.String })) }),
)
const ICON_FILE = /^\/([a-z0-9-]+)\/([a-z0-9-]+)\.svg$/

export type Shapes = ReadonlyMap<string, string>

export interface IconLibraryShape {
  /** The path data of the icons that are loaded, and of the icons of the app */
  readonly shapes: Effect.Effect<Shapes>
  /** Loads the icons that are not loaded yet. Gives the references that did not load. */
  readonly load: (refs: ReadonlyArray<string>) => Effect.Effect<ReadonlyArray<string>>
  /** The names and tags of all icons. A failure is not kept, so that the next call tries again. */
  readonly index: Effect.Effect<ReadonlyArray<IndexedIcon>, IconLibraryError>
}

const fail = (message: string) => (cause: unknown) => new IconLibraryError({ message, cause })
const keepSuccess = (exit: Exit.Exit<unknown, unknown>) =>
  Exit.isSuccess(exit) ? Duration.infinity : Duration.zero

const make = Effect.gen(function* () {
  const storage = yield* BrowserStorage
  const http = yield* Http

  const stored = yield* storage.readJson(STORAGE_KEY)
  const shapes = yield* Ref.make<Shapes>(
    new Map([
      ...Option.match(stored, {
        onNone: () => [],
        onSome: (value) =>
          Predicate.isObject(value)
            ? Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string")
            : [],
      }),
      ...BUILT_IN_ICONS,
    ]),
  )

  const fetchShape = Effect.fn("IconLibrary.fetchShape")(
    function* (ref: string) {
      const markup = yield* http.getText(iconUrl(ref))
      const shape = yield* Effect.try({
        try: () => readLibraryShape(markup),
        catch: fail("The icon is not valid"),
      })
      if (!shape) return yield* new IconLibraryError({ message: "The icon has no shape" })
      const next = yield* Ref.updateAndGet(shapes, (known) => new Map(known).set(ref, shape))
      // Without space in the storage, the icon loads again on the next visit.
      const downloaded = [...next].filter(([name]) => !BUILT_IN_ICONS.has(name))
      yield* Effect.ignore(storage.writeJson(STORAGE_KEY, Object.fromEntries(downloaded)))
    },
    Effect.mapError(fail("The icon did not load")),
    Effect.tapError((error) => Effect.logWarning(error)),
  )
  // The cache joins requests for the same icon.
  const requests = yield* Cache.makeWith(fetchShape, { capacity: 500, timeToLive: keepSuccess })

  const loadOne = Effect.fnUntraced(function* (ref: string) {
    const known = yield* Ref.get(shapes)
    if (known.has(ref)) return true
    if (!isIconReference(ref)) return false
    return yield* Cache.get(requests, ref).pipe(
      Effect.as(true),
      Effect.orElseSucceed(() => false),
    )
  })

  const fetchIndex = http.getText(INDEX_URL).pipe(
    Effect.flatMap(Schema.decodeEffect(PackageIndex)),
    Effect.mapError(fail("The icon index did not load")),
    Effect.map(({ files }) =>
      files.flatMap(({ name }): ReadonlyArray<Pick<IndexedIcon, "author" | "name">> => {
        const [, author, icon] = ICON_FILE.exec(name) ?? []
        // "badges" has no named author, and the licence needs one.
        return author === undefined || icon === undefined || author === "badges"
          ? []
          : [{ author, name: icon }]
      }),
    ),
    Effect.withSpan("IconLibrary.fetchIndex"),
  )
  // The tags are in their own file, because only the icon dialog needs them.
  const readTags = Effect.tryPromise({
    try: () => import("../data/icon-tags.json"),
    catch: fail("The icon tags did not load"),
  }).pipe(
    Effect.map(({ default: tags }) => {
      const byIcon = new Map<string, ReadonlyArray<string>>()
      for (const [tag, refs] of Object.entries(tags)) {
        for (const ref of refs) byIcon.set(ref, [...(byIcon.get(ref) ?? []), tag])
      }
      return byIcon
    }),
  )
  const taggedIndex = Effect.all([fetchIndex, readTags], { concurrency: "unbounded" }).pipe(
    Effect.map(([icons, tags]) => icons.map((icon) => ({ ...icon, tags: tags.get(refOf(icon)) ?? [] }))),
  )
  const index = yield* Cache.makeWith(() => taggedIndex, { capacity: 1, timeToLive: keepSuccess })

  return IconLibrary.of({
    shapes: Ref.get(shapes),
    load: Effect.fn("IconLibrary.load")(function* (refs: ReadonlyArray<string>) {
      const unique = [...new Set(refs)].filter(Boolean)
      const loaded = yield* Effect.forEach(unique, loadOne, { concurrency: 8 })
      return unique.filter((_, i) => loaded[i] !== true)
    }),
    index: Cache.get(index, "index"),
  })
})

export class IconLibrary extends Context.Service<IconLibrary, IconLibraryShape>()(
  "forge/services/IconLibrary",
) {
  static readonly layer = Layer.effect(IconLibrary, make)
}
