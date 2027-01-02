import { readFile } from "node:fs/promises"
import { cardButtons, chooseDeck, expect, stage, status, storedDeck, test } from "./fixtures.ts"

test("switches modes and remembers the last one", async ({ page }) => {
  await page.goto("/")
  await expect(page).toHaveURL(/#assets$/)
  await page.getByRole("link", { name: "Starforged" }).click()
  await expect(page.locator("#modes a[aria-current]")).toHaveText("Starforged")
  await expect(page).toHaveTitle("Starforged · Ironsworn Forge")
  await expect(page.locator("#types option")).toHaveCount(6)
  await page.goBack()
  await expect(page.locator("#modes a[aria-current]")).toHaveText("Ironsworn")
  await page.getByRole("link", { name: "Delve" }).click()
  await page.goto("/")
  await expect(page).toHaveURL(/#delve$/)
})

test("typing changes the preview, keeps the cursor, and can be undone", async ({ page }) => {
  await page.goto("/#assets")
  const title = page.getByLabel("Title", { exact: true })
  await title.focus()
  await title.press("Home")
  await title.pressSequentially("Very ")
  await expect(title).toHaveValue("Very Vow-blade")
  await expect(stage(page)).toContainText(/Very Vow-blade/i)
  await expect.poll(() => storedDeck(page, "asset-forge-v1")).toContain("Very Vow-blade")
  await page.getByRole("button", { name: "Undo" }).click()
  await expect(title).toHaveValue("Vow-blade")
  await page.getByRole("button", { name: "Redo" }).click()
  await expect(title).toHaveValue("Very Vow-blade")
})

test("a comma stays in a list field while the user types", async ({ page }) => {
  await page.goto("/#assets")
  const fields = page.getByLabel(/^Write-in fields/)
  await fields.pressSequentially("Name, Kin")
  await expect(fields).toHaveValue("Name, Kin")
  await expect(stage(page)).toContainText("Kin:")
})

test("saves the text when the page closes", async ({ page }) => {
  await page.goto("/#assets")
  await page.getByLabel("Title", { exact: true }).fill("Last words")
  await page.reload()
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Last words")
})

test("inserts an official card", async ({ page }) => {
  await page.goto("/#starforged")
  await page.getByRole("button", { name: "From official" }).click()
  const dialog = page.getByRole("dialog", { name: "Official cards" })
  await expect(dialog.locator(".list button")).toHaveCount(148)
  await dialog.getByRole("searchbox").fill("starship")
  await dialog.locator(".list button").first().click()
  await expect(dialog).toBeHidden()
  await expect(cardButtons(page)).toHaveCount(3)
  const title = page.getByLabel("Title", { exact: true })
  await expect(title).toHaveValue(/starship/i)
  await expect(title).toBeFocused()
})

for (const [mode, other, title, ownLook, otherLook] of [
  ["starforged", "Sundered Isles", "Cutthroat", "starforged", "isles"],
  ["sundered-isles", "Starforged", "Augmented", "isles", "starforged"],
] as const) {
  test(`${mode}: inserts an official card of ${other} with its design`, async ({ page }) => {
    await page.goto(`/#${mode}`)
    await page.getByRole("button", { name: "From official" }).click()
    const dialog = page.getByRole("dialog", { name: "Official cards" })
    await expect(dialog.getByRole("heading")).toHaveCount(2)
    await expect(dialog.getByRole("heading").last()).toHaveText(other)
    await dialog.getByRole("searchbox").fill(title)
    await expect(dialog.getByRole("heading")).toHaveText([other])
    await dialog.getByRole("button", { name: title }).click()
    await expect(page.getByLabel("Title", { exact: true })).toHaveValue(new RegExp(title, "i"))
    await expect(page).toHaveURL(new RegExp(`#${mode}$`))
    await expect(cardButtons(page)).toHaveCount(3)

    const card = stage(page).locator(".card")
    const design = page.getByRole("combobox", { name: "Design" })
    await expect(design.locator("option:checked")).toHaveText(other)
    await expect(card).toContainClass(otherLook)
    await page.getByRole("button", { name: "Print or save PDF" }).click()
    await expect(page.locator(`#sheets .card.${otherLook}`)).toHaveCount(1)
    await expect(page.locator(`#sheets .card.${ownLook}`)).toHaveCount(2)

    await design.selectOption(mode)
    await expect(card).toContainClass(ownLook)
    await page.getByRole("button", { name: "Undo" }).click()
    await expect(card).toContainClass(otherLook)
    await page.reload()
    await expect(page.locator("#sheets .card")).toHaveCount(0)
    await cardButtons(page).filter({ hasText: title }).click()
    await expect(card).toContainClass(otherLook)
  })
}

test("edits a Starforged card", async ({ page }) => {
  await page.goto("/#starforged")
  await page.getByRole("combobox", { name: "Colour", exact: true }).selectOption("own")
  await page.locator("input[type=color]").fill("#aa3300")
  await expect.poll(() => stage(page).innerHTML()).toContain("#aa3300")
  await page.getByRole("combobox", { name: "Icon drawing" }).selectOption("dark")
  await page.getByRole("combobox", { name: "Kind", exact: true }).selectOption("numbers")
  await page.getByLabel("Highest value").fill("6")
  await page.getByLabel("Grey boxes").fill("2")
  await page.getByLabel(/^Conditions/).fill("Battered, Cursed, Extra")
  await expect(stage(page)).toContainText(/cursed/i)
  await expect(stage(page)).not.toContainText(/extra/i)
  await page.getByRole("combobox", { name: "Kind", exact: true }).selectOption("options")
  await expect(stage(page)).toContainText(/fair/i)
})

test("the markup buttons change the ability", async ({ page }) => {
  await page.goto("/#starforged")
  const ability = page.locator(".ab").first()
  for (const button of await ability.locator("button[title]").all()) await button.click()
  await expect(ability.getByRole("textbox")).toHaveValue(
    /_Move_[^]*\*text\*[^]*\*\*text\*\*[^]*\n- Option[^]*\nName: ___[^]*\[clock 4\][^]*\[box\]/,
  )
  await expect(stage(page).locator(".clock, .tally").first()).toBeAttached()
})

test("edits a Delve table", async ({ page }) => {
  await page.goto("/#delve")
  const rows = page.locator("[data-row-text]")
  await rows.first().focus()
  await rows.first().press("Enter")
  await expect(rows.nth(1)).toBeFocused()
  await rows.first().evaluate((input) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData("text", "1-4 First\n5-8 Second")
    input.dispatchEvent(new ClipboardEvent("paste", { clipboardData, cancelable: true }))
  })
  await expect(rows.first()).toHaveValue("First")
  await expect(rows.nth(1)).toHaveValue("Second")
  await page.getByLabel("Use my own roll ranges").check()
  await page.getByLabel("Roll range 1", { exact: true }).first().fill("x")
  await expect(page.locator(".warn").first()).toContainText("is not a roll range")
})

test("searches game-icons.net", async ({ page }) => {
  await page.goto("/#assets")
  await page.getByRole("button", { name: "Choose icon" }).click()
  const dialog = page.getByRole("dialog", { name: "Icon library" })
  await dialog.getByRole("searchbox").fill("cat")
  await dialog.getByTitle("cat by Lorc").click()
  await expect(dialog).toBeHidden()
  await expect.poll(() => storedDeck(page, "asset-forge-v1")).toContain('"ref":"lorc/cat"')
})

test("shows all icons, and finds similar icons through their tags", async ({ page }) => {
  await page.goto("/#starforged")
  await page.getByRole("button", { name: "Choose icon" }).click()
  const dialog = page.getByRole("dialog", { name: "Icon library" })
  const icons = dialog.locator(".list .ic")
  await expect(icons).toHaveCount(6)
  await expect(dialog.getByRole("status")).toHaveText("6 icons")

  await dialog.getByRole("button", { name: "Vehicle" }).click()
  await expect(icons).toHaveCount(3)
  await dialog.getByRole("button", { name: "Space 2" }).click()
  await expect(icons).toHaveText(["spaceship", "starfighter"])
  await expect(icons.first()).toHaveAttribute("title", /Tags: .*Space; Vehicle/)
  await dialog.getByRole("button", { name: "Clear tags" }).click()
  await expect(icons).toHaveCount(6)

  await dialog.getByRole("button", { name: "spaceship", exact: true }).first().click()
  await expect(icons).toHaveText(["spaceship", "starfighter"])
  await expect(dialog.getByRole("heading")).toHaveText("Related, by tag")
})

test("adds an icon of the user and changes its style", async ({ page }) => {
  await page.goto("/#assets")
  await page.getByRole("button", { name: "Choose icon" }).click()
  const dialog = page.getByRole("dialog", { name: "Icon library" })
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" onload="alert(1)"><script>alert(1)</script><circle cx="12" cy="12" r="9" fill="#fff"/></svg>'
  await page.locator("#icon-files").setInputFiles([
    { name: "moon.svg", mimeType: "image/svg+xml", buffer: Buffer.from(svg) },
    { name: "bad.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg") },
  ])
  await expect(dialog).toContainText("1 icon added.")
  await expect(dialog).toContainText("Not added: bad.svg")
  await dialog.getByTitle("moon", { exact: true }).click()
  const before = await stage(page).locator("image").getAttribute("href")
  expect(before).not.toContain("script")
  await page.getByRole("combobox", { name: "Style", exact: true }).selectOption("invert")
  await expect(stage(page).locator("image")).not.toHaveAttribute("href", before ?? "")
})

