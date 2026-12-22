export type ProfileDecoration = {
  key: string
  title: string
  unlockLevel: number
  description: string
}

// rank_XX is the saved identifier. A frame, banner and emblem always travel
// together, including when the member's profile appears in chat or a duel.
export const rewardCollection: ProfileDecoration[] = [
  { key: 'rank_01', title: 'Slate', unlockLevel: 1, description: 'A silver compass point and fine brushed rings.' },
  { key: 'rank_02', title: 'Copper', unlockLevel: 2, description: 'A copper bolt set against diagonal cuts.' },
  { key: 'rank_03', title: 'Polar', unlockLevel: 4, description: 'The north star encircled by a dotted orbit.' },
  { key: 'rank_04', title: 'Dune', unlockLevel: 6, description: 'Rose ridges cut from a topographic print.' },
  { key: 'rank_05', title: 'Cobalt', unlockLevel: 8, description: 'A swept wing with a layered blue finish.' },
  { key: 'rank_06', title: 'Tidal', unlockLevel: 10, description: 'A cresting wave and interlocked sea glass arcs.' },
  { key: 'rank_07', title: 'Solstice', unlockLevel: 12, description: 'A rising sun in polished amber and gold.' },
  { key: 'rank_08', title: 'Transit', unlockLevel: 15, description: 'Twin comets tracing intersecting paths.' },
  { key: 'rank_09', title: 'Glacier', unlockLevel: 18, description: 'A precision-cut crystal with pale blue facets.' },
  { key: 'rank_10', title: 'Meridian', unlockLevel: 22, description: 'A brass compass rose with a finely calibrated dial.' },
  { key: 'rank_11', title: 'Helix', unlockLevel: 26, description: 'Twisted violet ribbons in a continuous loop.' },
  { key: 'rank_12', title: 'Aureole', unlockLevel: 30, description: 'A sunburst edged in champagne gold.' },
  { key: 'rank_13', title: 'Signal', unlockLevel: 35, description: 'A mint beacon with a luminous tracking dial.' },
  { key: 'rank_14', title: 'Spectrum', unlockLevel: 42, description: 'A prismatic star refracting rose and indigo light.' },
  { key: 'rank_15', title: 'Eclipse', unlockLevel: 50, description: 'A black sun with a platinum rim and a fine gold orbit.' },
]

export const profileDecorationCatalog: ProfileDecoration[] = [
  { key: 'auto', title: 'Automatic', unlockLevel: 1, description: 'Always use the newest set you’ve earned.' },
  { key: 'none', title: 'Original', unlockLevel: 1, description: 'A plain banner and unframed photo.' },
  ...rewardCollection,
]

export function rewardsEarnedBetween(previousLevel: number, level: number) {
  return rewardCollection.filter(item => item.unlockLevel > previousLevel && item.unlockLevel <= level)
}

export function getProfileDecoration(key?: string) {
  return profileDecorationCatalog.find(item => item.key === key) || profileDecorationCatalog[0]
}

export function autoDecorationKeyForLevel(level: number) {
  const safeLevel = Math.max(1, Math.floor(Number(level) || 1))
  return rewardCollection.filter(item => item.unlockLevel <= safeLevel).at(-1)!.key
}

export function getEffectiveProfileDecorationForLevel(level: number, selectedKey = 'auto') {
  const selected = getProfileDecoration(selectedKey)
  if (selected.key === 'none') return selected
  if (selected.key !== 'auto' && selected.unlockLevel <= level) return selected
  return getProfileDecoration(autoDecorationKeyForLevel(level))
}

// Preserve the existing XP curve and level cap across every surface.
export const maxLevel = 100
export function xpRequiredForLevel(level: number) {
  let total = 0
  for (let currentLevel = 1; currentLevel < level; currentLevel += 1) {
    total += 260 + currentLevel * 70 + Math.floor(Math.pow(currentLevel, 1.52) * 24)
  }
  return total
}

export function levelFromXp(totalXp: number) {
  let level = 1
  while (level < maxLevel && totalXp >= xpRequiredForLevel(level + 1)) level += 1
  return level
}
