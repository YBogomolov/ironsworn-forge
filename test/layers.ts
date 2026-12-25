/** Test versions of the browser and the network. */
import { Effect, Layer } from "effect"
import { Editor } from "../src/app/Editor.ts"
import { Typography } from "../src/render/Typography.ts"
import { BrowserStorage } from "../src/services/BrowserStorage.ts"
import { Fonts } from "../src/services/Fonts.ts"
import { Http, HttpError } from "../src/services/Http.ts"
import { IconLibrary } from "../src/services/IconLibrary.ts"
import { OwnIcons } from "../src/services/OwnIcons.ts"

export interface FakeStorage extends Storage {
  isFull: boolean
}

export const fakeStorage = (content: Readonly<Record<string, string>> = {}): FakeStorage => {
  const values = new Map(Object.entries(content))
  return {
    isFull: false,
    get length() {
      return values.size
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem(key, value) {
      if (this.isFull) throw new DOMException("full", "QuotaExceededError")
      values.set(key, value)
    },
  }
}

export interface FakeHttp {
  readonly layer: Layer.Layer<Http>
  readonly requests: ReadonlyArray<string>
}

/** `answer` gives the text for an address, or undefined for a failure. */
export const fakeHttp = (answer: (url: string) => string | undefined): FakeHttp => {
  const requests: Array<string> = []
  const getText = (url: string) =>
    Effect.suspend(() => {
      requests.push(url)
      const text = answer(url)
      return text === undefined
        ? Effect.fail(new HttpError({ url, message: "No connection" }))
        : Effect.succeed(text)
    })
  return { requests, layer: Layer.succeed(Http, { getText }) }
}

export const ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h512v512H0z"/><path fill="#fff" d="M1 1z"/></svg>'

const PACKAGE_INDEX = JSON.stringify({
  files: [
    { name: "/lorc/sword.svg" },
    { name: "/lorc/cat.svg" },
    { name: "/badges/cat.svg" },
    { name: "/README.md" },
  ],
})
export const answerAll = (url: string): string =>
  url.startsWith("https://data.jsdelivr.com/") ? PACKAGE_INDEX : ICON_SVG

export const testLayer = (storage: Storage, http: FakeHttp) => {
  const base = Layer.mergeAll(
    BrowserStorage.layerOf(() => storage),
    http.layer,
    Typography.layer,
  )
  const services = Layer.mergeAll(IconLibrary.layer, OwnIcons.layer, Fonts.layer).pipe(
    Layer.provideMerge(base),
  )
  return Editor.layer.pipe(Layer.provideMerge(services))
}
