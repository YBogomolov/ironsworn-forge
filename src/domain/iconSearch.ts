export interface IndexedIcon {
  readonly author: string
  readonly name: string
}

export const refOf = ({ author, name }: IndexedIcon): string => `${author}/${name}`

export const searchWords = (query: string): ReadonlyArray<string> =>
  query
    .toLowerCase()
    .split(/[\s-]+/)
    .filter(Boolean)

/** A lower rank is a better match: complete words, then starts of words, then other parts, then the author. */
const rank = (name: string, words: ReadonlyArray<string>): number => {
  const parts = name.split("-")
  if (words.every((word) => parts.includes(word))) return parts.length
  if (words.every((word) => parts.some((part) => part.startsWith(word)))) return 20 + parts.length
  return words.every((word) => name.includes(word)) ? 40 : 60
}

/** Each word must occur in the name or in the author. */
export const searchIcons = (index: ReadonlyArray<IndexedIcon>, query: string): ReadonlyArray<IndexedIcon> => {
  const words = searchWords(query)
  if (words.length === 0) return []
  return index
    .filter(({ author, name }) => words.every((word) => name.includes(word) || author.includes(word)))
    .map((icon) => ({ icon, rank: rank(icon.name, words) }))
    .toSorted((a, b) => a.rank - b.rank || (a.icon.name < b.icon.name ? -1 : 1))
    .map(({ icon }) => icon)
}
