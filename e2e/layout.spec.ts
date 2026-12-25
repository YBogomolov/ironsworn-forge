import { expect, stage, test } from "./fixtures.ts"

const MODES = ["assets", "delve", "starforged", "sundered-isles"]

for (const mode of MODES) {
  test(`${mode}: nothing is wider than the page`, async ({ page }) => {
    await page.goto(`/#${mode}`)
    await expect(stage(page).locator("svg").first()).toBeAttached()
    const overflow = await page.evaluate(() => {
      const side = document.querySelector("#side")
      const root = document.documentElement
      return {
        page: root.scrollWidth - root.clientWidth,
        side: side ? side.scrollWidth - side.clientWidth : 0,
      }
    })
    expect(overflow).toEqual({ page: 0, side: 0 })
  })

  test(`${mode}: prints fronts and backs`, async ({ page }) => {
    await page.goto(`/#${mode}`)
    await page.getByRole("checkbox", { name: "Print card backs" }).check()
    const title = await page.getByLabel("Deck name").inputValue()
    await page.getByRole("button", { name: "Print or save PDF" }).click()
    await expect(page.locator("html")).toHaveAttribute("data-printed", title)
    await expect(page.locator("#sheets .sheet")).toHaveCount(2)
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")))
    await expect(page.locator("#sheets .sheet")).toHaveCount(0)
  })
}

// The fonts are different on each computer. Verdana and DejaVu Sans are the widest usual fonts.
for (const font of ["the usual font", "a wide font"]) {
  test(`the header has one row, and two rows on a narrow screen, with ${font}`, async ({ page }) => {
    await page.goto("/#starforged")
    if (font === "a wide font") {
      await page.addStyleTag({
        content: 'body, header h1 { font-family: Verdana, "DejaVu Sans" !important }',
      })
    }
    const countRows = () =>
      page.evaluate(() => {
        const parts = [...document.querySelectorAll("#modes, header input, header .commands")]
        const middles = parts.map((part) => {
          const { top, bottom } = part.getBoundingClientRect()
          return Math.round((top + bottom) / 2)
        })
        const isCut = document.documentElement.scrollWidth > document.documentElement.clientWidth
        const height = document.querySelector("header")?.offsetHeight ?? 0
        return { rows: new Set(middles).size, isCut, isLow: height <= (innerWidth > 800 ? 60 : 100) }
      })
    for (const width of [1500, 1241, 1240, 1024, 961, 960, 801]) {
      await page.setViewportSize({ width, height: 800 })
      expect(await countRows(), `${width} px`).toEqual({ rows: 1, isCut: false, isLow: true })
    }
    for (const width of [800, 768, 375, 360]) {
      await page.setViewportSize({ width, height: 800 })
      expect(await countRows(), `${width} px`).toEqual({ rows: 2, isCut: false, isLow: true })
    }
  })
}
