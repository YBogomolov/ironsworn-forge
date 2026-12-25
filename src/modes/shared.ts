import type { MoveSettings } from "../domain/Deck.ts"
import { joinMoveNames } from "../domain/moves.ts"
import type { SheetLayout } from "./Mode.ts"

/** The size of the asset cards of all games: 63.5 x 88.9 mm */
export const ASSET_SIZE = { width: 180, height: 252 }

/** Nine asset cards without space between them. The cut marks are only in the margins. */
export const ASSET_SHEET: SheetLayout = {
  columns: 3,
  rows: 3,
  gap: 0,
  cutMarks: ({ width, height }, left, top) =>
    [0, 1, 2, 3].flatMap((i) => {
      const x = left + ASSET_SIZE.width * i
      const y = top + ASSET_SIZE.height * i
      return [
        `M${x} 0L${x} ${top}`,
        `M${x} ${height - top}L${x} ${height}`,
        `M0 ${y}L${left} ${y}`,
        `M${width - left} ${y}L${width} ${y}`,
      ]
    }),
  markStyle: { stroke: "#636466", width: 0.7, dashes: "2.1 1.4" },
  creditBottom: { A4: "18pt", Letter: "5pt" },
}

/** The appended cards can need the move names of their own deck. */
export const mergeMoves = <Deck extends MoveSettings>(deck: Deck, appended: MoveSettings): Deck => ({
  ...deck,
  moves: joinMoveNames(deck.moves, appended.moves),
})
