import type { AssetCard, AssetDeck } from "../domain/AssetDeck.ts"
import type { CreditTexts } from "../domain/credits.ts"
import type { DelveCard, DelveDeck } from "../domain/DelveDeck.ts"
import type { StarCard, StarDeck } from "../domain/StarDeck.ts"
import type { RenderContext, RenderedCard, TextFit } from "../render/RenderedCard.ts"
import type { DelveFit } from "../render/delveCard.ts"
import type { FontName } from "../services/Fonts.ts"

/** The data types of each mode. The keys are also the ids in the browser storage and in the styles. */
export interface ModeTypes {
  readonly asset: { readonly card: AssetCard; readonly deck: AssetDeck; readonly fit: TextFit }
  readonly delve: { readonly card: DelveCard; readonly deck: DelveDeck; readonly fit: DelveFit }
  readonly starforged: { readonly card: StarCard; readonly deck: StarDeck; readonly fit: TextFit }
  readonly isles: { readonly card: StarCard; readonly deck: StarDeck; readonly fit: TextFit }
}
export type ModeId = keyof ModeTypes
export type CardOf<K extends ModeId> = ModeTypes[K]["card"]
export type FitOf<K extends ModeId> = ModeTypes[K]["fit"]
/** A deck of the mode K. The intersection lets generic code use the cards. */
export type DeckIn<K extends ModeId> = ModeTypes[K]["deck"] & { readonly cards: ReadonlyArray<CardOf<K>> }

export interface SheetLayout {
  readonly columns: number
  readonly rows: number
  /** Space between two cards, in points */
  readonly gap: number
  /** The paths of the cut marks, for a page size and the position of the first card */
  readonly cutMarks: (page: PageSize, left: number, top: number) => ReadonlyArray<string>
  readonly markStyle: { readonly stroke: string; readonly width: number; readonly dashes: string }
  /** The distance of the credits from the bottom of the page. The default is in the styles. */
  readonly creditBottom?: Readonly<Record<"A4" | "Letter", string>>
}

export interface PageSize {
  readonly width: number
  readonly height: number
}

export interface Template<Card> {
  readonly title: string
  readonly subtitle: string
  /** The heading in the list, if a mode has the official cards of more than one game */
  readonly group?: string
  readonly card: Card
}

/** One card format: its data, its drawing and the texts that the editor shows for it. */
export interface ModeDefinition<Id extends ModeId, Card, Deck, Fit> {
  readonly id: Id
  /** The address of the mode, after "#" */
  readonly hash: string
  readonly name: string
  readonly storageKey: string
  readonly startDeck: Deck
  /** Reads a deck file. Any object with a list of cards is valid. The list can be empty. */
  readonly decode: (file: unknown) => Deck
  readonly encode: (deck: Deck) => unknown
  readonly blank: () => Card
  /** The buttons that add a card. `current` is the selected card. */
  readonly newCards: ReadonlyArray<{ readonly label: string; readonly make: (current: Card) => Card }>
  /** Joins the settings of an appended deck that its cards need. */
  readonly mergeSettings: (deck: Deck, appended: Deck) => Deck

  readonly subtitle: (card: Card) => string
  readonly render: (card: Card, deck: Deck, context: RenderContext) => RenderedCard<Fit>
  readonly renderBack: (card: Card, deck: Deck, context: RenderContext) => HTMLElement
  readonly fits: (fit: Fit) => boolean
  readonly describeFit: (fit: Fit) => string

  /** Card size in points, and the enlargement of the preview */
  readonly size: PageSize
  readonly zoom: number
  readonly sheet: SheetLayout
  readonly fonts: ReadonlyArray<FontName>
  readonly templates: ReadonlyArray<Template<Card>>
  readonly templateHint: string
  /** Suggestions for the type of an asset */
  readonly types: ReadonlyArray<string>
  readonly iconHint: string
  readonly iconSubjects: ReadonlyArray<string>
  readonly credits: CreditTexts<Card>
}

export type Mode<K extends ModeId> = ModeDefinition<K, CardOf<K>, DeckIn<K>, FitOf<K>>
