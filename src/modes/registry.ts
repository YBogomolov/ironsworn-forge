import type { DeckFormat } from "../domain/deckFile.ts"
import type { Mode, ModeId } from "./Mode.ts"
import { assetMode } from "./asset.ts"
import { delveMode } from "./delve.ts"
import { islesMode, starforgedMode } from "./star.ts"

export const MODES: { readonly [K in ModeId]: Mode<K> } = {
  asset: assetMode,
  delve: delveMode,
  starforged: starforgedMode,
  isles: islesMode,
}

/** In the order of the tabs */
export const MODE_IDS: ReadonlyArray<ModeId> = ["asset", "delve", "starforged", "isles"]
export const DEFAULT_MODE: ModeId = "asset"

export const isModeId = (value: unknown): value is ModeId => MODE_IDS.some((id) => id === value)

export const modeOfHash = (hash: string): ModeId | undefined =>
  MODE_IDS.find((id) => `#${MODES[id].hash}` === hash)

/** The mode that opens a deck file, or undefined if the file has no sign of its format */
export const modeOfFormat = (format: DeckFormat): ModeId | undefined => {
  switch (format) {
    case "ironsworn":
      return "asset"
    case "delve":
      return "delve"
    case "starforged":
      return "starforged"
    case "sundered-isles":
      return "isles"
    case "unknown":
      return undefined
  }
}
