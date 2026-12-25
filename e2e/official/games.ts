/** The official card sheets that the tests use */
import type { Emphasis, Grid } from "./pdfCards.ts"

export interface OfficialGame {
  /** The address of the mode, and the name of the reference file */
  readonly hash: "assets" | "delve" | "starforged" | "sundered-isles"
  /** The name of the official PDF file */
  readonly file: string
  readonly grid: Grid
  readonly cardCount: number
  /** The styles that mark words on these cards */
  readonly emphasis: ReadonlyArray<Emphasis>
  /** A deck file with one card that does not print, because a deck always has a card */
  readonly emptyDeck: Readonly<Record<string, unknown>>
}

const ASSET_GRID: Grid = { width: 180, height: 252, columns: 3, rows: 3, gap: 0 }

const NO_ASSET = [{ abilities: [], copies: 0 }]

export const GAMES: ReadonlyArray<OfficialGame> = [
  {
    hash: "assets",
    file: "Ironsworn-Assets-Printable.pdf",
    grid: ASSET_GRID,
    cardCount: 78,
    emphasis: ["bold", "italic"],
    emptyDeck: { cards: NO_ASSET },
  },
  {
    hash: "delve",
    file: "Ironsworn Delve Cards A4.pdf",
    grid: { width: 198, height: 342, columns: 2, rows: 2, gap: 10 },
    cardCount: 20,
    emphasis: [],
    emptyDeck: { cards: [{ features: [], copies: 0 }] },
  },
  {
    hash: "starforged",
    file: "Ironsworn-Starforged-Assets-Sheets.pdf",
    grid: ASSET_GRID,
    cardCount: 87,
    emphasis: ["underline"],
    emptyDeck: { game: "starforged", cards: NO_ASSET },
  },
  {
    hash: "sundered-isles",
    file: "sundered-isles-assets-sheets.pdf",
    grid: ASSET_GRID,
    cardCount: 61,
    emphasis: ["underline"],
    emptyDeck: { game: "sundered-isles", cards: NO_ASSET },
  },
]
