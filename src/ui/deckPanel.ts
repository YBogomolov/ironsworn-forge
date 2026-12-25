import { type TemplateResult, html, nothing } from "lit-html"
import { readActive } from "../app/State.ts"
import { syncValue } from "./directives.ts"
import { textOf } from "./dom.ts"
import { parseWhole } from "./fields.ts"
import type { Preview } from "./preview.ts"
import type { ModeId } from "../modes/Mode.ts"
import type { View } from "./View.ts"

const parseCopies = (text: string): number => parseWhole(text, 0, 99)

export const deckPanel = ({ state, editor, run }: View, preview: Preview<ModeId>): TemplateResult => {
  const rows = readActive(state, ({ deck, selected }, mode) =>
    deck.cards.map((card, i) => {
      const isSelected = i === selected
      const isTooLong = isSelected && !preview.fits
      return html`<div class="row ${isSelected ? "on" : ""}">
        <button type="button" aria-current=${isSelected ? "true" : nothing} @click=${() => run(editor.selectCard(i))}><b>${card.title || "Untitled"}</b><span class=${isTooLong ? "bad" : nothing}>${isTooLong ? "Text too long" : mode.subtitle(card)}</span></button>
        <input type="number" min="0" max="99" title="Copies to print" aria-label="Copies of ${card.title || "Untitled"}" .value=${syncValue(String(card.copies), (text) => String(parseCopies(text)))} @input=${(event: Event) => run(editor.setCopies(i, parseCopies(textOf(event))))}>
      </div>`
    }),
  )
  const newCards = readActive(state, (_, mode) => mode.newCards.map(({ label }) => label))
  return html`<section id="deck" class="panel" aria-label="Deck">
    <div>${rows}</div>
    <div class="btns">
      ${newCards.map((label, i) => html`<button type="button" @click=${() => run(editor.addCard(i))}>${label}</button>`)}
      <button type="button" @click=${() => run(editor.openTemplates)}>From official</button>
      <button type="button" @click=${() => run(editor.duplicateCard)}>Duplicate</button>
      <button type="button" aria-label="Move card up" @click=${() => run(editor.moveCard(-1))}>↑</button>
      <button type="button" aria-label="Move card down" @click=${() => run(editor.moveCard(1))}>↓</button>
      <button type="button" @click=${() => run(editor.removeCard)}>Delete</button>
    </div>
  </section>`
}
