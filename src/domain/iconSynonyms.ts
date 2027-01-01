/**
 * Words that are not in the name of a tag, with the tags that have such icons. A word can have more than one group, and
 * an icon must have all tags of one group.
 */
const GROUPS: ReadonlyArray<readonly [words: string, ...groups: ReadonlyArray<ReadonlyArray<string>>]> = [
  ["spaceship starship spacecraft rocket", ["Space", "Vehicle"]],
  ["ship", ["Boat"], ["Space", "Vehicle"]],
  ["anchor sail", ["Boat"]],
  ["car truck train plane airplane aircraft", ["Vehicle"]],
  ["planet moon satellite", ["Space"]],
  ["alien", ["Science fiction", "Creature & Monster"], ["Space", "Creature & Monster"]],
  ["demon", ["Creature & Monster"]],
  ["kraken", ["Tentacle"]],
  ["snake lizard dinosaur", ["Reptile"]],
  ["cannon pistol rifle", ["Gun & Firearm"]],
  ["dagger", ["Blade, Sword & Knife"]],
  ["laser", ["Energy"]],
  ["coin", ["Money"]],
  ["treasure", ["Money"], ["Ring & Jewellery"]],
  ["gem jewel crystal", ["Mineral"]],
  ["storm", ["Lightning"], ["Sky & Weather"]],
  ["cloud rain", ["Sky & Weather"]],
  ["wave ocean", ["Sea"]],
  ["rope", ["String"]],
  ["gear engine", ["Machine"]],
  ["circuit computer radar", ["Electronic device"]],
  ["wrench hammer", ["Tool"]],
  ["medical doctor dna", ["Life, Health & Medicine"]],
  ["brain organ", ["Anatomy"]],
  ["potion", ["Bottle"], ["Chemical"]],
  ["wizard witch knight king queen", ["Medieval fantasy characters"]],
  ["castle house ruin", ["Building & Place"]],
  ["leaf flower", ["Plant"]],
  ["forest", ["Wood & Tree"]],
  ["mountain cave desert", ["Nature"]],
  ["ghost", ["Death"]],
]

export const relatedTags: ReadonlyMap<string, ReadonlyArray<ReadonlyArray<string>>> = new Map(
  GROUPS.flatMap(([words, ...groups]) => words.split(" ").map((word) => [word, groups] as const)),
)
