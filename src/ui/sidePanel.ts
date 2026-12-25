/** The preview of the card, the icon controls and the print settings. */
import { type TemplateResult, html, nothing } from "lit-html"
import { live } from "lit-html/directives/live.js"
import { selectedCard } from "../app/Session.ts"
import { type AppState, readActive } from "../app/State.ts"
import { DEFAULT_PLACEMENT, ICON_STYLE_LABELS, isIconStyle } from "../domain/Icon.ts"
import type { ModeId } from "../modes/Mode.ts"
import { MODES } from "../modes/registry.ts"
import { syncValue } from "./directives.ts"
import { textOf } from "./dom.ts"
import { checkbox, selectField } from "./fields.ts"
import type { Preview } from "./preview.ts"
import type { View } from "./View.ts"

const previewView = ({ state }: View, preview: Preview<ModeId>): TemplateResult => {
  const { size, zoom } = MODES[state.mode]
  const notice = state.notice ?? { text: preview.message, isProblem: !preview.fits && state.side === "front" }
  return html`<div id="stage" style="--card-width:${size.width}pt;--card-height:${size.height}pt;--zoom:${zoom}"><div class="frame"><div class="zoom">${preview.element}</div></div></div>
    <p id="fit" role="status" class=${notice.isProblem ? "bad" : nothing}>${notice.text}</p>`
}

const SLIDERS = [
  { key: "scale", label: "Size", min: 30, max: 160, unit: "%" },
  { key: "x", label: "Left/right", min: -50, max: 50, unit: "" },
  { key: "y", label: "Up/down", min: -50, max: 50, unit: "" },
  { key: "rot", label: "Rotate", min: -180, max: 180, unit: "°" },
] as const

const iconView = ({ state, editor, run }: View): TemplateResult => {
  const icon = readActive(state, (session, mode) => selectedCard(mode, session).icon)
  const style = icon.art?.source?.style
  return html`<div>
    <h2>Icon</h2>
    <div class="btns" style="margin-bottom:8px">
      <button type="button" @click=${() => run(editor.openIcons("card"))}>Choose icon</button>
      <button type="button" @click=${() => run(editor.editIcon({ flip: !icon.flip }))}>Flip</button>
      <button type="button" @click=${() => run(editor.changeIcon(DEFAULT_PLACEMENT))}>Reset position</button>
    </div>
    ${
      style
        ? selectField("Style", Object.entries(ICON_STYLE_LABELS), style, (choice) => {
            if (isIconStyle(choice)) run(editor.restyleIcon(choice))
          })
        : nothing
    }
    ${SLIDERS.map(
      ({ key, label, min, max, unit }) =>
        html`<label class="sl">${label}<input type="range" min=${min} max=${max} .value=${live(String(icon[key]))} @input=${(event: Event) => run(editor.editIcon({ [key]: Number(textOf(event)) }))}><output>${icon[key]}${unit}</output></label>`,
    )}
  </div>`
}

const millimetres = (points: number): number => Math.round((points / 72) * 25.4)

const paperCount = (state: AppState): string =>
  readActive(state, ({ deck }, { size, sheet }) => {
    const cards = deck.cards.reduce((count, card) => count + card.copies, 0)
    const sheets = Math.ceil(cards / (sheet.columns * sheet.rows))
    return `${cards} ${cards === 1 ? "card" : "cards"}, ${sheets} ${sheets === 1 ? "sheet" : "sheets"} of paper. Each card is ${millimetres(size.width)} × ${millimetres(size.height)} mm.`
  })

/** The settings of the decks that highlight move names */
const movesView = ({ state, editor, run }: View): TemplateResult | typeof nothing => {
  const { mode: id } = state
  if (id === "delve") return nothing
  const { deck } = state.sessions[id]
  const [label, example] =
    id === "asset"
      ? ["Make move names italic automatically", "Track the Quarry, Carve"]
      : ["Underline move names automatically", "Hack the Mainframe"]
  return html`<br>${checkbox(label, deck.autoMoves, (autoMoves) => run(editor.editMoves(id, { autoMoves })))}
    <label class="f" style="margin-top:10px">Your own move names, separated by commas<input type="text" placeholder=${example} .value=${syncValue(deck.moves)} @input=${(event: Event) => run(editor.editMoves(id, { moves: textOf(event) }))}></label>`
}

const printView = (view: View): TemplateResult => {
  const { state, editor, run } = view
  const { deck } = state.sessions[state.mode]
  return html`<div>
    <h2>Deck and print</h2>
    <div class="two">
      ${selectField(
        "Paper",
        [
          ["A4", "A4"],
          ["Letter", "Letter"],
        ],
        deck.paper,
        (paper) => run(editor.editSettings({ paper: paper === "Letter" ? "Letter" : "A4" })),
      )}
      <label class="f">Word on the back<input type="text" .value=${syncValue(deck.backWord)} @focus=${() => run(editor.showSide("back"))} @blur=${() => run(editor.showSide("front"))} @input=${(event: Event) => run(editor.editSettings({ backWord: textOf(event) }, "back"))}></label>
    </div>
    <div class="btns" style="margin-bottom:8px">
      <button type="button" @click=${() => run(editor.openIcons("back"))}>Choose back icon</button>
      <button type="button" @click=${() => run(editor.showSide(state.side === "back" ? "front" : "back"))}>${state.side === "back" ? "Show the front" : "Show the back"}</button>
    </div>
    ${checkbox("Print card backs (two-sided, flip on the long edge)", deck.backs, (backs) => run(editor.editSettings({ backs })))}<br>
    ${checkbox("Print borders and cut marks on the backs", deck.backBorder, (backBorder) => run(editor.editSettings({ backBorder }, "back")))}<br>
    ${checkbox("Print credits in the sheet margin", deck.credits, (credits) => run(editor.editSettings({ credits })))}
    ${movesView(view)}
    <p class="hint">${paperCount(state)}</p>
  </div>`
}

export const sidePanel = (view: View, preview: Preview<ModeId>): TemplateResult =>
  html`<section id="side" class="panel" aria-label="Preview">${previewView(view, preview)}${iconView(view)}${printView(view)}</section>`
