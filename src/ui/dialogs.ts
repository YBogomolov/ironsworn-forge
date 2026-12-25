import { type TemplateResult, html, nothing } from "lit-html"
import { type IconDialog, readActive } from "../app/State.ts"
import { authorName } from "../domain/Icon.ts"
import { refOf, searchIcons, searchWords } from "../domain/iconSearch.ts"
import { MODES } from "../modes/registry.ts"
import { artImage } from "../render/icon.ts"
import { iconUrl } from "../services/IconLibrary.ts"
import { syncValue } from "./directives.ts"
import { clickOn, textOf } from "./dom.ts"
import type { View } from "./View.ts"

const statusText = ({ applied, status }: IconDialog, resultCount: number): string => {
  if (!applied) return "Type a word or click a subject to search the icons of game-icons.net."
  if (status === "loading") return "The search loads."
  if (status === "failed") {
    return "The connection to the icon library failed. Search again to try again. You can still use your own icons."
  }
  return resultCount === 0 ? "No icon matches. Try a shorter word, or add your own icons." : ""
}

const ownIconsView = ({ state, editor, run }: View, query: string): TemplateResult | typeof nothing => {
  const words = searchWords(query)
  const icons = state.ownIcons.filter(({ name }) => words.every((word) => name.toLowerCase().includes(word)))
  if (icons.length === 0) return nothing
  return html`<h3>My icons <button type="button" @click=${() => run(editor.removeOwnIcons)}>Remove all my icons</button></h3>
    ${icons.map(
      (icon) =>
        html`<button type="button" class="ic" title=${icon.name} @click=${() => run(editor.chooseOwnIcon(icon))}><svg viewBox="-90 -90 692 692">${artImage(icon.art)}</svg>${icon.name}</button>`,
    )}
    <h3>game-icons.net</h3>`
}

const iconResults = (view: View, dialog: IconDialog): TemplateResult => {
  const { state, editor, run } = view
  const results = searchIcons(state.iconIndex, dialog.applied)
  const status = statusText(dialog, results.length)
  return html`${ownIconsView(view, dialog.applied)}
    ${results.slice(0, dialog.limit).map((icon) => {
      const ref = refOf(icon)
      return html`<button type="button" class="ic" title="${icon.name} by ${authorName(icon.author)}" @click=${() => run(editor.chooseLibraryIcon(ref))}><span><img src=${iconUrl(ref)} alt="" loading="lazy" width="42" height="42"></span>${icon.name.replaceAll("-", " ")}</button>`
    })}
    ${results.length > dialog.limit ? html`<button type="button" @click=${() => run(editor.showMoreIcons)}>Show more of ${results.length}</button>` : nothing}
    ${status ? html`<p class="note">${status}</p>` : nothing}`
}

export const iconDialog = (view: View): TemplateResult => {
  const { state, editor, run } = view
  const mode = MODES[state.mode]
  const dialog = state.dialog.kind === "icons" ? state.dialog : null
  const dropFiles = (event: DragEvent) => {
    event.preventDefault()
    const files = [...(event.dataTransfer?.files ?? [])]
    if (files.length > 0) run(editor.addOwnIcons(files))
  }
  return html`<dialog id="dlgI" aria-label="Icon library" ?data-open=${dialog !== null} @close=${() => run(editor.closeDialog)} @dragover=${(event: Event) => event.preventDefault()} @drop=${dropFiles}>${
    dialog
      ? html`<div class="top">
            <input type="search" autofocus aria-label="Search icons" placeholder="Search game-icons.net, for example: ${mode.iconHint}" .value=${syncValue(dialog.query)} @input=${(event: Event) => run(editor.typeIconQuery(textOf(event)))}>
            <button type="button" @click=${clickOn("#icon-files")}>Add my icons</button>
            <button type="button" @click=${() => run(editor.closeDialog)}>Close</button>
          </div>
          <div class="chips btns">${mode.iconSubjects.map((subject) => html`<button type="button" @click=${() => run(editor.searchIcons(subject))}>${subject}</button>`)}</div>
          <p class="hint" role="status" style="padding:0 12px">${dialog.message}</p>
          <div class="list">${iconResults(view, dialog)}</div>`
      : nothing
  }</dialog>`
}

export const templateDialog = ({ state, editor, run }: View): TemplateResult => {
  const dialog = state.dialog.kind === "templates" ? state.dialog : null
  const results = (query: string) =>
    readActive(state, (_, mode) =>
      mode.templates.flatMap(({ title, subtitle }, i) =>
        `${title} ${subtitle}`.toLowerCase().includes(query.toLowerCase())
          ? [
              html`<button type="button" @click=${() => run(editor.addTemplate(i))}>${title}<span>${subtitle}</span></button>`,
            ]
          : [],
      ),
    )
  const listView = (query: string) => {
    const matches = results(query)
    return matches.length > 0 ? matches : html`<p>No card matches.</p>`
  }
  return html`<dialog id="dlgT" aria-label="Official cards" ?data-open=${dialog !== null} @close=${() => run(editor.closeDialog)}>${
    dialog
      ? html`<div class="top">
            <input type="search" autofocus aria-label="Search official cards" placeholder=${MODES[state.mode].templateHint} .value=${syncValue(dialog.query)} @input=${(event: Event) => run(editor.searchTemplates(textOf(event)))}>
            <button type="button" @click=${() => run(editor.closeDialog)}>Close</button>
          </div>
          <div class="list">${listView(dialog.query)}</div>`
      : nothing
  }</dialog>`
}
