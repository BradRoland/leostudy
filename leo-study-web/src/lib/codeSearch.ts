type CodeSet = 'penal' | 'vehicle' | 'hs'
type SearchableSection = { codeSet: CodeSet; sectionNumber: string; title: string }

// A section can be written as "PC 242", "PC242" or "Penal Code § 242".
// Retain decimal points and subsections, which distinguish different codes.
const prefixes: [CodeSet, RegExp][] = [
  ['penal', /^(?:c?p\.?\s*c\.?|penal(?:\s+codes?)?)(?=\s|\d|$)/],
  ['vehicle', /^(?:c?v\.?\s*c\.?|vehicle(?:\s+codes?)?)(?=\s|\d|$)/],
  ['hs', /^(?:h\s*&?\s*s(?:c)?|health(?:\s*(?:&|and)?\s*safety)?(?:\s+codes?)?)(?=\s|\d|$)/],
]

function clean(value: string) {
  return value.toLowerCase().replace(/[§#]/g, ' ').trim().replace(/\s+/g, ' ')
}

function parse(value: string) {
  const input = clean(value).replace(/^(?:california|ca)\s+/, '')
  for (const [set, prefix] of prefixes) {
    if (prefix.test(input)) return { set, text: input.replace(prefix, '').trim() }
  }
  return { set: null, text: input }
}

export function codeMatcher(query: string) {
  const raw = clean(query)
  const { set, text } = parse(raw)
  const number = text.replaceAll(' ', '')
  return (section: SearchableSection) => {
    if (!raw) return true
    const title = clean(section.title)
    if (title.includes(raw)) return true
    if (set && section.codeSet !== set) return false
    if (!text || title.includes(text)) return true
    const sectionNumber = parse(section.sectionNumber).text.replaceAll(' ', '')
    return set ? sectionNumber.startsWith(number) : sectionNumber.includes(number)
  }
}

// A typed, qualified code takes precedence over a previous category selection.
// A title like "vehicle theft" should never switch categories by itself.
export function qualifiedCodeSet(query: string) {
  const { set, text } = parse(query)
  return /^\d/.test(text) ? set : null
}
