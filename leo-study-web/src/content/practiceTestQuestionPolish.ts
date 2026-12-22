type QuestionLike = {
  id: string
  ldNumber: string
  ttsRefs?: string[]
  objective: string
  prompt: string
  choices: string[]
  correctIndex: number
  explanation: string
  format?: 'multiple_choice' | 'true_false'
}

type ScenarioLike<TQuestion extends QuestionLike = QuestionLike> = {
  id: string
  ldNumbers: string[]
  questions: TQuestion[]
}

function normalizePrompt(prompt: string) {
  const trimmed = prompt.trim()
  const replacements: Array<{ pattern: RegExp; value: string }> = [
    {
      pattern: /^What is the strongest arrest authority in this scenario\?$/i,
      value: 'Under these facts, what arrest authority is most defensible?',
    },
    {
      pattern: /^What is the strongest search authority in this scenario\?$/i,
      value: 'Under these facts, what search authority is most defensible?',
    },
    {
      pattern: /^Under that authority, what is the proper scope limitation\?$/i,
      value: 'Once officers rely on that authority, what is the correct scope limit?',
    },
    {
      pattern: /^At the first lawful restraint point in this scenario, what is the best legal classification of the officer contact\?$/i,
      value: 'At that first restraint point, how should the officer contact be classified?',
    },
    {
      pattern: /^At the first decision point, which response best reflects LD 20 force principles\?$/i,
      value: 'At the first force decision point, which response is most defensible under LD 20?',
    },
    {
      pattern: /^If force becomes necessary on these facts, which option is most defensible under LD 20\?$/i,
      value: 'If force becomes necessary here, which option is most defensible under LD 20?',
    },
    {
      pattern: /^After the force event is over and the scene is stabilized, what immediate duty remains\?$/i,
      value: 'Once the force event ends and the scene is stable, what immediate duty still remains?',
    },
    {
      pattern: /^Which next step best keeps the investigation lawful as the scene develops\?$/i,
      value: 'As the scene develops, which next step best keeps the investigation lawful?',
    },
  ]

  const matched = replacements.find((entry) => entry.pattern.test(trimmed))
  return matched ? matched.value : trimmed
}

function polishQuestion<TQuestion extends QuestionLike>(question: TQuestion): TQuestion {
  // The review view shows the selected and correct choices separately.
  // Use the rationale for reasoning rather than repeating the key twice.
  const prompt = normalizePrompt(question.prompt)
    .replace(/ under LD \d+/g, '')
    .replace(/\bLD \d+ (point|principle|issue|concept)/g, '$1')
  return { ...question, prompt, explanation: question.explanation.trim() }
}

export function polishPracticeScenarios<TScenario extends ScenarioLike>(scenarios: TScenario[]): TScenario[] {
  return scenarios.map((scenario) => ({
    ...scenario,
    questions: scenario.questions.map((question) => polishQuestion(question)) as TScenario['questions'],
  }))
}
