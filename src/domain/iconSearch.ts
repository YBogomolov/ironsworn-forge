import { relatedTags } from "./iconSynonyms.ts"

export interface IndexedIcon {
  readonly author: string
  readonly name: string
  /** The names of its tags on game-icons.net. A new icon has no tags until the app gets a new copy of them. */
  readonly tags: ReadonlyArray<string>
}

export interface IconFilter {
  readonly query: string
  /** An icon must have all of these tags. */
  readonly tags: ReadonlyArray<string>
}

export interface IconResults {
  /** The icons with the words in their name or author, best match first */
  readonly named: ReadonlyArray<IndexedIcon>
  /** Other icons with a tag that agrees with the words */
  readonly related: ReadonlyArray<IndexedIcon>
}

export const refOf = ({ author, name }: Pick<IndexedIcon, "author" | "name">): string => `${author}/${name}`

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

const isNamed = ({ author, name }: IndexedIcon, word: string): boolean =>
  name.includes(word) || author.includes(word)

/** "Blade, Sword & Knife" has the words "blade", "sword" and "knife". */
const tagWords = (tag: string): ReadonlyArray<string> => tag.toLowerCase().match(/[a-z0-9]+/g) ?? []

/** The tags for a word: a tag with this word in its name, or all tags of a related group. */
const tagGroups = (word: string, allTags: ReadonlyArray<string>): ReadonlyArray<ReadonlyArray<string>> => {
  const singular = word.replace(/s$/, "")
  return [
    ...allTags
      .filter((tag) => tagWords(tag).some((part) => part === word || part === singular))
      .map((tag) => [tag]),
    ...(relatedTags.get(word) ?? relatedTags.get(singular) ?? []),
  ]
}

const hasAll = (icon: IndexedIcon, tags: ReadonlyArray<string>): boolean =>
  tags.every((tag) => icon.tags.includes(tag))

/** How many of the icons have each tag, in the order of the alphabet */
export const countTags = (icons: ReadonlyArray<IndexedIcon>): ReadonlyArray<readonly [string, number]> => {
  const counts = new Map<string, number>()
  for (const tag of icons.flatMap(({ tags }) => tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  return [...counts].toSorted(([a], [b]) => a.localeCompare(b, "en"))
}

const byName = (a: IndexedIcon, b: IndexedIcon): number => (a.name < b.name ? -1 : 1)

/** Without words, the result is all icons with the selected tags. */
export const searchIcons = (index: ReadonlyArray<IndexedIcon>, { query, tags }: IconFilter): IconResults => {
  const words = searchWords(query)
  const icons = index.filter((icon) => hasAll(icon, tags)).toSorted(byName)
  if (words.length === 0) return { named: icons, related: [] }

  const allTags = [...new Set(index.flatMap((icon) => icon.tags))]
  const groups = new Map(words.map((word) => [word, tagGroups(word, allTags)]))
  const isRelated = (icon: IndexedIcon) =>
    words.every(
      (word) => isNamed(icon, word) || groups.get(word)?.some((group) => hasAll(icon, group)) === true,
    )
  const matchesName = (icon: IndexedIcon) => words.every((word) => isNamed(icon, word))
  return {
    named: icons
      .filter(matchesName)
      .map((icon) => ({ icon, rank: rank(icon.name, words) }))
      .toSorted((a, b) => a.rank - b.rank)
      .map(({ icon }) => icon),
    related: icons.filter((icon) => !matchesName(icon) && isRelated(icon)),
  }
}
