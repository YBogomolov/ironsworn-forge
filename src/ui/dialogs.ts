import { type TemplateResult, html, nothing } from "lit-html"
import { guard } from "lit-html/directives/guard.js"
import { keyed } from "lit-html/directives/keyed.js"
import { type AppState, type IconDialog, type TemplateDialog, readActive } from "../app/State.ts"
import { authorName } from "../domain/Icon.ts"
import { type IndexedIcon, countTags, refOf, searchIcons, searchWords } from "../domain/iconSearch.ts"
import { MODES } from "../modes/registry.ts"
import { artImage } from "../render/icon.ts"
import { iconUrl } from "../services/IconLibrary.ts"
import { syncValue } from "./directives.ts"
import { clickOn, textOf } from "./dom.ts"
import { type TemplatePreviewer, cardFrame } from "./preview.ts"
import type { View } from "./View.ts"

const plural = (count: number): string => `${count} ${count === 1 ? "icon" : "icons"}`

const statusText = ({ status, message }: IconDialog, count: number): string => {
  if (message) return message
  if (status === "loading") return "The icons load."
  if (status === "failed") {
    return "The connection to the icon library failed. Search again to try again. You can still use your own icons."
  }
  return count === 0 ? "No icon matches. Try another word, or add your own icons." : plural(count)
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

/** The tooltip has the tags, because they lead to similar icons. */
const describeIcon = ({ name, author, tags }: IndexedIcon): string =>
  [`${name} by ${authorName(author)}`, ...(tags.length > 0 ? [`Tags: ${tags.join("; ")}`] : [])].join("\n")

const iconButtons = ({ editor, run }: View, icons: ReadonlyArray<IndexedIcon>) =>
  icons.map((icon) => {
    const ref = refOf(icon)
    return html`<button type="button" class="ic" title=${describeIcon(icon)} @click=${() => run(editor.chooseLibraryIcon(ref))}><span><img src=${iconUrl(ref)} alt="" loading="lazy" width="42" height="42"></span>${icon.name.replaceAll("-", " ")}</button>`
  })

/** The tags that make the result smaller, with the number of icons that stay */
const tagFilter = (
  { editor, run }: View,
  selected: ReadonlyArray<string>,
  icons: ReadonlyArray<IndexedIcon>,
) => {
  const counts = countTags(icons)
  const tagButton = (tag: string, count: number | undefined) =>
    html`<button type="button" aria-pressed=${count === undefined ? "true" : "false"} @click=${() => run(editor.toggleIconTag(tag))}>${tag}<span>${count ?? "×"}</span></button>`
  return html`<div class="tags" role="group" aria-label="Tags">
    ${selected.length > 0 ? html`<button type="button" class="clear" @click=${() => run(editor.clearIconTags)}>Clear tags</button>` : nothing}
    ${selected.map((tag) => tagButton(tag, undefined))}
    ${counts.filter(([tag, count]) => !selected.includes(tag) && count < icons.length).map(([tag, count]) => tagButton(tag, count))}
  </div>`
}

/** The button that changes between the icons and the tags on a small screen */
const toggleText = ({ showsTags, tags }: IconDialog, count: number): string => {
  if (showsTags) return `Show ${plural(count)}`
  return tags.length > 0 ? `Tags: ${tags.join(" + ")}` : "Tags"
}

const iconBrowser = (view: View, dialog: IconDialog): TemplateResult => {
  const { editor, run } = view
  const { applied, tags, showsTags } = dialog
  const { named, related } = searchIcons(view.state.iconIndex, { query: applied, tags })
  const icons = [...named, ...related]
  // Another result starts at the top, so it gets a new list.
  return html`<div class="bar">
      <button type="button" class="toggle" aria-expanded=${showsTags ? "true" : "false"} @click=${() => run(editor.toggleTagList)}>${toggleText(dialog, icons.length)}</button>
      <p class="hint" role="status">${statusText(dialog, icons.length)}</p>
    </div>
    <div class="browser ${showsTags ? "shows-tags" : ""}">
      ${tagFilter(view, tags, icons)}
      ${keyed(
        [applied, ...tags].join("\n"),
        html`<div class="list">
          ${tags.length === 0 ? ownIconsView(view, applied) : nothing}
          ${iconButtons(view, named)}
          ${related.length > 0 ? html`<h3>Related, by tag</h3>${iconButtons(view, related)}` : nothing}
        </div>`,
      )}
    </div>`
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
  return html`<dialog id="dlgI" aria-label="Icon library" tabindex="-1" ?data-open=${dialog !== null} @close=${() => run(editor.closeDialog)} @dragover=${(event: Event) => event.preventDefault()} @drop=${dropFiles}>${
    dialog
      ? html`<div class="top">
            <input type="search" autofocus aria-label="Search icons" placeholder="Search game-icons.net, for example: ${mode.iconHint}" .value=${syncValue(dialog.query)} @input=${(event: Event) => run(editor.typeIconQuery(textOf(event)))}>
            <button type="button" aria-label="Add my icons" @click=${clickOn("#icon-files")}><span class="wide">Add my icons</span><span class="narrow">+</span></button>
            <button type="button" aria-label="Close" @click=${() => run(editor.closeDialog)}><span class="wide">Close</span><span class="narrow">×</span></button>
          </div>
          <div class="chips btns">${mode.iconSubjects.map((subject) => html`<button type="button" @click=${() => run(editor.searchIcons(subject))}>${subject}</button>`)}</div>
          ${guard([state.iconIndex, state.ownIcons, dialog.applied, dialog.tags, dialog.showsTags, dialog.status, dialog.message], () => iconBrowser(view, dialog))}`
      : nothing
  }</dialog>`
}

interface FoundTemplate {
  readonly index: number
  readonly title: string
  readonly subtitle: string
  readonly group: string
}

const findTemplates = (state: AppState, query: string): ReadonlyArray<FoundTemplate> =>
  readActive(state, (_, mode) =>
    mode.templates.flatMap(({ title, subtitle, group = "" }, index) =>
      `${title} ${subtitle} ${group}`.toLowerCase().includes(query.toLowerCase())
        ? [{ index, title, subtitle, group }]
        : [],
    ),
  )

const templateBrowser = (
  { state, editor, run }: View,
  { query, shown }: TemplateDialog,
  previewTemplate: TemplatePreviewer,
): TemplateResult => {
  const found = findTemplates(state, query)
  const [first] = found
  if (!first) return html`<div class="list"><p>No card matches.</p></div>`
  const card = previewTemplate(state, shown ?? first.index)
  const button = ({ index, title, subtitle }: FoundTemplate) => {
    const show = () => run(editor.showTemplate(index))
    return html`<button type="button" @mouseenter=${show} @focus=${show} @click=${() => run(editor.addTemplate(index))}>${title}<span>${subtitle}</span></button>`
  }
  return html`<div class="browser">
    <div class="list">${[...Map.groupBy(found, ({ group }) => group)].map(
      ([group, cards]) => html`${group ? html`<h3>${group}</h3>` : nothing}${cards.map(button)}`,
    )}</div>
    <section class="shown" aria-label="Card preview">${card ? cardFrame(state.mode, card) : nothing}</section>
  </div>`
}

export const templateDialog = (view: View, previewTemplate: TemplatePreviewer): TemplateResult => {
  const { state, editor, run } = view
  const dialog = state.dialog.kind === "templates" ? state.dialog : null
  return html`<dialog id="dlgT" aria-label="Official cards" tabindex="-1" ?data-open=${dialog !== null} @close=${() => run(editor.closeDialog)}>${
    dialog
      ? html`<div class="top">
            <input type="search" autofocus aria-label="Search official cards" placeholder=${MODES[state.mode].templateHint} .value=${syncValue(dialog.query)} @input=${(event: Event) => run(editor.searchTemplates(textOf(event)))}>
            <button type="button" aria-label="Close" @click=${() => run(editor.closeDialog)}><span class="wide">Close</span><span class="narrow">×</span></button>
          </div>
          ${templateBrowser(view, dialog, previewTemplate)}`
      : nothing
  }</dialog>`
}
