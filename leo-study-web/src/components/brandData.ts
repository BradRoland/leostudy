// These are the same vector drawings at app-icon, navigation and comparison sizes.
// First Edition is the default. The comparison page also keeps the original icon.
const navy = '#081d47'
const gold = '#f8c554'
const blue = '#679ff3'
const white = '#f6fbff'
const field = '<rect width="96" height="96" rx="22" fill="' + navy + '"/>'
const star = 'M48 5 59 25 82 24 70 44 82 64 59 63 48 83 37 63 14 64 26 44 14 24 37 25Z'
const page = 'M9 62Q28 62 46 70V83Q30 76 9 76ZM87 62Q68 62 50 70V83Q66 76 87 76Z'
const bookBase = 'M10 79C24 79 36 81 48 87 60 81 72 79 86 79'
const initials = 'M17 31h6v18h11v6H17ZM37 31h17v5H43v4h10v5H43v5h11v5H37ZM68 30c7 0 11 5 11 13S75 56 68 56 57 51 57 43s4-13 11-13Zm0 6c-3 0-5 2-5 7s2 7 5 7 5-2 5-7-2-7-5-7Z'
function path(d: string, fill: string, extra = '') {
  return '<path fill-rule="evenodd" d="' + d + '" fill="' + fill + '" ' + extra + '/>'
}
function pins(ink: string) {
  return [[48,6],[82,24],[82,64],[48,82],[14,64],[14,24]]
    .map(([x,y]) => '<circle cx="' + x + '" cy="' + y + '" r="4" fill="' + ink + '"/>').join('')
}
function lines(d: string, ink: string, width: number) {
  return path(d, 'none', 'stroke="' + ink + '" stroke-width="' + width + '" stroke-linejoin="round" stroke-linecap="round"')
}
function group(transform: string, artwork: string) {
  return '<g transform="' + transform + '">' + artwork + '</g>'
}
const smallBadge = group('translate(13 -1) scale(.73)', path(star, gold) + pins(gold))
const openPages = path(page, white) + lines(bookBase, blue, 4)
const centerBook = 'M30 34Q39 34 46 38V54Q37 50 30 50ZM66 34Q57 34 50 38V54Q59 50 66 50Z'

export const brandMarks = {
  '01': {
    name: 'Original',
    detail: 'Your original LEO Study app icon.',
    artwork: '',
  },
  '02': {
    name: 'Heritage',
    detail: 'The original star, lettering and book with a cleaner edge.',
    artwork: field + group('translate(1 1) scale(.98)', path(star, gold) + pins(gold)) +
      group('translate(0 -1)', lines(initials, navy, 6) + path(initials, white)) +
      path('M6 58Q29 58 48 66 67 58 90 58v20H6Z', navy) + openPages,
  },
  '03': {
    name: 'Field Guide',
    detail: 'An open book set into a solid brass star.',
    artwork: group('translate(-4 0) scale(1.083)', path(star + centerBook, gold) + pins(gold) +
      lines('M29 55Q39 55 48 59 57 55 67 55', navy, 2.6) + path(centerBook, navy)),
  },
  '04': {
    name: 'Academy',
    detail: 'A smaller six-point star above two crisp white pages.',
    artwork: field + smallBadge + openPages,
  },
  '05': {
    name: 'Midnight',
    detail: 'The navy cover with a gold star in place of the O.',
    artwork: field + group('translate(-2 -9) scale(.99)', path('M12 31h7v22h12v7H12ZM35 31h20v6H42v5h12v6H42v6h13v6H35Z', white)) +
      group('translate(54 16) scale(.416)', path(star, gold) + pins(gold)) +
      group('translate(0 -6)', openPages),
  },
  '06': {
    name: 'Blue Line',
    detail: 'Two lapis pages open around the tips of the star.',
    artwork: group('translate(6 1) scale(.875)', path(star, gold) + pins(gold)) +
      path('M5 40Q22 40 45 54V78Q27 66 5 66ZM91 40Q74 40 51 54V78Q69 66 91 66Z', blue) +
      lines('M5 74Q26 74 48 88 70 74 91 74', '#7a9bff', 6) +
      lines('M16 52 34 60M80 52 62 60', navy, 4),
  },
  '07': {
    name: 'Seal',
    detail: 'A six-point star and book on a round enamel pin.',
    artwork: '<circle cx="48" cy="48" r="47" fill="#f9c758"/><circle cx="48" cy="48" r="41" fill="#081d47"/>' +
      group('translate(12 15) scale(.75)', path(star, gold) + pins(gold) + path(centerBook, navy)),
  },
  '08': {
    name: 'First Edition',
    detail: 'A pale blue field book with a gold bookmark and custom LEO lettering.',
    artwork: '',
  },
} as const

export type MarkId = keyof typeof brandMarks
export const brandKey = 'leo.brand.edition'

export function isMarkId(value: string | null): value is MarkId {
  return value !== null && Object.hasOwn(brandMarks, value)
}

export function getBrandChoice(): MarkId {
  try {
    const saved = localStorage.getItem(brandKey)
    if (isMarkId(saved)) return saved
  } catch { /* Storage can be disabled in private browsing. */ }
  return '08'
}

export function getBrandIcon(mark = getBrandChoice()) {
  if (mark === '01') return '/leo-original.svg'
  if (mark === '08') return '/favicon.svg'
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">' + brandMarks[mark].artwork + '</svg>'
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}
