import { Context, Effect, Layer, Option, Schema } from "effect"

/** The browser blocks its storage, or the storage is full. */
export class StorageError extends Schema.TaggedError<StorageError, { readonly brand: unique symbol }>()(
  "StorageError",
  { key: Schema.String, cause: Schema.Defect() },
) {}

export interface BrowserStorageShape {
  /** Gives none if there is no value, or if the browser blocks its storage. */
  readonly readText: (key: string) => Effect.Effect<Option.Option<string>>
  readonly writeText: (key: string, value: string) => Effect.Effect<void, StorageError>
  /** Gives none also for a value that is not JSON. */
  readonly readJson: (key: string) => Effect.Effect<Option.Option<unknown>>
  readonly writeJson: (key: string, value: unknown) => Effect.Effect<void, StorageError>
}

const parseJson = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Unknown))

/** `open` can throw: a browser that blocks its storage does so on each access. */
const make = (open: () => Storage): BrowserStorageShape => {
  const readText: BrowserStorageShape["readText"] = (key) =>
    Effect.try({
      try: () => Option.fromNullOr(open().getItem(key)),
      catch: (cause) => new StorageError({ key, cause }),
    }).pipe(
      Effect.tapError((error) => Effect.logWarning("The browser storage cannot be read", error)),
      Effect.orElseSucceed(() => Option.none()),
    )
  const writeText: BrowserStorageShape["writeText"] = (key, value) =>
    Effect.try({
      try: () => open().setItem(key, value),
      catch: (cause) => new StorageError({ key, cause }),
    })
  return {
    readText,
    writeText,
    readJson: (key) => readText(key).pipe(Effect.map(Option.flatMap(parseJson))),
    writeJson: (key, value) => writeText(key, JSON.stringify(value)),
  }
}

export class BrowserStorage extends Context.Service<BrowserStorage, BrowserStorageShape>()(
  "forge/services/BrowserStorage",
) {
  static readonly layerOf = (open: () => Storage) => Layer.succeed(BrowserStorage, make(open))
  static readonly layer = BrowserStorage.layerOf(() => localStorage)
}