test("shows the back while the user types its word", async ({ page }) => {
  await page.goto("/#assets")
  await page.getByLabel("Word on the back").fill("Relic")
  await expect(stage(page)).toContainText(/relic/i)
  await expect(status(page)).toHaveText("This is the back of the card.")
  await page.getByLabel("Title", { exact: true }).focus()
  await expect(stage(page)).toContainText(/vow-blade/i)
})

test("a saved file opens in its mode, and Starforged cards go into a Sundered Isles deck", async ({
  page,
}) => {
  await page.goto("/#starforged")
  const download = page.waitForEvent("download")
  await page.getByRole("button", { name: "Save deck" }).click()
  const saved = await readFile(await (await download).path(), "utf8")
  await page.getByRole("link", { name: "Sundered Isles" }).click()
  await expect(cardButtons(page)).toHaveCount(2)
  await chooseDeck(page, saved, "append")
  await expect(cardButtons(page)).toHaveCount(4)
  await expect(status(page)).toContainText("2 cards added")
  await expect(page).toHaveURL(/#sundered-isles$/)
  await chooseDeck(page, saved)
  await expect(page).toHaveURL(/#starforged$/)
  await expect(cardButtons(page)).toHaveCount(2)
})

for (const mode of ["assets", "delve", "starforged", "sundered-isles"]) {
  test(`${mode}: starts a new deck, and undo gives the old one back`, async ({ page }) => {
    await page.goto(`/#${mode}`)
    const title = page.getByLabel("Title", { exact: true })
    const sampleTitle = await title.inputValue()
    await page.getByRole("button", { name: "Duplicate" }).click()
    await title.fill("My card")
    await page.getByRole("button", { name: "New deck" }).click()
    await expect(cardButtons(page)).toHaveCount(2)
    await expect(title).toHaveValue(sampleTitle)
    await expect(status(page)).toContainText("New deck started")
    await page.getByRole("button", { name: "Undo" }).click()
    await expect(cardButtons(page)).toHaveCount(3)
    await expect(page.locator("#deck")).toContainText("My card")
  })
}

test("a hostile file is harmless, and a broken file gives a message", async ({ page }) => {
  await page.goto("/#starforged")
  const evil = '"><img src=x onerror="document.title=1">'
  const card = {
    type: evil,
    title: evil,
    fields: [evil],
    preamble: `${evil} [clock 99999999]\no ${evil}|${evil}`,
    colour: evil,
    abilities: [{ text: `${evil}\n${evil}: ___ [ ]` }, null],
    track: { kind: "numbers", max: evil, conditions: [evil] },
    icon: { ref: evil, scale: evil },
  }
  await chooseDeck(page, JSON.stringify({ game: "starforged", name: evil, cards: [card, null] }))
  await expect(page.getByLabel("Deck name")).toHaveValue(evil)
  await expect(page.locator('img[src="x"]')).toHaveCount(0)
  await chooseDeck(page, "{")
  await expect(status(page)).toContainText("not valid JSON")
  await expect(page.getByLabel("Deck name")).toHaveValue(evil)
})

for (const mode of ["assets", "delve", "starforged", "sundered-isles"]) {
  test(`${mode}: prints and saves only the chosen cards`, async ({ page }) => {
    await page.goto(`/#${mode}`)
    const name = await page.getByLabel("Deck name").inputValue()
    const title = (await cardButtons(page).nth(1).locator("b").textContent()) ?? ""
    const choices = page.getByRole("checkbox", { name: /^Choose / })
    const bar = page.getByRole("group", { name: "Chosen cards" })
    await expect(bar).toBeHidden()
    await choices.nth(1).check()
    await expect(bar).toContainText("1 of 2 chosen")

    await page.getByRole("checkbox", { name: "Print card backs" }).uncheck()
    const printed = page.locator("#sheets .sheet > .card")
    await bar.getByRole("button", { name: "Print" }).click()
    await expect(page.locator("html")).toHaveAttribute("data-printed", `${name} - ${title}`)
    await expect(printed).toHaveCount(1)
    // A wide font puts the title on two lines, and then the text has no space between them.
    await expect(printed).toContainText(new RegExp(title.replaceAll(" ", String.raw`\s*`), "i"))
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")))

    const waiting = page.waitForEvent("download")
    await bar.getByRole("button", { name: "Save" }).click()
    const download = await waiting
    expect(download.suggestedFilename()).toContain(" - ")
    const saved = await readFile(await download.path(), "utf8")
    expect(JSON.parse(saved)).toMatchObject({ name, cards: [{ title }] })

    // The commands in the header always use the full deck.
    const all = page.waitForEvent("download")
    await page.getByRole("button", { name: "Save deck" }).click()
    expect(JSON.parse(await readFile(await (await all).path(), "utf8"))).toMatchObject({
      cards: [{}, { title }],
    })
    await page.getByRole("button", { name: "Print or save PDF" }).click()
    await expect(printed).toHaveCount(2)

    await bar.getByRole("button", { name: "Choose all" }).click()
    await expect(bar).toContainText("2 of 2 chosen")
    await bar.getByRole("button", { name: "Choose no" }).click()
    await expect(bar).toBeHidden()
    await expect(choices.nth(1)).not.toBeChecked()

    await chooseDeck(page, saved)
    await expect(cardButtons(page)).toHaveCount(1)
  })
}

test("previews the official card that the user points to", async ({ page }) => {
  await page.goto("/#starforged")
  const count = await cardButtons(page).count()
  await page.getByRole("button", { name: "From official" }).click()
  const dialog = page.getByRole("dialog", { name: "Official cards" })
  const card = dialog.getByRole("region", { name: "Card preview" }).locator(".card")
  const button = (name: string) => dialog.locator(".list button", { hasText: name }).first()
  // The titles on the cards can have two lines, so the tests read the text of the abilities.
  const first = await card.textContent()

  await button("Navigator").hover()
  await expect(card).toHaveClass(/starforged/)
  await expect(card).not.toHaveText(first ?? "")
  const navigator = await card.textContent()

  // The preview stays while the pointer is not on a card.
  await dialog.getByRole("searchbox").hover()
  await expect(card).toHaveText(navigator ?? "")

  await dialog.locator(".list h3", { hasText: "Sundered Isles" }).scrollIntoViewIfNeeded()
  await dialog.locator("h3", { hasText: "Sundered Isles" }).locator("~ button").first().focus()
  await expect(card).toHaveClass(/isles/)

  await dialog.getByRole("searchbox").fill("navigator")
  await expect(card).toHaveText(navigator ?? "")
  await dialog.getByRole("searchbox").fill("no such card")
  await expect(card).toHaveCount(0)
  await dialog.getByRole("searchbox").fill("navigator")

  // A preview does not change the deck.
  await expect(cardButtons(page)).toHaveCount(count)
  await button("Navigator").click()
  await expect(cardButtons(page)).toHaveCount(count + 1)
  await expect(stage(page).locator(".card")).toHaveText(navigator ?? "")
})
