import { useState } from 'react'
import { StudioIcon } from './StudioIcon'
import { StudioOverlay } from './StudioOverlay'
import './WhatsNew.css'

const changes = [
  ['home', 'Dashboard', 'Pick up where you left off',
    'Start a session, jump into a match or return to your last activity from Home. Search for a page or code from the navigation bar.',
    'Drag across your score history or use the arrow keys to compare each run with a rolling average of up to five scores. Check your streak and what to practice next.'],
  ['messages', 'Private messages', 'Message a classmate',
    'Open Messages or choose Message on a profile. Search your selected class, including Class 182. On desktop, keep a conversation beside class chat. On phones, switch between the two.',
    'The inbox opens even before your first message. Unread counts, drafts and failed sends are easier to track. If the live connection stalls, the inbox checks for missed replies and reconnects.'],
  ['banner', 'Pro banners', 'Make your profile yours',
    'Pro Supporters can open Settings → Customization to upload a photo or animated GIF. Preview the crop and save it, or switch back to your rank banner whenever you like.',
    'Your banner follows your profile across leaderboards, chat and 1v1. Your earned badge stays in place. Reduced motion shows a still image.'],
  ['account', 'Accounts & classes', 'Get into the right class',
    'Sign in with Google or email. New members can choose a class and agency, then add a profile photo or skip it. Class 182 is open, and Class 181 has graduated.',
    'Registration catches mismatched passwords and lets you retry a department lookup without joining early. Class admins now see their own selected workspace. You can also request a new class.'],
  ['study', 'Study & TMAS', 'Practice decisions in context',
    'TMAS 1, 2 and 3 have revised scenarios, closer answer choices and clearer explanations tied to the learning domains.',
    'Work through the facts in each scenario before answering. On a keyboard, press 1–4 to choose an answer. These are original practice questions.'],
  ['games', 'Games', 'Set up your next round',
    'Choose Matching, Speed Test or Code Blaster, then set the time and code set before you play. Compare scores for the same settings.',
    'Game controls and results now fit smaller screens. Targets move more smoothly, and level celebrations wait until timed play ends.'],
  ['duel', '1v1 lobby', 'Play a friend or practice solo',
    'Create a public room, invite a classmate or face a bot. For a private match, send the six-digit code in a PM. Your opponent can use it directly from the conversation.',
    'The lobby shows who is ready, and the results screen makes it easier to play again. A shared room code stays out of class chat.'],
  ['ranks', 'Leaderboards', 'Compare like-for-like scores',
    'Switch between weekly and all-time rankings. Pick a game, duration and code set without scrolling through one long menu.',
    'See your class leaders, player of the week and department rankings together. Open a player’s profile to start a conversation.'],
  ['progress', 'Levels & rewards', 'See your next reward',
    'A slim XP bar at the top replaces individual XP pop-ups. Level-up celebrations wait until you finish a game or match.',
    'Open Level & rewards to see how much XP you need, preview badges and rank banners, or wear your newest unlock automatically. Settings changes leave saved scores, streaks and supporter status alone.'],
  ['style', 'Themes & names', 'Choose your colors',
    'Preview light and dark appearances in Customization. Supporter+ unlocks nine extra themes, and Pro lets you save combinations of name fonts, colors and glow.',
    'Profile frames fit closer to your avatar. A new default profile picture appears when you haven’t chosen a photo.'],
  ['support', 'Support', 'Keep your perks on your account',
    'Choose a plan while signed in and review it before continuing to Stripe. The app uses your account reference to apply the paid tier, including when payment confirmation takes longer.',
    'Repeat confirmations cannot lower your plan. Refresh your status on the Support page or use Report a bug if you need help.'],
] as const

export function WhatsNew({ close, previous }: { close: () => void; previous: { title: string; items: string[] }[] }) {
  const [index, setIndex] = useState(0)
  const [zoom, setZoom] = useState(false)
  const [archive, setArchive] = useState(false)
  const [file, label, heading, intro, detail] = changes[index]
  const shot = '/updates/070/' + file + '.webp'
  function select(value: number) {
    setArchive(false)
    setIndex(value)
  }
  return <StudioOverlay title="What’s new" className="updates-overlay" dismiss={close}>
    <section className="update-book">
      <header><h2>What’s new</h2><span>v0.70</span>
        <button type="button" aria-label="Close updates" onClick={close}><StudioIcon name="close" /></button></header>
      <div className="update-grid">
        <nav aria-label="Release notes">
          {changes.map(([id, name], i) => <button key={id} aria-current={!archive && i === index ? 'true' : undefined}
            onClick={() => select(i)}>{name}</button>)}
          <button aria-current={archive ? 'true' : undefined} onClick={() => setArchive(true)}>Earlier updates</button>
        </nav>
        <select aria-label="Choose feature" value={archive ? -1 : index}
          onChange={e => Number(e.target.value) < 0 ? setArchive(true) : select(Number(e.target.value))}>
          {changes.map(([id, name], i) => <option key={id} value={i}>{name}</option>)}
          <option value={-1}>Earlier updates</option>
        </select>
        {archive ? <article className="update-archive">
          <h3>Version 0.62</h3>
          {previous.map(group => <details key={group.title}><summary>{group.title}</summary>
            <ul>{group.items.map(item => <li key={item}>{item}</li>)}</ul></details>)}
        </article> :
        <article key={file} className="update-story" aria-live="polite">
          <button type="button" className="update-shot" aria-label={'Enlarge ' + label + ' screenshot'} onClick={() => setZoom(true)}>
            <img src={shot} alt={label + ' in LEO Study'} width="1280" height="720" /><StudioIcon name="diagonal" />
          </button>
          <h3>{heading}</h3><p>{intro}</p><p>{detail}</p>
        </article>}
      </div>
      <footer><button type="button" disabled={!archive && !index} onClick={() => select(archive ? index : index - 1)}>
        <StudioIcon name="back" /> Back</button>
        <span>{archive ? 'v0.62' : (index + 1) + ' of ' + changes.length}</span>
        <button type="button" onClick={() => archive || index === changes.length - 1 ? close() : select(index + 1)}>
          {archive || index === changes.length - 1 ? 'Done' : 'Next'} <StudioIcon name="arrow" /></button></footer>
    </section>
    {zoom && <StudioOverlay title={label} className="update-zoom" dismiss={() => setZoom(false)}>
      <button type="button" aria-label="Close screenshot" onClick={() => setZoom(false)}>
        <img src={shot} alt={label} /><StudioIcon name="close" />
      </button>
    </StudioOverlay>}
  </StudioOverlay>
}
