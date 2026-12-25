import { noChange } from "lit-html"
import {
  Directive,
  type DirectiveParameters,
  type ElementPart,
  PartType,
  type PropertyPart,
  directive,
} from "lit-html/directive.js"

type Field = HTMLInputElement | HTMLTextAreaElement
const isField = (element: unknown): element is Field =>
  element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement

/**
 * Keeps the text of a field equal to the state, but never touches a text that means the same. The user can thus type
 * "Name, " in a list field: the state has only "Name", and the comma and the cursor stay.
 */
class SyncValue extends Directive {
  render(_value: string, _normalise?: (text: string) => string): unknown {
    return noChange
  }

  override update(part: PropertyPart | ElementPart, [value, normalise]: DirectiveParameters<this>): unknown {
    const { element } = part
    if (part.type !== PartType.PROPERTY || !isField(element))
      throw new TypeError("Use syncValue on .value of a field")
    const current = normalise ? normalise(element.value) : element.value
    if (current !== value) element.value = value
    return noChange
  }
}

export const syncValue = directive(SyncValue)
