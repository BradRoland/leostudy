import type { PracticeTestScenario } from './practiceTests'
import { resolvePracticeTestTtsRefs } from './practiceTestTtsRefs'

type Item = [domain: string, objective: string, prompt: string, answer: string, alternatives: [string, string, string], explanation: string]

function exercise(id: string, title: string, stem: string, items: Item[]): PracticeTestScenario {
  return {
    id, title, stem, ldNumbers: [...new Set(items.map(item => item[0]))],
    questions: items.map(([ldNumber, objective, prompt, answer, alternatives, explanation], i) => {
      const choices = [...alternatives]
      const correctIndex = (title.length + i) % 4
      choices.splice(correctIndex, 0, answer)
      return {
        id: id + '-q' + (i + 1), ldNumber, objective, prompt, choices, correctIndex, explanation,
        ttsRefs: resolvePracticeTestTtsRefs(ldNumber, objective),
      }
    }),
  }
}

export const firstExamCases = [
  exercise('first-laundry', 'The laundry room',
    'A resident sees Kai use pliers to twist the coin box on a communal dryer. It bends but stays locked. Jules stands at the door. The resident gives an officer a phone video with no sound. Jules says the two were looking for a lost key. A second resident recalls hearing Kai tell Jules to watch for the manager while Kai took the coins.',
    [
      ['5', 'Attempt crimes', 'What distinction is most important in deciding whether the conduct went beyond preparation?',
        'Whether Kai applied the pliers to carry out a specific plan to take the coins',
        ['Whether the resident identified the brand of pliers', 'Whether the manager had counted the coins that evening', 'Whether Kai was able to open the dryer door'],
        'The physical act can show a direct step. The statement helps distinguish intent to steal from an effort to retrieve a key.'],
      ['5', 'Principals and aiders', 'Which additional fact most strongly supports treating Jules as a principal?',
        'Jules agreed to help with the theft and signaled when the manager approached',
        ['Jules knew the coin box was damaged and remained nearby', 'Jules and Kai lived in the same building and arrived together', 'Jules first heard about the plan after Kai stopped'],
        'A knowing signal intended to facilitate the taking supplies evidence of purposeful assistance. Knowing about an offense and being present are different.'],
      ['15', 'Detention standard', 'Before the second resident speaks, what best supports briefly detaining Kai to investigate?',
        'The eyewitness description of the tampering, the video and the fresh damage',
        ['The second resident’s later account of the conversation', 'A prior theft at another apartment with the same model dryer', 'The officer’s estimate of the repair cost made after the stop'],
        'Use the information available when the restraint began. Later statements may inform subsequent decisions.'],
    ]),
  exercise('first-platform', 'Last train',
    'A rider reports a stolen laptop and describes a green sleeve with a white strip. At the next station an officer approaches a traveler carrying a similar sleeve and asks to talk without blocking the platform. The traveler agrees. The officer then directs the traveler to remain at a bench, and the traveler sits. Dispatch later confirms that the reporting rider has found the laptop.',
    [
      ['15', 'Consensual encounters', 'Which event most clearly marks a change from a consensual contact?',
        'The traveler complies with a direction to stay at the bench',
        ['The officer recognizes a similar sleeve', 'The officer asks an initial question in uniform', 'The traveler stops walking to respond voluntarily'],
        'A command restricting departure followed by compliance differs from choosing to answer an optional question.'],
      ['15', 'Detentions', 'What is the effect of the corrected dispatch report if no other grounds for suspicion remain?',
        'End the detention and make any further conversation voluntary',
        ['Continue the original detention until the next train arrives', 'Keep the traveler at the bench until identity is verified for the report', 'Require the traveler to show proof of purchase before leaving'],
        'When the sole basis for the stop is resolved, administrative convenience does not supply new suspicion.'],
      ['16', 'Consent scope', 'Once free to leave, the traveler voluntarily permits checking the serial number on the outside of the laptop. What does that permission cover?',
        'Inspecting the exterior marking for the stated purpose',
        ['Opening stored registration documents on the laptop', 'Checking messages for evidence of a recent sale', 'Searching a separate backpack for a receipt'],
        'The object and stated purpose define a limited inspection. Digital data and other containers are outside those words.'],
    ]),
  exercise('first-unit', 'Unit B',
    'A neighbor reports a crash followed by a call for help. From the open doorway an officer sees a person unconscious on the kitchen floor. Officers enter to assist. A medic finds a wallet next to the patient. Another officer sees a closed tool case under a chair. The neighbor later asks the officer to check inside for tools missing from his van.',
    [
      ['16', 'Emergency aid entry', 'What fact most directly supports entering before obtaining permission?',
        'An apparently unconscious person is visible after a call for help',
        ['The neighbor knows the occupant and requests assistance', 'The front door is open to the common hallway', 'The neighbor suspects that stolen property may be inside'],
        'The observed condition and call for help provide a concrete reason to believe immediate aid is needed.'],
      ['16', 'Scope of emergency entry', 'Once medics remove the patient and no safety concern remains, what authority does the original emergency provide to open the tool case?',
        'None for this new evidentiary purpose',
        ['Authority to compare its contents with the neighbor’s list', 'Authority to inventory the case before leaving the apartment', 'Authority to check for a receipt identifying the owner'],
        'The original entry was tied to aid. A different search requires a separate justification.'],
      ['16', 'Plain view', 'Which inference is justified by the original observation of the closed case?',
        'The officer may describe the visible case and its location in a report',
        ['The contents were exposed to public view because the door was open', 'The neighbor’s later request supplies consent for the occupant', 'The case may be opened to determine whether its contents are incriminating'],
        'A lawful vantage permits describing what was actually visible. It does not expose the contents of an opaque container.'],
    ]),
  exercise('first-walkway', 'The covered walkway',
    'A caller reports that a man is swinging a metal pipe beside a school office. On arrival the officer sees him put it down and step away with open hands. A staff member behind a locked door says the man was striking a jammed gate. Another witness says he had threatened a custodian. The man asks for an interpreter.',
    [
      ['20', 'Objective reasonableness', 'What should guide the assessment when the officer reaches the walkway?',
        'The current distance from the pipe, visible hands and competing accounts',
        ['The original dispatch classification until a supervisor changes it', 'The staff account alone because the staff member works at the site', 'The threatening account alone because it describes the greater danger'],
        'The officer should weigh all reasonably available information, including changes since the call and the reliability of each source.'],
      ['20', 'Deescalation', 'Assume no one is advancing and adequate separation exists. What is the strongest next communication step?',
        'Use clear directions, verify understanding and arrange language assistance',
        ['Repeat increasingly complex directions to test willingness to comply', 'Treat the request as evidence of intentional delay', 'Conduct a joint interview so the witnesses can reconcile their stories'],
        'Use the available time to reduce confusion. Difficulty understanding commands can look like refusal.'],
      ['20', 'Force documentation', 'If restraint becomes necessary later, what record best supports review of that decision?',
        'A sequence of observed changes, attempted communication, resistance and reassessments',
        ['A summary of the initial broadcast and eventual charge', 'A transcript of the caller’s statement in place of officer observations', 'The duration of the entire encounter and the number of units dispatched'],
        'Explain what justified each decision at the time, including what changed after the pipe was set down.'],
    ]),
  exercise('first-voicemail', 'Two voicemails',
    'A witness receives a voicemail asking her to correct an inaccurate date in a police report. A second voicemail from the same number warns that her family will be harmed if she testifies. She gives the officer both recordings. During a lawful detention the suspected caller gives a relative’s identity to avoid discovery of an outstanding warrant.',
    [
      ['39', 'Witness intimidation', 'Which distinction is most important when assessing the two recordings?',
        'A request for accuracy differs from a threat intended to prevent testimony',
        ['The first recording is shorter and was made during business hours', 'The witness listened to one message twice before reporting it', 'The two calls came from a number registered outside the county'],
        'Evaluate purpose and context separately. Preserve both recordings and investigate authorship rather than assuming who used the phone.'],
      ['39', 'False identifying information', 'What gives the identity statement independent significance?',
        'The deliberate use of another identity during lawful detention to evade identification',
        ['The caller’s choice to have a relative pay the phone bill', 'The officer’s inability to recognize the voice on the recording', 'The existence of a warrant without any attempt to conceal identity'],
        'The legal status of the contact and reason for the misrepresentation both matter under Penal Code section 148.9.'],
      ['15', 'Custodial interrogation', 'After arrest, the adult volunteers “I left both messages.” Before asking why the second message threatened the family, what should the officer do absent an exception?',
        'Record the spontaneous remark and obtain a valid Miranda waiver before interrogation',
        ['Ask about the threat first because the caller introduced the subject', 'Treat the remark as a waiver covering later questioning', 'Delay warnings until the interview moves to a station'],
        'Volunteering a statement is distinct from agreeing to custodial questioning. The proposed question seeks incriminating information.'],
    ]),
]
