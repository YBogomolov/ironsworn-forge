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

for (const [name, width, height] of [
  ["a phone", 375, 667],
  ["a phone on its side", 667, 375],
  ["a long phone on its side", 850, 390],
] as const) {
  test(`the icon dialog uses the full screen of ${name}`, async ({ page, isMobile }) => {
    await page.setViewportSize({ width, height })
    await page.goto("/#starforged")
    await page.getByRole("button", { name: "Choose icon" }).click()
    const dialog = page.getByRole("dialog", { name: "Icon library" })
    const icons = dialog.locator(".list .ic")
    await expect(icons).toHaveCount(6)
    expect(await dialog.boundingBox()).toEqual({ x: 0, y: 0, width, height })
    // The keyboard of a touch screen must not open before the user wants to type.
    if (isMobile) await expect(dialog.getByRole("searchbox")).not.toBeFocused()

    const list = await dialog.locator(".list").boundingBox()
    expect(list?.height).toBeGreaterThan(height / 2)
    const small = await dialog
      .locator("button:visible:not(.ic)")
      .evaluateAll((buttons) =>
        buttons
          .filter((button) => button.getBoundingClientRect().height < 40)
          .map((button) => button.textContent),
      )
    expect(small).toEqual([])

    await dialog.getByRole("button", { name: "Tags", exact: true }).click()
    await expect(icons.first()).toBeHidden()
    await dialog.getByRole("button", { name: "Vehicle" }).click()
    await dialog.getByRole("button", { name: "Space 2" }).click()
    await dialog.getByRole("button", { name: "Show 2 icons" }).click()
    await expect(icons).toHaveText(["spaceship", "starfighter"])
    await expect(dialog.getByRole("button", { name: "Tags: Vehicle + Space" })).toBeVisible()
    await icons.last().click()
    await expect(dialog).toBeHidden()
  })
}

test("the list of official cards shows the full text of each button", async ({ page }) => {
  await page.goto("/#starforged")
  await page.getByRole("button", { name: "From official" }).click()
  const buttons = page.locator("#dlgT .list button")
  await expect(buttons).toHaveCount(148)
  const cut = await buttons.evaluateAll(
    (all) => all.filter((button) => button.scrollHeight > button.clientHeight).length,
  )
  expect(cut).toBe(0)
})

// itch.io shows the site in such a frame.
test("the page scrolls in a frame that does not scroll", async ({ page }) => {
  await page.route("**/frame.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<body style="margin:0"><iframe src="/#starforged" scrolling="no" style="border:0;width:100vw;height:100vh;display:block"></iframe>',
    }),
  )
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 1500, height: 600 })
  await page.goto("/frame.html")
  const frame = page.frameLocator("iframe")
  const form = frame.getByRole("region", { name: "Card editor" })
  const footer = frame.locator("footer")
  await expect(frame.locator("#stage svg").first()).toBeAttached()
  await expect(footer).not.toBeInViewport()

  const box = await form.boundingBox()
  if (!box) throw new Error("The card editor is not visible")
  await page.mouse.move(box.x + box.width / 2, 400)
  await page.mouse.wheel(0, 10_000)
  await expect(footer).toBeInViewport()
})

for (const mode of MODES) {
  test(`${mode}: the preview of an official card is fully visible beside the list`, async ({
    page,
    isMobile,
  }) => {
    await page.goto(`/#${mode}`)
    await page.getByRole("button", { name: "From official" }).click()
    const dialog = page.getByRole("dialog", { name: "Official cards" })
    const shown = dialog.getByRole("region", { name: "Card preview" })
    if (isMobile) {
      await expect(dialog.locator(".list button").first()).toBeVisible()
      await expect(shown).toBeHidden()
      return
    }
    for (const [width, height] of [
      [1500, 1000],
      [1500, 790],
      [1280, 720],
      [1024, 610],
      [900, 510],
    ] as const) {
      await page.setViewportSize({ width, height })
      await expect(shown.locator(".card")).toBeVisible()
      const sizes = await dialog.evaluate((element) => {
        const panel = element.querySelector(".shown")
        const list = element.querySelector(".list")
        if (!panel || !list) throw new Error("The dialog has no preview")
        return {
          cutHeight: panel.scrollHeight - panel.clientHeight,
          cutWidth: panel.scrollWidth - panel.clientWidth,
          hasTwoColumns: getComputedStyle(list).gridTemplateColumns.split(" ").length >= 2,
        }
      })
      expect(sizes, `${width} × ${height}`).toEqual({ cutHeight: 0, cutWidth: 0, hasTwoColumns: true })
    }
    await page.setViewportSize({ width: 899, height: 800 })
    await expect(shown).toBeHidden()
  })
}
