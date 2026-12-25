/** The list of abilities, which all asset forms share. */
import { type TemplateResult, html } from "lit-html"
import { live } from "lit-html/directives/live.js"
import type { Ability } from "../../domain/Deck.ts"
import { syncValue } from "../directives.ts"
import { isChecked, targetOf, textOf } from "../dom.ts"

/** A button that adds markup at the cursor */
export interface MarkupButton {
  readonly label: TemplateResult | string
  readonly title: string
  /** Puts this mark at both sides of the selected text, or of the example */
  readonly wrap?: readonly [mark: string, example: string]
  /** Starts a new line with this mark */
  readonly line?: readonly [mark: string, example: string]
  /** Adds this text after the selection */
  readonly insert?: string
}

interface AbilitiesProps {
  readonly abilities: ReadonlyArray<Ability>
  readonly buttons: ReadonlyArray<MarkupButton>
  /** A new ability is marked at the start if it is the first one */
  readonly marksFirst: boolean
  readonly edit: (update: (abilities: ReadonlyArray<Ability>) => ReadonlyArray<Ability>) => void
  readonly change: (
    update: (abilities: ReadonlyArray<Ability>) => ReadonlyArray<Ability>,
    focus?: string,
  ) => void
}

const applyMarkup = (field: HTMLTextAreaElement, { wrap, line, insert }: MarkupButton): void => {
  const { selectionStart: start, selectionEnd: end, value } = field
  const selected = value.slice(start, end)
  field.focus()
  if (wrap) {
    const [mark, example] = wrap
    field.setRangeText(`${mark}${selected || example}${mark}`, start, end, "end")
  } else if (line) {
    const [mark, example] = line
    // A mark with an example takes the selected text. A write-in line does not.
    const takesSelection = example !== "" && selected !== ""
    field.setRangeText(
      `\n${mark}${takesSelection ? selected : example}`,
      takesSelection ? start : end,
      end,
      "end",
    )
  } else if (insert !== undefined) {
    field.setRangeText(insert, end, end, "end")
  }
  field.dispatchEvent(new Event("input"))
}

const patch = (index: number, update: Partial<Ability>) => (list: ReadonlyArray<Ability>) =>
  list.map((ability, i) => (i === index ? { ...ability, ...update } : ability))

const moveUp = (index: number) => (list: ReadonlyArray<Ability>) => {
  const ability = list[index]
  return ability === undefined || index === 0
    ? list
    : list.toSpliced(index, 1).toSpliced(index - 1, 0, ability)
}

const useMarkup = (button: MarkupButton) => (event: Event) => {
  const field = targetOf(event, HTMLButtonElement).closest(".ab")?.querySelector("textarea")
  if (field) applyMarkup(field, button)
}

export const abilitiesField = ({
  abilities,
  buttons,
  marksFirst,
  edit,
  change,
}: AbilitiesProps): TemplateResult => {
  const add = () =>
    change(
      (list) => [...list, { on: marksFirst && list.length === 0, text: "" }],
      ".ab:last-of-type textarea",
    )

  return html`<h2>Abilities</h2>
    <div>${abilities.map(
      (ability, i) => html`<div class="ab">
        <div class="btns">
          <label><input type="checkbox" .checked=${live(ability.on)} @change=${(event: Event) => edit(patch(i, { on: isChecked(event) }))}> Marked at the start</label>
          ${buttons.map((button) => html`<button type="button" title=${button.title} @click=${useMarkup(button)}>${button.label}</button>`)}
          <button type="button" aria-label="Move ability up" ?disabled=${i === 0} @click=${() => change(moveUp(i))}>↑</button>
          <button type="button" aria-label="Remove ability" @click=${() => change((list) => list.toSpliced(i, 1))}>✕</button>
        </div>
        <textarea aria-label="Ability ${i + 1}" rows="2" data-grow .value=${syncValue(ability.text)} @input=${(event: Event) => edit(patch(i, { text: textOf(event) }))}></textarea>
      </div>`,
    )}</div>
    <div class="btns"><button type="button" @click=${add}>Add ability</button></div>`
}
