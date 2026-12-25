/** The form fields that the panels share. */
import { type TemplateResult, html, nothing } from "lit-html"
import { live } from "lit-html/directives/live.js"
import { clamp } from "../domain/lenient.ts"
import { splitList } from "../domain/richText.ts"
import { syncValue } from "./directives.ts"
import { isChecked, textOf } from "./dom.ts"

interface FieldOptions {
  readonly label: string
  readonly id?: string
  readonly placeholder?: string
  readonly list?: string
}

export const textField = (
  { label, id, placeholder, list }: FieldOptions,
  value: string,
  onInput: (value: string) => void,
): TemplateResult =>
  html`<label class="f">${label}<input type="text" id=${id ?? nothing} list=${list ?? nothing} placeholder=${placeholder ?? nothing} .value=${syncValue(value)} @input=${(event: Event) => onInput(textOf(event))}></label>`

/** A comma-separated list with a maximum length */
export const listField = (
  { label, id, placeholder, list }: FieldOptions,
  values: ReadonlyArray<string>,
  max: number,
  onInput: (values: ReadonlyArray<string>) => void,
): TemplateResult => {
  const parse = (text: string) => splitList(text).slice(0, max)
  const normalise = (text: string) => parse(text).join(", ")
  return html`<label class="f">${label}<input type="text" id=${id ?? nothing} list=${list ?? nothing} placeholder=${placeholder ?? nothing} .value=${syncValue(values.join(", "), normalise)} @input=${(event: Event) => onInput(parse(textOf(event)))}></label>`
}

/** Reads a whole number from a field. A text that is not a number gives the minimum. */
export const parseWhole = (text: string, min: number, max: number): number => {
  const value = Math.round(Number(text))
  return clamp(Number.isFinite(value) ? value : min, min, max)
}

export const numberField = (
  label: string,
  { value, min, max }: { readonly value: number; readonly min: number; readonly max: number },
  onInput: (value: number) => void,
): TemplateResult => {
  const parse = (text: string) => parseWhole(text, min, max)
  return html`<label class="f">${label}<input type="number" min=${min} max=${max} .value=${syncValue(String(value), (text) => String(parse(text)))} @input=${(event: Event) => onInput(parse(textOf(event)))}></label>`
}

export type Choice = readonly [value: string, label: string]

export const selectField = (
  label: string,
  choices: ReadonlyArray<Choice>,
  value: string,
  onChange: (value: string) => void,
): TemplateResult =>
  html`<label class="f">${label}<select @change=${(event: Event) => onChange(textOf(event))}>${choices.map(
    ([choice, text]) => html`<option value=${choice} .selected=${live(choice === value)}>${text}</option>`,
  )}</select></label>`

export const checkbox = (
  label: string,
  checked: boolean,
  onChange: (checked: boolean) => void,
): TemplateResult =>
  html`<label><input type="checkbox" .checked=${live(checked)} @change=${(event: Event) => onChange(isChecked(event))}> ${label}</label>`
