import { Context, Duration, Effect, Layer, Schema } from "effect"

const TIMEOUT = Duration.seconds(20)

export class HttpError extends Schema.TaggedError<HttpError, { readonly brand: unique symbol }>()(
  "HttpError",
  {
    url: Schema.String,
    message: Schema.String,
    cause: Schema.optionalKey(Schema.Defect()),
  },
) {}

export interface HttpShape {
  /** Reads a public text file. A status other than 2xx is a failure. */
  readonly getText: (url: string) => Effect.Effect<string, HttpError>
}

const getText = Effect.fn("Http.getText")(function* (url: string) {
  return yield* Effect.tryPromise({
    try: async (signal) => {
      const response = await fetch(url, { signal })
      return { ok: response.ok, status: response.status, body: await response.text() }
    },
    catch: (cause) => new HttpError({ url, message: "The request failed", cause }),
  }).pipe(
    Effect.filterOrFail(
      (response) => response.ok,
      (response) => new HttpError({ url, message: `The server gave the status ${response.status}` }),
    ),
    Effect.map((response) => response.body),
    Effect.timeoutOrElse({
      duration: TIMEOUT,
      orElse: () => Effect.fail(new HttpError({ url, message: "The server did not answer" })),
    }),
  )
})

export class Http extends Context.Service<Http, HttpShape>()("forge/services/Http") {
  static readonly layer = Layer.succeed(Http, { getText })
}
