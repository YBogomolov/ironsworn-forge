import type { OwnIcon } from "../domain/Icon.ts"
import type { IndexedIcon } from "../domain/iconSearch.ts"
import type { DeckIn, Mode, ModeId } from "../modes/Mode.ts"
import { MODES } from "../modes/registry.ts"
import type { FontName } from "../services/Fonts.ts"
import type { Shapes } from "../services/IconLibrary.ts"
import { type Session, chosenDeck } from "./Session.ts"

export type Sessions = { readonly [K in ModeId]: Session<K> }

/** A message below the preview. It replaces the description of the fit until the next change. */
export interface Notice {
  readonly text: string
  readonly isProblem: boolean
}

export type IconTarget = "card" | "back"

export interface IconDialog {
  readonly kind: "icons"
  readonly target: IconTarget
  /** The text in the search field */
  readonly query: string
  /** The query of the visible result. It follows the search field after a short time. */
  readonly applied: string
  /** The selected tags. The visible icons have all of them. */
  readonly tags: ReadonlyArray<string>
  /** On a small screen, the list of tags takes the place of the icons. */
  readonly showsTags: boolean
  readonly status: "ready" | "loading" | "failed"
  readonly message: string
}
export interface TemplateDialog {
  readonly kind: "templates"
  readonly query: string
  /** The index of the card that the user points to. The preview shows it. */
  readonly shown: number | null
}
export type Dialog = IconDialog | TemplateDialog | { readonly kind: "none" }

export interface AppState {
  readonly mode: ModeId
  readonly sessions: Sessions
  readonly side: "front" | "back"
  readonly notice: Notice | null
  readonly dialog: Dialog
  /** The element that gets the focus after the next render. Each request is a new object. */
  readonly focus: { readonly selector: string; readonly select: boolean } | null

  readonly shapes: Shapes
  readonly iconIndex: ReadonlyArray<IndexedIcon>
  readonly ownIcons: ReadonlyArray<OwnIcon>

  readonly missingFonts: ReadonlyArray<FontName>
  readonly rejectedFontFiles: ReadonlyArray<string>
  /** Changes when a font arrives, because the cards then need a new layout */
  readonly fontRevision: number
}

export const NO_DIALOG: Dialog = { kind: "none" }

export const info = (text: string): Notice => ({ text, isProblem: false })
export const problem = (text: string): Notice => ({ text, isProblem: true })

export const updateSession = <K extends ModeId>(
  state: AppState,
  id: K,
  update: (session: Session<K>, mode: Mode<K>) => Session<K>,
): AppState => ({ ...state, sessions: { ...state.sessions, [id]: update(state.sessions[id], MODES[id]) } })

/** Reads the active session together with its mode, so that the types of the two agree. */
export const readActive = <A>(
  state: AppState,
  read: <K extends ModeId>(session: Session<K>, mode: Mode<K>) => A,
): A => {
  const readIn = <K extends ModeId>(id: K) => read(state.sessions[id], MODES[id])
  return readIn(state.mode)
}

export const updateActive = (
  state: AppState,
  update: <K extends ModeId>(session: Session<K>, mode: Mode<K>) => Session<K>,
): AppState => updateSession(state, state.mode, update)

/** The cards that a command prints or saves */
export type CardRange = "all" | "chosen"

/** Gives the deck with the cards of the range, and a name for its file. */
export const readRange = <A>(
  state: AppState,
  range: CardRange,
  read: <K extends ModeId>(deck: DeckIn<K>, mode: Mode<K>, name: string) => A,
): A =>
  readActive(state, (session, mode) => {
    const deck = range === "chosen" ? chosenDeck(session) : session.deck
    const name = deck.name || mode.name
    if (range === "all") return read(deck, mode, name)
    const [card] = deck.cards
    // The other name prevents that the file replaces the file of the full deck.
    const part = deck.cards.length === 1 && card?.title ? card.title : `${deck.cards.length} cards`
    return read(deck, mode, `${name} - ${part}`)
  })
