import { Schema } from "effect"
import { SWORD } from "./builtInIcons.ts"
import { cardFields, settingFields } from "./Deck.ts"
import { libraryIcon } from "./Icon.ts"
import { lenient, text, toList, toRecord, toText } from "./lenient.ts"

/** A Delve site joins one theme and one domain. The theme owns the low rolls, and the domain owns the high rolls. */
export const DelveKind = Schema.Literals(["Theme", "Domain"])
export type DelveKind = typeof DelveKind.Type
export const isDelveKind = Schema.is(DelveKind)

export const TABLES = ["features", "dangers"] as const
export type TableName = (typeof TABLES)[number]

export const Row = Schema.Struct({
  /** Roll range, for example "21-43" */
  r: Schema.String,
  t: Schema.String,
})
export type Row = typeof Row.Type
export type Rows = ReadonlyArray<Row>

interface TableSpec {
  readonly from: number
  readonly to: number
  readonly ranges: ReadonlyArray<string>
}

export const TABLE_SPECS: Readonly<Record<DelveKind, Readonly<Record<TableName, TableSpec>>>> = {
  Theme: {
    features: { from: 1, to: 20, ranges: ["1-4", "5-8", "9-12", "13-16", "17-20"] },
    dangers: {
      from: 1,
      to: 30,
      ranges: "1-5 6-10 11-12 13-14 15-16 17-18 19-20 21-22 23-24 25-26 27-28 29-30".split(" "),
    },
  },
  Domain: {
    features: {
      from: 21,
      to: 100,
      ranges: "21-43 44-56 57-64 65-68 69-72 73-76 77-80 81-84 85-88 89-98 99 00".split(" "),
    },
    dangers: { from: 31, to: 45, ranges: ["31-33", "34-36", "37-39", "40-42", "43-45"] },
  },
}

/** All official domains end their features with these rows. */
export const LAST_FEATURES: ReadonlyArray<string> = [
  "Something unusual or unexpected",
  "You transition into a new theme",
  "You transition into a new domain",
]

export const standardRows = (kind: DelveKind, table: TableName, texts: ReadonlyArray<string> = []): Rows => {
  const { ranges } = TABLE_SPECS[kind][table]
  const last = kind === "Domain" && table === "features" ? LAST_FEATURES : []
  const firstOfLast = ranges.length - last.length
  return ranges.map((r, index) => ({ r, t: texts[index] ?? last[index - firstOfLast] ?? "" }))
}

const toRows = (kind: DelveKind, table: TableName, input: unknown): Rows =>
  toList(input, (item, index) => {
    if (typeof item === "string") return { r: TABLE_SPECS[kind][table].ranges[index] ?? "", t: item }
    const row = toRecord(item)
    return { r: toText(row["r"]), t: toText(row["t"]) }
  })

export const DelveCardFields = Schema.Struct({
  kind: DelveKind,
  /** Replaces the kind in the header, if it is not empty */
  label: text(),
  title: text(),
  tagline: text(),
  features: Schema.Array(Row),
  dangers: Schema.Array(Row),
  /** The user changes the roll ranges and the number of rows */
  own: Schema.Boolean,
  ...cardFields,
})

export const DelveCard = lenient(DelveCardFields, (input) => {
  const card = toRecord(input)
  const kind: DelveKind = card["kind"] === "Theme" ? "Theme" : "Domain"
  return {
    ...card,
    kind,
    features: toRows(kind, "features", card["features"]),
    dangers: toRows(kind, "dangers", card["dangers"]),
    own: Boolean(card["own"]),
  }
})
export type DelveCard = typeof DelveCard.Type

export const blankDelve = (kind: DelveKind): DelveCard => ({
  kind,
  label: "",
  title: kind === "Theme" ? "Unnamed" : "New domain",
  tagline: "",
  features: standardRows(kind, "features"),
  dangers: standardRows(kind, "dangers"),
  own: false,
  icon: libraryIcon(),
  copies: 1,
  official: false,
})

export const headerOf = (card: DelveCard): string => card.label.trim() || card.kind

export const DelveDeck = Schema.Struct({
  ...settingFields({ name: "Delve", backWord: "Delve", backIcon: SWORD, backs: false }),
  cards: lenient(Schema.Array(DelveCard), (input) => toList(input, (item) => item)),
})
export type DelveDeck = typeof DelveDeck.Type

/** Keeps the texts that fit in the tables of the other kind. The last rows of a domain are not kept. */
export const changeKind = (card: DelveCard, kind: DelveKind): DelveCard => {
  if (kind === card.kind) return card
  const convert = (table: TableName): Rows => {
    const isDomainFeature = (of: DelveKind) => of === "Domain" && table === "features"
    const texts = card[table]
      .map((row) => row.t)
      .filter((rowText) => !(isDomainFeature(card.kind) && LAST_FEATURES.includes(rowText)))
    const room = TABLE_SPECS[kind][table].ranges.length - (isDomainFeature(kind) ? LAST_FEATURES.length : 0)
    return standardRows(kind, table, texts.slice(0, room))
  }
  return { ...card, kind, own: false, features: convert("features"), dangers: convert("dangers") }
}

export const setOwnRanges = (card: DelveCard, own: boolean): DelveCard => {
  if (own) return { ...card, own }
  const reset = (table: TableName): Rows =>
    TABLE_SPECS[card.kind][table].ranges.map((r, index) => ({ r, t: card[table][index]?.t ?? "" }))
  return { ...card, own, features: reset("features"), dangers: reset("dangers") }
}
