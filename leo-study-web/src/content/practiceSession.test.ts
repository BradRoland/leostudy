import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import type { PracticeTestScenario } from './practiceTests'
import { buildSessionScenarios } from './practiceSession.ts'
import { appendTrueFalseFollowUps } from './practiceTestTrueFalse.ts'

const cases: PracticeTestScenario[] = Array.from({length: 4}, (_, i) => ({
  id: 'tmas2-practice-0' + (i + 1), title: 'Case ' + i, stem: 'Incident ' + i,
  ldNumbers: [String(i + 5)],
  questions: Array.from({length: 4}, (_, j) => ({
    id: i + '-q' + j, ldNumber: String(i + 5), ttsRefs: ['ref'], objective: 'test', prompt: 'prompt',
    choices: ['first', 'second', 'third', 'fourth'], correctIndex: j, explanation: 'reason',
  })),
}))

test('case sampling covers available domains first and preserves the keyed answer after shuffling', () => {
  const source = appendTrueFalseFollowUps(cases)
  const original = new Map(source.flatMap(c => c.questions.map(q => [q.id, q.choices[q.correctIndex]])))
  assert.equal(original.size, 20)
  for (const count of [0, 1, 4, 10, 19, 20, 30]) {
    for (let run = 0; run < 12; run++) {
      const batch = buildSessionScenarios(source, count)
      const questions = batch.flatMap(c => c.questions)
      assert.equal(questions.length, Math.min(count, original.size))
      assert.equal(new Set(questions.map(q => q.id)).size, questions.length)
      assert.equal(new Set(questions.map(q => q.ldNumber)).size, Math.min(count, 4))
      assert.equal(new Set(batch.map(c => c.id)).size, batch.length)
      for (const q of questions) {
        assert.equal(q.choices[q.correctIndex], original.get(q.id))
        if (q.format === 'true_false') assert.deepEqual(q.choices, ['True', 'False'])
      }
    }
  }
})

test('bundled scenario choices have exactly one keyed answer and a rationale', () => {
  const ids = new Set<string>()
  for (const file of ['scenarios.json', 'scenarios-tmas2.json']) {
    const cases = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'))
    for (const item of cases) {
      assert.ok(item.scenario.trim())
      for (const question of item.subQuestions?.length ? item.subQuestions : [item]) {
        const options: string[] = question.choices || question.questions
        assert.equal(ids.has(question.id), false, question.id)
        ids.add(question.id)
        assert.ok(question.explanation?.trim() || item.explanation?.trim(), question.id)
        assert.ok(options.length >= 2 && options.length <= 4, question.id)
        assert.equal(new Set(options.map(o => o.trim().toLowerCase())).size, options.length, question.id)
        assert.equal(options.filter(o => o === question.expectedAnswer).length, 1, question.id)
      }
    }
  }
  assert.ok(ids.size >= 873)
})
