/** Small helpers to read DOM events. */

export const targetOf = <E extends Element>(event: Event, type: new () => E): E => {
  const target = event.currentTarget
  if (!(target instanceof type)) throw new TypeError(`The event does not come from ${type.name}`)
  return target
}

export const textOf = (event: Event): string => {
  const target = event.currentTarget
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  ) {
    return target.value
  }
  throw new TypeError("The event does not come from a form field")
}

export const isChecked = (event: Event): boolean => targetOf(event, HTMLInputElement).checked

/** Takes the files of a file input, and clears it so that the same file can be selected again. */
export const takeFiles = (event: Event): ReadonlyArray<File> => {
  const input = targetOf(event, HTMLInputElement)
  const files = [...(input.files ?? [])]
  input.value = ""
  return files
}

export const clickOn = (selector: string) => (): void =>
  document.querySelector<HTMLElement>(selector)?.click()

/** On a touch screen, the focus on a text field opens the keyboard, and the keyboard hides half of a dialog. */
export const hasTouchScreen = (): boolean => window.matchMedia("(pointer: coarse)").matches
