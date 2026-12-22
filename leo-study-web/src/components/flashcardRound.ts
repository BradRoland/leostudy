export type FlashRound = 'full' | 'quick' | 'focus'
export const quickSize = 10

// Adaptive study can insert the same section several times. Only the full
// deck should show those repeats, even when the user switches to starred.
export function roundOrder(round: FlashRound, order: string[], focus: string[]) {
  if (round === 'focus') return focus
  return round === 'quick' ? [...new Set(order)].slice(0, quickSize) : order
}

export function cardsInOrder<T extends { id: string }>(cards: T[], ids: string[]) {
  const byId = new Map(cards.map(card => [card.id, card]))
  return ids.map(id => byId.get(id)).filter((card): card is T => card !== undefined)
}
