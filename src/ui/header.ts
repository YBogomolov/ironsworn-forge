import { type TemplateResult, html, nothing } from "lit-html"
import { canRedo, canUndo } from "../domain/History.ts"
import { MODES, MODE_IDS } from "../modes/registry.ts"
import { hasSubstitute } from "../services/Fonts.ts"
import { type CommandIcon, commandIcon } from "./commandIcons.ts"
import { syncValue } from "./directives.ts"
import { clickOn, textOf } from "./dom.ts"
import type { View } from "./View.ts"

export interface HeaderActions {
  readonly save: () => void
  readonly print: () => void
  readonly openFile: () => void
  readonly appendFile: () => void
}

interface IconButtonOptions {
  readonly hint?: string
  readonly isMain?: boolean
  readonly isDisabled?: boolean
}

/** The name is also the tooltip, because the button shows only an icon. */
const iconButton = (
  icon: CommandIcon,
  name: string,
  action: () => void,
  { hint = name, isMain = false, isDisabled = false }: IconButtonOptions = {},
): TemplateResult =>
  html`<button type="button" class="icon ${isMain ? "go" : ""}" aria-label=${name} title=${hint} ?disabled=${isDisabled} @click=${action}>${commandIcon(icon)}</button>`

export const headerView = ({ state, editor, run }: View, actions: HeaderActions): TemplateResult => {
  const { deck, history } = state.sessions[state.mode]
  return html`<header>
    <h1>Ironsworn Forge</h1>
    <nav id="modes" aria-label="Card type">${MODE_IDS.map(
      (id) =>
        html`<a href="#${MODES[id].hash}" aria-current=${id === state.mode ? "page" : nothing}>${MODES[id].name}</a>`,
    )}</nav>
    <input type="text" aria-label="Deck name" .value=${syncValue(deck.name)} @input=${(event: Event) => run(editor.editSettings({ name: textOf(event) }))}>
    <div class="commands">
      ${iconButton("undo", "Undo", () => run(editor.undo), { isDisabled: !canUndo(history) && history.entries[history.position] === deck })}
      ${iconButton("redo", "Redo", () => run(editor.redo), { isDisabled: !canRedo(history) })}
    </div>
    <div class="commands end">
      ${iconButton("newDeck", "New deck", () => run(editor.newDeck))}
      ${iconButton("open", "Open deck", actions.openFile)}
      ${iconButton("append", "Append from file", actions.appendFile, { hint: "Append from file: add the cards of a deck file to this deck" })}
      ${iconButton("save", "Save deck", actions.save)}
      ${iconButton("print", "Print or save PDF", actions.print, { isMain: true })}
    </div>
  </header>`
}

const load = (label: string): TemplateResult =>
  html`<button type="button" @click=${clickOn("#font-files")}>${label}</button>`

/** Each mode asks only for the fonts that its cards use. */
export const fontBarView = ({ state }: View): TemplateResult => {
  const missing = state.missingFonts.filter((font) => MODES[state.mode].fonts.includes(font))
  const rejected = state.rejectedFontFiles
  const message = () => {
    if (missing.length === 0) return nothing
    const names = missing.join(", ")
    if (missing.every(hasSubstitute)) {
      return html`<b>Fonts not found: ${names}.</b> The cards use similar free fonts instead. For an exact match, install the fonts and reload, or ${load("Load the font files")}`
    }
    return names === "Minion Pro Bold"
      ? html`<b>Minion Pro Bold is not installed.</b> The browser thickens the regular style for ability names. For an exact match, install the bold style and reload, or ${load("Load the font file")}`
      : html`<b>Fonts not found: ${names}.</b> Use Chrome or Edge, because Safari hides the fonts that you install. As an alternative, ${load("Load the font files")}`
  }
  return html`<div id="fontbar" ?hidden=${missing.length === 0 && rejected.length === 0}>${message()}${
    rejected.length > 0 ? ` Not used: ${rejected.join(", ")}.` : nothing
  }</div>`
}
