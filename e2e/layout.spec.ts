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
