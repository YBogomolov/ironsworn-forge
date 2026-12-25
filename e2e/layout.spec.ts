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

test("the header has one row, and two rows on a phone", async ({ page }) => {
  await page.goto("/#starforged")
  const countRows = () =>
    page.evaluate(() => {
      const parts = [...document.querySelectorAll("#modes, header input, header .commands")]
      const middles = parts.map((part) => {
        const { top, bottom } = part.getBoundingClientRect()
        return Math.round((top + bottom) / 2)
      })
      const isCut = document.documentElement.scrollWidth > document.documentElement.clientWidth
      const height = document.querySelector("header")?.offsetHeight ?? 0
      return { rows: new Set(middles).size, isCut, isLow: height <= (innerWidth > 740 ? 60 : 100) }
    })
  for (const width of [1500, 1280, 1121, 1120, 1024, 881, 880, 768, 741]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await countRows(), `${width} px`).toEqual({ rows: 1, isCut: false, isLow: true })
  }
  for (const width of [740, 375, 360]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await countRows(), `${width} px`).toEqual({ rows: 2, isCut: false, isLow: true })
  }
})
