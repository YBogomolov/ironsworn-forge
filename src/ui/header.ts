import { type TemplateResult, html, nothing } from "lit-html"
import { canRedo, canUndo } from "../domain/History.ts"
import { MODES, MODE_IDS } from "../modes/registry.ts"
import { hasSubstitute } from "../services/Fonts.ts"
import { syncValue } from "./directives.ts"
import { clickOn, textOf } from "./dom.ts"
import type { View } from "./View.ts"

export interface HeaderActions {
  readonly save: () => void
  readonly print: () => void
  readonly openFile: () => void
  readonly appendFile: () => void
}

export const headerView = ({ state, editor, run }: View, actions: HeaderActions): TemplateResult => {
  const { deck, history } = state.sessions[state.mode]
  return html`<header>
    <h1>Ironsworn Forge</h1>
    <nav id="modes" aria-label="Card type">${MODE_IDS.map(
      (id) =>
        html`<a href="#${MODES[id].hash}" aria-current=${id === state.mode ? "page" : nothing}>${MODES[id].name}</a>`,
    )}</nav>
    <input type="text" aria-label="Deck name" .value=${syncValue(deck.name)} @input=${(event: Event) => run(editor.editSettings({ name: textOf(event) }))}>
    <button type="button" ?disabled=${!canUndo(history) && history.entries[history.position] === deck} @click=${() => run(editor.undo)}>Undo</button>
    <button type="button" ?disabled=${!canRedo(history)} @click=${() => run(editor.redo)}>Redo</button>
    <span class="sp"></span>
    <button type="button" @click=${actions.openFile}>Open deck</button>
    <button type="button" title="Add the cards of a deck file to this deck" @click=${actions.appendFile}>Append from file</button>
    <button type="button" @click=${actions.save}>Save deck</button>
    <button type="button" class="go" @click=${actions.print}>Print or save PDF</button>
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
