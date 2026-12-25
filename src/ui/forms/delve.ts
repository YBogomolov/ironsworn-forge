import { type TemplateResult, html, nothing } from "lit-html"
import { classMap } from "lit-html/directives/class-map.js"
import {
  type DelveCard,
  type Row,
  type Rows,
  type TableName,
  changeKind,
  isDelveKind,
  setOwnRanges,
} from "../../domain/DelveDeck.ts"
import { describeRangeProblem, nextRange, stripRoll } from "../../domain/rollRanges.ts"
import { syncValue } from "../directives.ts"
import { targetOf, textOf } from "../dom.ts"
import { checkbox, selectField, textField } from "../fields.ts"
import type { Form, FormProps } from "../View.ts"

const TABLE_LABELS: Readonly<Record<TableName, { readonly heading: string; readonly row: string }>> = {
  features: { heading: "Features", row: "Feature" },
  dangers: { heading: "Dangers", row: "Danger" },
}

const patchRow = (rows: Rows, index: number, update: Partial<Row>): Rows =>
  rows.map((row, i) => (i === index ? { ...row, ...update } : row))

/** Moves only the text, because each roll range stays in its place. */
const moveTextUp = (rows: Rows, index: number): Rows => {
  const [above, row] = [rows[index - 1], rows[index]]
  return above && row ? patchRow(patchRow(rows, index - 1, { t: row.t }), index, { t: above.t }) : rows
}

/** Enter and the arrow keys go to the next or the previous row. */
const moveFocus = (event: KeyboardEvent): void => {
  const steps = new Map([
    ["Enter", 1],
    ["ArrowDown", 1],
    ["ArrowUp", -1],
  ]).get(event.key)
  if (steps === undefined || event.isComposing) return
  event.preventDefault()
  const input = targetOf(event, HTMLInputElement)
  const inputs = [...(input.closest("#form")?.querySelectorAll<HTMLInputElement>("[data-row-text]") ?? [])]
  inputs[inputs.indexOf(input) + steps]?.focus()
}

const tableView = (
  table: TableName,
  { card, fit, edit, change, inform }: FormProps<"delve">,
): TemplateResult => {
  const { heading, row: rowLabel } = TABLE_LABELS[table]
  const rows = card[table]
  const withRows = (update: (rows: Rows) => Rows) => (current: DelveCard) => ({
    ...current,
    [table]: update(current[table]),
  })

  const pasteList = (index: number) => (event: ClipboardEvent) => {
    const lines = (event.clipboardData?.getData("text") ?? "").split(/\r?\n/).map(stripRoll).filter(Boolean)
    if (lines.length < 2) return // the browser pastes a single line
    event.preventDefault()
    change(withRows((current) => current.map((row, i) => ({ ...row, t: lines[i - index] ?? row.t }))))
    const left = lines.length - (rows.length - index)
    if (left > 0) inform(`${left} ${left === 1 ? "line" : "lines"} of the list did not fit in the table.`)
  }

  const rowView = (row: Row, i: number): TemplateResult => html`
    ${
      card.own
        ? html`<input type="text" aria-label="Roll range ${i + 1}" .value=${syncValue(row.r, (text) => text.trim())} @input=${(
            event: Event,
          ) => {
            const r = textOf(event).trim()
            edit(withRows((current) => patchRow(current, i, { r })))
          }}>`
        : html`<output>${row.r}</output>`
    }
    <input type="text" data-row-text class=${classMap({ long: fit.longRows[table].includes(i) })} aria-label="${rowLabel} ${row.r}" .value=${syncValue(row.t)} @input=${(
      event: Event,
    ) => {
      const t = textOf(event)
      edit(withRows((current) => patchRow(current, i, { t })))
    }} @keydown=${moveFocus} @paste=${pasteList(i)}>
    <button type="button" id="${table}-up-${i}" aria-label="Move the text of row ${i + 1} up" ?disabled=${i === 0} @click=${() =>
      change(
        withRows((current) => moveTextUp(current, i)),
        `#${table}-up-${i - 1}`,
      )}>↑</button>
    ${
      card.own
        ? html`<button type="button" aria-label="Remove row ${i + 1}" @click=${() => change(withRows((current) => current.toSpliced(i, 1)))}>✕</button>`
        : nothing
    }`

  return html`<h2>${heading}</h2>
    <div class="tab ${card.own ? "own" : ""}">${rows.map(rowView)}</div>
    <p class="warn" role="status">${card.own ? describeRangeProblem(card, table) : ""}</p>
    ${
      card.own
        ? html`<div class="btns" style="margin-top:7px"><button type="button" @click=${() =>
            change((current) => ({
              ...current,
              [table]: [...current[table], { r: nextRange(current, table), t: "" }],
            }))}>Add row</button></div>`
        : nothing
    }`
}

export const delveForm: Form<"delve"> = (props) => {
  const { card, edit, change } = props
  const isTheme = card.kind === "Theme"
  return html`<div class="two">
      ${textField(
        {
          label: "Title",
          id: "card-title",
          placeholder: isTheme ? "An adjective: Haunted" : "A place: Sea cave",
        },
        card.title,
        (title) => edit((current) => ({ ...current, title })),
      )}
      <div class="two">
        ${selectField(
          "Card kind",
          [
            ["Domain", "Domain"],
            ["Theme", "Theme"],
          ],
          card.kind,
          (kind) => change((current) => (isDelveKind(kind) ? changeKind(current, kind) : current)),
        )}
        ${textField({ label: "Header label", placeholder: card.kind }, card.label, (label) =>
          edit((current) => ({ ...current, label })),
        )}
      </div>
    </div>
    ${textField(
      {
        label: "Description",
        placeholder: isTheme ? "Restless spirits are bound to this place." : "A place of stone and darkness.",
      },
      card.tagline,
      (tagline) => edit((current) => ({ ...current, tagline })),
    )}
    ${tableView("features", props)} ${tableView("dangers", props)}
    <p class="hint" style="margin-top:14px">Paste a list into a row to fill the rows below it. Roll numbers at the start of a line are removed. The first rows have the best chance to occur.</p>
    <div style="margin-top:10px">${checkbox("Use my own roll ranges and number of rows", card.own, (own) => change((current) => setOwnRanges(current, own)))}</div>`
}
