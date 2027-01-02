/** Draws the page. The page is a function of the state, and `render` changes only what is different. */
import { type TemplateResult, html, render } from "lit-html"
import { keyed } from "lit-html/directives/keyed.js"
import type { FileUse } from "../app/files.ts"
import { selectedCard } from "../app/Session.ts"
import { type CardRange, info } from "../app/State.ts"
import type { ModeId } from "../modes/Mode.ts"
import { MODES } from "../modes/registry.ts"
import type { TypographyShape } from "../render/Typography.ts"
import { deckPanel } from "./deckPanel.ts"
import { iconDialog, templateDialog } from "./dialogs.ts"
import { clickOn, hasTouchScreen, takeFiles } from "./dom.ts"
import { FORMS } from "./forms/index.ts"
import { fontBarView, headerView } from "./header.ts"
import { type Preview, type TemplatePreviewer, createPreviewer, createTemplatePreviewer } from "./preview.ts"
import { sidePanel } from "./sidePanel.ts"
import type { View } from "./View.ts"

export interface AppActions {
  readonly saveDeck: (range: CardRange) => void
  readonly printDeck: (range: CardRange) => void
  readonly readDeck: (file: File, use: FileUse) => void
}

const FOOTER = html`<footer>An unofficial fan tool. Ironsworn, Ironsworn: Delve, Ironsworn: Starforged and Sundered Isles are by Shawn Tomkin, <a href="https://tomkinpress.com">tomkinpress.com</a>. The official card text is used under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, and the Sundered Isles text is used under <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>. The icons and their tags are from <a href="https://game-icons.net">game-icons.net</a>, <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>. Your decks stay in this browser.</footer>`

const formPanel = ({ state, editor, run }: View, preview: Preview<ModeId>): TemplateResult => {
  const draw = <K extends ModeId>(id: K, fit: Preview<K>["fit"]) =>
    FORMS[id]({
      card: selectedCard(MODES[id], state.sessions[id]),
      fit,
      edit: (update) => run(editor.editCard(id, update)),
      change: (update, focus) => run(editor.changeCard(id, update, focus)),
      inform: (message) => run(editor.notify(info(message))),
    })
  // Another card gets new fields, so that no unfinished text of the previous card stays.
  const key = `${state.mode} ${state.sessions[state.mode].selected}`
  return html`<section id="form" class="panel" aria-label="Card editor">${keyed(key, draw(state.mode, preview.fit))}</section>`
}

/** Hidden inputs that open the file dialog of the browser */
const fileInputs = ({ editor, run }: View, actions: AppActions): TemplateResult => {
  const deckInput = (id: string, use: FileUse) =>
    html`<input id=${id} type="file" accept=".json,application/json" hidden @change=${(event: Event) => {
      const [file] = takeFiles(event)
      if (file) actions.readDeck(file, use)
    }}>`
  return html`${deckInput("open-file", "open")}${deckInput("append-file", "append")}
    <input id="icon-files" type="file" accept=".svg,image/svg+xml,image/png,image/webp,image/jpeg" multiple hidden @change=${(
      event: Event,
    ) => {
      const files = takeFiles(event)
      if (files.length > 0) run(editor.addOwnIcons(files))
    }}>
    <input id="font-files" type="file" accept=".otf,.ttf,.woff,.woff2" multiple hidden @change=${(
      event: Event,
    ) => {
      const files = takeFiles(event)
      if (files.length > 0) run(editor.addFontFiles(files))
    }}>`
}

const pageView = (
  view: View,
  preview: Preview<ModeId>,
  previewTemplate: TemplatePreviewer,
  actions: AppActions,
): TemplateResult =>
  html`${headerView(view, {
    save: () => actions.saveDeck("all"),
    print: () => actions.printDeck("all"),
    openFile: clickOn("#open-file"),
    appendFile: clickOn("#append-file"),
  })}
    ${fontBarView(view)}
    <main>${deckPanel(view, preview, {
      save: () => actions.saveDeck("chosen"),
      print: () => actions.printDeck("chosen"),
    })}${formPanel(view, preview)}${sidePanel(view, preview)}</main>
    ${FOOTER} ${iconDialog(view)} ${templateDialog(view, previewTemplate)} ${fileInputs(view, actions)}
    <datalist id="types">${MODES[view.state.mode].types.map((type) => html`<option>${type}</option>`)}</datalist>`

/** A modal dialog opens only through its method, and only when it is in the document. */
const syncDialogs = (root: HTMLElement): void => {
  for (const dialog of root.querySelectorAll("dialog")) {
    const shouldOpen = "open" in dialog.dataset
    if (shouldOpen && !dialog.open) {
      dialog.showModal()
      // Without this, the browser selects the search field.
      if (hasTouchScreen()) dialog.focus()
    }
    if (!shouldOpen && dialog.open) dialog.close()
  }
}

const growTextAreas = (root: HTMLElement): void => {
  for (const area of root.querySelectorAll<HTMLTextAreaElement>("textarea[data-grow]")) {
    area.style.height = "auto"
    area.style.height = `${area.scrollHeight + 4}px`
  }
}

/** Makes the function that draws the current state into the page. */
export const createPage = (
  root: HTMLElement,
  { editor, run }: Omit<View, "state">,
  typography: TypographyShape,
  actions: AppActions,
) => {
  const previewer = createPreviewer(typography)
  const previewTemplate = createTemplatePreviewer(typography)
  let drawn: View["state"] | undefined
  return (): void => {
    const state = editor.current()
    if (state === drawn) return
    const isNewFocus = state.focus !== null && state.focus !== drawn?.focus
    drawn = state
    render(pageView({ state, editor, run }, previewer(state), previewTemplate, actions), root)
    document.title = `${MODES[state.mode].name} · Ironsworn Forge`
    syncDialogs(root)
    growTextAreas(root)
    if (isNewFocus && state.focus) {
      const element = root.querySelector<HTMLElement>(state.focus.selector)
      element?.focus()
      if (state.focus.select && element instanceof HTMLInputElement) element.select()
    }
  }
}
