import { type TemplateResult, html, nothing } from "lit-html"
import { live } from "lit-html/directives/live.js"
import { readActive } from "../app/State.ts"
import { syncValue } from "./directives.ts"
import { isChecked, textOf } from "./dom.ts"
import { parseWhole } from "./fields.ts"
import type { Preview } from "./preview.ts"
import type { ModeId } from "../modes/Mode.ts"
import type { View } from "./View.ts"

const parseCopies = (text: string): number => parseWhole(text, 0, 99)

interface ChosenActions {
  readonly save: () => void
  readonly print: () => void
}

/** The commands for the chosen cards. The commands in the header always use the full deck. */
const chosenBar = ({ state, editor, run }: View, actions: ChosenActions) => {
  const { chosen, deck } = state.sessions[state.mode]
  if (chosen.size === 0) return nothing
  return html`<div class="chosen" role="group" aria-label="Chosen cards">
    <b role="status">${chosen.size} of ${deck.cards.length} chosen</b>
    <div class="btns">
      <button type="button" aria-label="Print the chosen cards" title="Print only the chosen cards" @click=${actions.print}>Print</button>
      <button type="button" aria-label="Save the chosen cards" title="Save only the chosen cards in a new file" @click=${actions.save}>Save</button>
      <button type="button" aria-label="Choose all cards" title="Choose all cards" @click=${() => run(editor.chooseAllCards(true))}>All</button>
      <button type="button" aria-label="Choose no card" title="Choose no card" @click=${() => run(editor.chooseAllCards(false))}>None</button>
    </div>
  </div>`
}

export const deckPanel = (view: View, preview: Preview<ModeId>, actions: ChosenActions): TemplateResult => {
  const { state, editor, run } = view
  const rows = readActive(state, ({ deck, selected, chosen }, mode) =>
    deck.cards.map((card, i) => {
      const isSelected = i === selected
      const isTooLong = isSelected && !preview.fits
      return html`<div class="row ${isSelected ? "on" : ""}">
        <label title="Choose this card to print or save only some cards"><input type="checkbox" aria-label="Choose ${card.title || "Untitled"}" .checked=${live(chosen.has(i))} @change=${(event: Event) => run(editor.chooseCard(i, isChecked(event)))}></label>
        <button type="button" aria-current=${isSelected ? "true" : nothing} @click=${() => run(editor.selectCard(i))}><b>${card.title || "Untitled"}</b><span class=${isTooLong ? "bad" : nothing}>${isTooLong ? "Text too long" : mode.subtitle(card)}</span></button>
        <input type="number" min="0" max="99" title="Copies to print" aria-label="Copies of ${card.title || "Untitled"}" .value=${syncValue(String(card.copies), (text) => String(parseCopies(text)))} @input=${(event: Event) => run(editor.setCopies(i, parseCopies(textOf(event))))}>
      </div>`
    }),
  )
  const newCards = readActive(state, (_, mode) => mode.newCards.map(({ label }) => label))
  return html`<section id="deck" class="panel" aria-label="Deck">
    ${chosenBar(view, actions)}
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
