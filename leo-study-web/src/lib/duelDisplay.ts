export const duelGameTypeLabels = {
  quiz: 'Quiz',
  matching: 'Matching',
  blaster: 'Rope Blaster',
  connect4: 'Connect 4',
} as const

export type DuelGameType = keyof typeof duelGameTypeLabels
export type DuelCategory = 'all' | 'pc' | 'vc' | 'hs' | 'scenarios'

export function duelCategoryLabel(category: DuelCategory) {
  if (category === 'pc') return 'Penal Codes'
  if (category === 'vc') return 'Vehicle Codes'
  if (category === 'hs') return 'HS Codes'
  if (category === 'scenarios') return 'Scenarios'
  return 'All Codes'
}

export function inviteGameType(value: unknown): DuelGameType {
  return typeof value === 'string' && Object.hasOwn(duelGameTypeLabels, value)
    ? value as DuelGameType
    : 'quiz'
}

export function inviteDescription({ gameType, category, rounds }: {
  gameType: DuelGameType
  category: DuelCategory
  rounds: number
}) {
  const label = duelGameTypeLabels[gameType]
  if (gameType === 'connect4') return label
  const mode = label + ' · ' + duelCategoryLabel(category)
  if (gameType === 'blaster') return mode
  const unit = gameType === 'quiz' ? 'question' : 'round'
  return mode + ' · ' + rounds + ' ' + unit + (rounds === 1 ? '' : 's')
}

export function remainingInviteSeconds(expiresAt: string, now: number) {
  const end = Date.parse(expiresAt)
  return Number.isFinite(end) ? Math.max(0, Math.ceil((end - now) / 1000)) : null
}

// The room code is ordinary message text. Show the lobby shortcut only for
// the complete invitation format. Opening the shortcut never joins a match.
export function roomMessage(game: string, code: string) {
  return 'Join my private ' + game + ' room with code ' + code + '.'
}

export function sharedRoom(text: string) {
  const match = /^Join my private (.+) room with code ([0-9]{6})\.$/.exec(text)
  if (!match || !Object.values(duelGameTypeLabels).some(name => name === match[1])) return null
  return { game: match[1], code: match[2] }
}
