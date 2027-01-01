import { type Page, type Route, test as base, expect } from "@playwright/test"

const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h512v512H0z"/><path fill="#fff" d="M100 100h300v300z"/></svg>'
const INDEX = {
  files: [
    "/lorc/cat.svg",
    "/lorc/broadsword.svg",
    "/delapouite/katana.svg",
    "/delapouite/spaceship.svg",
    "/delapouite/starfighter.svg",
    "/delapouite/city-car.svg",
  ].map((name) => ({ name })),
}

const headers = { "access-control-allow-origin": "*" }

/** The tests do not use the internet: the icons are fakes, and other requests fail. */
export const answer = (route: Route): Promise<void> => {
  const { hostname } = new URL(route.request().url())
  if (hostname === "127.0.0.1") return route.continue()
  if (hostname === "data.jsdelivr.com") return route.fulfill({ json: INDEX, headers })
  if (hostname === "cdn.jsdelivr.net")
    return route.fulfill({ body: ICON, contentType: "image/svg+xml", headers })
  return route.abort()
}

export const test = base.extend<{ page: Page }>({
  page: async ({ page }, use) => {
    const errors: Array<string> = []
    page.on("pageerror", (error) => errors.push(error.message))
    await page.route("**/*", answer)
    // The print dialog stops the page.
    await page.addInitScript(() => {
      window.print = () => {
        document.documentElement.dataset["printed"] = document.title
      }
    })
    await use(page)
    expect(errors).toEqual([])
  },
})
export { expect }

export const cardButtons = (page: Page) => page.locator("#deck .row button")
export const stage = (page: Page) => page.locator("#stage")
export const status = (page: Page) => page.locator("#fit")

export const chooseDeck = (page: Page, content: string, use: "open" | "append" = "open") =>
  page
    .locator(`#${use}-file`)
    .setInputFiles({ name: "deck.json", mimeType: "application/json", buffer: Buffer.from(content) })

export const storedDeck = (page: Page, key: string) =>
  page.evaluate((name) => localStorage.getItem(name) ?? "", key)
