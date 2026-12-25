import { html, nothing } from "lit-html"
import type { AssetTrack } from "../../domain/AssetDeck.ts"
import { listField, numberField, selectField, textField } from "../fields.ts"
import type { Form } from "../View.ts"
import { type MarkupButton, abilitiesField } from "./abilities.ts"

const BUTTONS: ReadonlyArray<MarkupButton> = [
  { label: html`<b>B</b>`, title: "Bold", wrap: ["**", "Name:"] },
  { label: html`<i>I</i>`, title: "Italic", wrap: ["*", "text"] },
  { label: "• Option", title: "Add a bullet option", line: ["- ", "Option"] },
  { label: "○ Option", title: "Add an option with a circle", line: ["o ", "Option"] },
  { label: "Line", title: "Add a write-in line", line: ["Label: ___", ""] },
]

const newTrack = (kind: string): AssetTrack => {
  if (kind === "numbers") return { kind, max: 5, cells: 6 }
  return kind === "options" ? { kind, options: ["Sheathed", "Drawn"] } : null
}

const withoutColon = (label: string): string => label.replace(/:$/, "")

export const assetForm: Form<"asset"> = ({ card, edit, change }) => {
  const { track } = card
  const setTrack = (next: AssetTrack) => edit((current) => ({ ...current, track: next }))
  return html`<div class="two">
      ${textField({ label: "Title", id: "card-title" }, card.title, (title) => edit((current) => ({ ...current, title })))}
      ${textField({ label: "Asset type", list: "types" }, card.type, (type) => edit((current) => ({ ...current, type })))}
    </div>
    ${listField(
      { label: "Write-in fields, separated by commas", placeholder: "Name" },
      card.fields,
      3,
      (fields) => edit((current) => ({ ...current, fields: fields.map(withoutColon) })),
    )}
    ${textField({ label: "Opening line", placeholder: "If you wield a..." }, card.preamble, (preamble) =>
      edit((current) => ({ ...current, preamble })),
    )}
    ${abilitiesField({
      abilities: card.abilities,
      buttons: BUTTONS,
      marksFirst: false,
      edit: (update) => edit((current) => ({ ...current, abilities: update(current.abilities) })),
      change: (update, focus) =>
        change((current) => ({ ...current, abilities: update(current.abilities) }), focus),
    })}
    <p class="hint">**Name:** gives bold and *text* gives italic. Start a line with “- ” or “o ” for an option. Move names become italic automatically.</p>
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
        (kind) => change((current) => ({ ...current, track: newTrack(kind) })),
      )}
      ${
        track?.kind === "numbers"
          ? html`<div class="two">
              ${numberField("Highest value", { value: track.max, min: 1, max: 8 }, (max) =>
                setTrack({ ...track, max, cells: Math.max(track.cells, max + 1) }),
              )}
              ${numberField("Boxes", { value: track.cells, min: 2, max: 9 }, (cells) =>
                setTrack({ ...track, cells, max: Math.min(track.max, cells - 1) }),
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
        ? html`<p class="hint">Boxes above the highest value get a slash, as on the companion cards.</p>`
        : nothing
    }`
}
