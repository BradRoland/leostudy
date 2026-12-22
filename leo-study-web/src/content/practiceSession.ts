import type { PracticeTestQuestion, PracticeTestScenario } from './practiceTests'

function shuffle<T>(items: T[]) {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function present(question: PracticeTestQuestion) {
  if (question.format === 'true_false') return question
  const order = shuffle(question.choices.map((_, index) => index))
  return { ...question, choices: order.map(i => question.choices[i]), correctIndex: order.indexOf(question.correctIndex) }
}

// Sample across domains before taking extra questions from a familiar case.
// Keep all questions about a given incident together, even on short runs.
export function buildSessionScenarios(scenarios: PracticeTestScenario[], target: number) {
  const pool = shuffle(scenarios).map(scenario => ({
    scenario, remaining: shuffle(scenario.questions), selected: [] as PracticeTestQuestion[],
  }))
  const covered = new Set<string>()
  function take(row: typeof pool[number], index: number) {
    const [question] = row.remaining.splice(index, 1)
    row.selected.push(present(question))
    covered.add(question.ldNumber)
    target--
  }
  for (const row of pool) {
    for (const q of [...row.remaining].sort((a, b) => Number(a.format === 'true_false') - Number(b.format === 'true_false'))) {
      if (target > 0 && !covered.has(q.ldNumber)) take(row, row.remaining.indexOf(q))
    }
  }
  // Build pairs before going deeper into any one case. Multiple-choice first
  // for each new incident so the test is never dominated by binary items.
  for (let depth = 2; target > 0 && pool.some(row => row.remaining.length); depth += 2) {
    const priority = [...pool].sort((a, b) => Number(!a.selected.length) - Number(!b.selected.length))
    for (const row of priority) {
      while (target > 0 && row.remaining.length && row.selected.length < depth) {
        const mc = row.remaining.findIndex(q => q.format !== 'true_false')
        take(row, !row.selected.length && mc >= 0 ? mc : 0)
      }
    }
  }
  return shuffle(pool.filter(row => row.selected.length).map(({scenario, selected}) => ({
    ...scenario, questions: shuffle(selected), ldNumbers: [...new Set(selected.map(q => q.ldNumber))],
  })))
}
