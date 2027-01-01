import { html, nothing } from "lit-html"
import {
  type Ink,
  STAR_GAME_NAMES,
  type StarGame,
  type StarTrack,
  isInk,
  isOwnColour,
  isStarGame,
} from "../../domain/StarDeck.ts"
import { TINTS, tintOf } from "../../render/star/style.ts"
import { syncValue } from "../directives.ts"
import { textOf } from "../dom.ts"
import { type Choice, listField, numberField, selectField, textField } from "../fields.ts"
import type { FormProps } from "../View.ts"
import { type MarkupButton, abilitiesField } from "./abilities.ts"

const BUTTONS: ReadonlyArray<MarkupButton> = [
  { label: html`<u>U</u>`, title: "Underline, for a move name", wrap: ["_", "Move"] },
  { label: html`<i>I</i>`, title: "Italic", wrap: ["*", "text"] },
  { label: html`<b>B</b>`, title: "Bold", wrap: ["**", "text"] },
  { label: "✶ Option", title: "Add an option", line: ["- ", "Option"] },
  { label: "Line", title: "Add a write-in line", line: ["Name: ___", ""] },
  { label: "Clock", title: "Add a clock at the cursor", insert: "[clock 4] " },
  { label: "Box", title: "Add a tally box at the cursor", insert: "[box] " },
]

const INK_CHOICES: ReadonlyArray<readonly [Ink, string]> = [
  ["outline", "White with an outline"],
  ["dark", "Dark"],
  ["white", "White"],
]
const OWN_COLOUR = "own"
const COLOUR_CHOICES: ReadonlyArray<Choice> = [
  ["", "Automatic, from the type"],
  ...Object.entries(TINTS).map(([name, { label }]): Choice => [name, label]),
  [OWN_COLOUR, "Your own colour"],
]

const newTrack = (kind: string, type: string): StarTrack => {
  if (kind === "options") return { kind, options: ["Fine", "Fair", "Foul"] }
  if (kind !== "numbers") return null
  if (/companion/i.test(type)) return { kind, max: 4, spare: 0, conditions: ["Out of action"] }
  return { kind, max: 5, spare: 0, conditions: /vehicle/i.test(type) ? ["Battered"] : [] }
}

const withoutColon = (label: string): string => label.replace(/:$/, "")

const DESIGN_CHOICES: ReadonlyArray<Choice> = Object.entries(STAR_GAME_NAMES)

/** `game` is the game of the deck. A card without its own design has the design of this game. */
export const starForm =
  (game: StarGame) =>
  ({ card, edit, change }: FormProps<"starforged"> | FormProps<"isles">) => {
    const { track } = card
    const hasOwnColour = isOwnColour(card.colour)
    const setTrack = (next: StarTrack) => edit((current) => ({ ...current, track: next }))
    return html`<div class="two">
      ${textField({ label: "Title", id: "card-title" }, card.title, (title) => edit((current) => ({ ...current, title })))}
      ${textField({ label: "Asset type", list: "types" }, card.type, (type) => edit((current) => ({ ...current, type })))}
    </div>
    <div class="two">
      ${selectField("Design", DESIGN_CHOICES, card.design || game, (choice) =>
        change((current) => ({ ...current, design: isStarGame(choice) && choice !== game ? choice : "" })),
      )}
      ${selectField("Colour", COLOUR_CHOICES, hasOwnColour ? OWN_COLOUR : card.colour, (choice) =>
        change((current) => ({ ...current, colour: choice === OWN_COLOUR ? tintOf(current).type : choice })),
      )}
    </div>
    <div class="two">
      ${selectField("Icon drawing", INK_CHOICES, card.ink, (ink) =>
        change((current) => ({ ...current, ink: isInk(ink) ? ink : current.ink })),
      )}
    ${
      hasOwnColour
        ? html`<label class="f">Your own colour<input type="color" .value=${syncValue(card.colour.toLowerCase())} @input=${(
            event: Event,
          ) => {
            const colour = textOf(event)
            edit((current) => ({ ...current, colour }))
          }}></label>`
        : nothing
    }
    </div>
    ${listField(
      { label: "Write-in fields, separated by commas", placeholder: "Name" },
      card.fields,
      3,
      (fields) => edit((current) => ({ ...current, fields: fields.map(withoutColon) })),
    )}
    <label class="f">Opening text<textarea rows="1" data-grow placeholder="If you wield a..." .value=${syncValue(card.preamble)} @input=${(
      event: Event,
    ) => {
      const preamble = textOf(event)
      edit((current) => ({ ...current, preamble }))
    }}></textarea></label>
    ${abilitiesField({
      abilities: card.abilities,
      buttons: BUTTONS,
      marksFirst: true,
      edit: (update) => edit((current) => ({ ...current, abilities: update(current.abilities) })),
      change: (update, focus) =>
        change((current) => ({ ...current, abilities: update(current.abilities) }), focus),
    })}
    <p class="hint">_Text_ gives an underline, *text* gives italic and **text** gives bold. Start a line with “- ” for an option. “o Heavy | 5 integrity” gives a coloured choice row. “[clock 6]” gives a clock with 6 segments, and the text flows around it. “Name: ___ [ ]” gives a write-in line with a box. Move names get an underline automatically.</p>
    <h2>Track</h2>
    <div class="two">
      ${selectField(
        "Kind",
        [
          ["", "None"],
          ["numbers", "Numbers"],
          ["options", "Named states"],
        ],
        track?.kind ?? "",
        (kind) => change((current) => ({ ...current, track: newTrack(kind, current.type) })),
      )}
      ${
        track?.kind === "numbers"
          ? html`<div class="two">
              ${numberField("Highest value", { value: track.max, min: 1, max: 8 }, (max) =>
                setTrack({ ...track, max, spare: Math.min(track.spare, max) }),
              )}
              ${numberField("Grey boxes", { value: track.spare, min: 0, max: track.max }, (spare) =>
                setTrack({ ...track, spare }),
              )}
            </div>`
          : nothing
      }
      ${
        track?.kind === "options"
          ? listField({ label: "States, separated by commas" }, track.options, 4, (options) =>
              setTrack({ kind: "options", options }),
            )
          : nothing
      }
    </div>
    ${
      track?.kind === "numbers"
        ? html`${listField(
            { label: "Conditions, separated by commas", placeholder: "Battered, Cursed", list: "conditions" },
            track.conditions,
            2,
            (conditions) => setTrack({ ...track, conditions }),
          )}<datalist id="conditions"><option>Out of action</option><option>Battered</option><option>Battered, Cursed</option></datalist>
            <p class="hint">Grey boxes are for values that a later ability unlocks. A track can have two conditions.</p>`
        : nothing
    }`
  }
