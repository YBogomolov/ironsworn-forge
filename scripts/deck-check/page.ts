/** Reads the fit of each card from the page of the app. The page is the only place that measures text. */
import type { Page } from "@playwright/test"
import { Effect } from "effect"
import { BUILT_IN_ICONS } from "../../src/domain/builtInIcons.ts"
import { isIconReference } from "../../src/domain/Icon.ts"
import { iconUrl } from "../../src/services/IconLibrary.ts"
import { type CardResult, type FontKind, readFit } from "./report.ts"
import { CheckError, attempt } from "./site.ts"

declare global {
  interface Window {
    /** The font requests that have no result yet, and the time of the last change */
    fontRequests?: { open: number; changed: number }
  }
}

const STEP_TIMEOUT = 15_000
/** The page starts the next font request immediately after a failure, so a longer pause is the end. */
const FONT_PAUSE = 200
/** The page draws the icons a short time after they arrive. */
const ICON_DRAW_TIME = "300 millis"
const SHEET = "deck-check-sheet"

/** Counts the font requests, because the page has no sign for "all fonts are ready". */
const watchFonts = (): void => {
  const requests = { open: 0, changed: performance.now() }
  window.fontRequests = requests
  const count = (change: number): void => {
    requests.open += change
    requests.changed = performance.now()
  }
  const watch = <Target extends object>(target: Target, method: keyof Target & string): void => {
    const original: unknown = Reflect.get(target, method)
    if (typeof original !== "function") throw new TypeError(`The browser has no ${method}`)
    Reflect.set(target, method, function load(this: unknown, ...args: ReadonlyArray<unknown>): unknown {
      const result: unknown = Reflect.apply(original, this, args)
      count(1)
      const end = () => count(-1)
      Promise.resolve(result).then(end, end)
      return result
    })
  }
  watch(FontFace.prototype, "load")
  watch(document.fonts, "load")
}

const waitForFonts = (page: Page) =>
  attempt("The fonts did not load.", () =>
    page.waitForFunction(
      (pause) => {
        const requests = window.fontRequests
        return requests?.open === 0 && performance.now() - requests.changed > pause
      },
      FONT_PAUSE,
      { timeout: STEP_TIMEOUT },
    ),
  )

const readFonts = (page: Page) =>
  attempt("The page does not show the state of the fonts.", async () => {
    const isCommercial = await page.locator("#fontbar").isHidden()
    const kind: FontKind = isCommercial ? "commercial" : "substitute"
    const hasFailed = await page.evaluate(() => [...document.fonts].some(({ status }) => status === "error"))
    return { kind, hasFailed: !isCommercial && hasFailed }
  })

export type IconState = "known" | "unknown" | "unavailable"

/** Listens to the icon requests of the page. Call it before the page opens. */
const watchIcons = (page: Page): ((refs: ReadonlySet<string>) => Promise<ReadonlyMap<string, IconState>>) => {
  const states = new Map<string, IconState>()
  const refOfUrl = new Map<string, string>()
  const listeners = new Set<() => void>()
  const set = (url: string, state: IconState): void => {
    states.set(url, state)
    for (const listener of listeners) listener()
  }
  page.on("response", (response) => {
    if (response.ok()) set(response.url(), "known")
    else set(response.url(), response.status() === 404 ? "unknown" : "unavailable")
  })
  page.on("requestfailed", (request) => set(request.url(), "unavailable"))

  const isComplete = () => [...refOfUrl.keys()].every((url) => states.has(url))

  return async (refs) => {
    const local = new Map<string, IconState>()
    for (const ref of refs) {
      if (BUILT_IN_ICONS.has(ref)) local.set(ref, "known")
      else if (isIconReference(ref)) refOfUrl.set(iconUrl(ref), ref)
      else local.set(ref, "unknown")
    }
    const { promise, resolve } = Promise.withResolvers<void>()
    const check = () => {
      if (isComplete()) resolve()
    }
    listeners.add(check)
    const timer = setTimeout(resolve, STEP_TIMEOUT)
    check()
    await promise
    clearTimeout(timer)
    listeners.delete(check)
    for (const [url, ref] of refOfUrl) local.set(ref, states.get(url) ?? "unavailable")
    return local
  }
}

