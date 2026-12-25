import { curlyQuotes } from "./richText.ts"

/** The moves of Ironsworn. The text of the cards sets them in italic. */
export const IRONSWORN_MOVES: ReadonlyArray<string> = [
  "Face Danger",
  "Secure an Advantage",
  "Gather Information",
  "Heal",
  "Resupply",
  "Make Camp",
  "Undertake a Journey",
  "Reach Your Destination",
  "Compel",
  "Sojourn",
  "Draw the Circle",
  "Forge a Bond",
  "Test Your Bond",
  "Aid Your Ally",
  "Write Your Epilogue",
  "Enter the Fray",
  "Strike",
  "Clash",
  "Turn the Tide",
  "End the Fight",
  "Battle",
  "Companion Endure Harm",
  "Endure Harm",
  "Face Death",
  "Endure Stress",
  "Face Desolation",
  "Out of Supply",
  "Face a Setback",
  "Swear an Iron Vow",
  "Reach a Milestone",
  "Fulfill Your Vow",
  "Forsake Your Vow",
  "Advance",
  "Pay the Price",
  "Ask the Oracle",
  "Check Your Gear",
]

/** The moves of the Starforged playkit. The text of the cards underlines them. */
export const STARFORGED_MOVES: ReadonlyArray<string> = [
  // session
  "Begin a Session",
  "Set a Flag",
  "Change Your Fate",
  "Take a Break",
  "End a Session",
  // adventure and quest
  "Face Danger",
  "Secure an Advantage",
  "Gather Information",
  "Compel",
  "Aid Your Ally",
  "Check Your Gear",
  "Swear an Iron Vow",
  "Reach a Milestone",
  "Fulfill Your Vow",
  "Forsake Your Vow",
  // connection and exploration
  "Make a Connection",
  "Develop Your Relationship",
  "Test Your Relationship",
  "Forge a Bond",
  "Undertake an Expedition",
  "Explore a Waypoint",
  "Make a Discovery",
  "Confront Chaos",
  "Finish an Expedition",
  "Set a Course",
  // combat
  "Enter the Fray",
  "Gain Ground",
  "React Under Fire",
  "Strike",
  "Clash",
  "Take Decisive Action",
  "Face Defeat",
  "Battle",
  // suffer, threshold and recover
  "Lose Momentum",
  "Endure Harm",
  "Endure Stress",
  "Companion Takes a Hit",
  "Sacrifice Resources",
  "Withstand Damage",
  "Face Death",
  "Face Desolation",
  "Overcome Destruction",
  "Sojourn",
  "Heal",
  "Hearten",
  "Resupply",
  "Repair",
  // legacy and fate
  "Earn Experience",
  "Advance",
  "Continue a Legacy",
  "Ask the Oracle",
  "Pay the Price",
]

const splitNames = (names: string): ReadonlyArray<string> =>
  names
    .split(/[\n,]/)
    .map((name) => name.trim())
    .filter(Boolean)

const alternatives = (names: ReadonlyArray<string>): string =>
  names.map((name) => name.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)).join("|")

/**
 * Finds the move names in a text. A name of one word counts only after a lower-case word or a comma, so that
 * "Strike" at the start of a sentence stays plain. Longer names win over the names that they contain.
 */
export const moveMatcher = (names: ReadonlyArray<string>, ownNames: string): RegExp => {
  const all = [...names, ...splitNames(ownNames).map(curlyQuotes)].toSorted((a, b) => b.length - a.length)
  const phrases = all.filter((name) => /\s/.test(name))
  const words = all.filter((name) => !/\s/.test(name))
  return new RegExp(
    String.raw`\b(?:${alternatives(phrases)})\b|(?<=[a-z,)*] )(?:${alternatives(words)})\b(?! [A-Z])`,
    "g",
  )
}

export const joinMoveNames = (first: string, second: string): string =>
  [...new Set([first, second].flatMap(splitNames))].join(", ")