/** The name shows when the page has the new deck. It has no effect on the cards. */
const DECK_NAME = "Deck check"

const openDeck = (page: Page, content: object) =>
  attempt("The page did not open the deck.", async () => {
    const buffer = Buffer.from(JSON.stringify({ ...content, name: DECK_NAME }))
    await page
      .locator("#open-file")
      .setInputFiles({ name: "deck.json", mimeType: "application/json", buffer })
    await page.waitForFunction(
      (name) => document.querySelector<HTMLInputElement>('input[aria-label="Deck name"]')?.value === name,
      DECK_NAME,
      { timeout: STEP_TIMEOUT },
    )
  })

const selectCard = (page: Page, index: number) =>
  attempt(`The page did not show card ${index + 1}.`, async () => {
    const button = page.locator("#deck .row button").nth(index)
    await button.evaluate((element: HTMLElement) => element.click())
    await page.waitForFunction(
      (i) => document.querySelectorAll("#deck .row button")[i]?.getAttribute("aria-current") === "true",
      index,
      { timeout: STEP_TIMEOUT },
    )
    return page
      .locator("#fit")
      .evaluate((element) => ({ text: element.textContent.trim(), isBad: element.classList.contains("bad") }))
  })

const addToSheet = (page: Page, columns: number, label: string) =>
  attempt("The page did not copy the card.", () =>
    page.evaluate(
      ({ id, count, text }) => {
        const sheet = document.querySelector(`#${id}`) ?? document.createElement("div")
        sheet.id = id
        sheet.setAttribute(
          "style",
          `display:grid;grid-template-columns:repeat(${count},max-content);gap:12px;padding:12px;width:max-content;background:#fff;color:#000;font:14px sans-serif`,
        )
        const figure = document.createElement("div")
        figure.textContent = text
        const card = document.querySelector("#stage .card")
        if (!card) throw new Error("The stage is empty.")
        figure.append(card.cloneNode(true))
        sheet.append(figure)
        document.body.append(sheet)
      },
      { id: SHEET, count: columns, text: label },
    ),
  )

const saveSheet = (page: Page, file: string) =>
  attempt("The command did not write the PNG file.", async () => {
    await page.evaluate(() => document.querySelector("#app")?.setAttribute("hidden", ""))
    await page.locator(`#${SHEET}`).screenshot({ path: file })
  })

export interface PageCard {
  readonly number: number
  readonly title: string
}

export interface PageRequest {
  /** The address of the mode, with "#" */
  readonly hash: string
  /** A deck file that has only the cards of `cards`, in the same order */
  readonly content: object
  readonly cards: ReadonlyArray<PageCard>
  readonly iconRefs: ReadonlySet<string>
  readonly png?: string | undefined
}

export const readPage = Effect.fn("readPage")(function* (page: Page, url: string, request: PageRequest) {
  const { hash, content, cards, iconRefs, png } = request
  const readIcons = watchIcons(page)
  yield* attempt("The page did not open.", async () => {
    await page.addInitScript(watchFonts)
    await page.goto(`${url}${hash}`, { waitUntil: "domcontentloaded" })
  })
  yield* waitForFonts(page)
  const fonts = yield* readFonts(page)
  yield* openDeck(page, content)
  const icons = yield* attempt("The icons did not load.", () => readIcons(iconRefs))
  if (png !== undefined) yield* Effect.sleep(ICON_DRAW_TIME)

  const columns = Math.ceil(Math.sqrt(cards.length * 1.6))
  const results = yield* Effect.forEach(
    cards,
    Effect.fnUntraced(function* ({ number, title }, index) {
      const { text, isBad } = yield* selectCard(page, index)
      const fit = readFit(text, isBad)
      if (!fit) return yield* new CheckError({ message: `The page gave an unknown fit result: "${text}"` })
      if (png !== undefined) yield* addToSheet(page, columns, `${number} ${title}`)
      return { number, title, ...fit } satisfies CardResult
    }),
  )
  if (png !== undefined) yield* saveSheet(page, png)
  return { results, fonts, icons }
})
