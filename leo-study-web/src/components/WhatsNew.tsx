import { useState } from 'react'
import { StudioIcon } from './StudioIcon'
import { StudioOverlay } from './StudioOverlay'
import './WhatsNew.css'

const changes = [
  ['support', 'Support LEO Study', 'Help keep LEO Study free', '', ''],
  ['home', 'Dashboard', 'See the trend behind your last score',
    'We brought your streak, score history and next study session together on Home. You can pick up a weak topic without digging through your stats.',
    'The chart now compares each score with a rolling average of up to five runs. Drag across it to see whether a low score was a one-off or part of a pattern.'],
  ['messages', 'Private messages', 'Talk to one classmate without leaving chat',
    'We added a private inbox alongside class chat. On a phone the two views share one space, so you can switch without losing a draft.',
    'The desktop inbox used to stay hidden until a message arrived. Now you can start the first conversation. We also fixed stalled updates and added a retry button for failed sends.'],
  ['banner', 'Pro banners', 'Your badge and banner can be different',
    'Your rank used to decide the artwork behind your name. Pro Supporters can now keep their earned badge and choose a photo or animated GIF instead.',
    'Preview the crop in Settings → Customization. The same banner appears on your profile in chat, rankings and 1v1. You can restore the rank artwork at any time.'],
  ['account', 'Accounts & classes', 'A smoother first day',
    'We split signup into account, class and profile steps. You can skip the photo, and a password mismatch shows up before you submit.',
    'If the agency list fails to load, you can retry without joining prematurely. We also fixed a mix-up that could put admins in another member’s selected class.'],
  ['study', 'Study & TMAS', 'Decisions that depend on the details',
    'We rewrote practice scenarios across TMAS 1, 2 and 3 with more context and closer answer choices. The revised explanations connect the facts to the learning objective.',
    'In the example above, the driver waits outside a store. The key question is what the driver knew about the theft and when.'],
  ['games', 'Games', 'Fewer steps between rounds',
    'We put game selection, round settings and the matching leaderboard together. Change the timer or code set to see the scores you’ll be competing against.',
    'We also adjusted target movement and resized the controls and results for smaller screens.'],
  ['duel', '1v1 lobby', 'Private matches without copying codes',
    'We separated creating a room, inviting a classmate and playing a bot into distinct choices. The ready indicators show who’s still getting set up.',
    'A new Share code button sends your six-digit invite in a PM. Your opponent can join from the conversation without posting the code to the class.'],
  ['ranks', 'Leaderboards', 'One filter at a time',
    'The old menu repeated every combination of game, timer and code set. We replaced it with separate controls so you can change one setting without starting over.',
    'Player and department highlights now sit beside the rankings on larger screens. Open a player’s profile to send a private message.'],
  ['progress', 'Levels & rewards', 'XP without the interruptions',
    'We replaced recurring XP pop-ups with a progress bar along the top of the screen. Level celebrations now wait until your timed round or match ends.',
    'The rewards page shows your next unlock and how much XP is left. We also stopped settings updates from overwriting scores, streaks or supporter status.'],
  ['style', 'Themes & names', 'Preview your look before choosing',
    'We added miniature light and dark previews so you can compare theme colors side by side. Supporter+ includes nine extra themes. Pro adds saved name styles.',
    'We tightened the fit of the rank frames around avatars and replaced the default initials with a new profile image.'],
] as const

export function WhatsNew({ close, previous, support, tier }: { support: () => void; tier: string; close: () => void; previous: { title: string; items: string[] }[] }) {
  const [index, setIndex] = useState(0)
  const [zoom, setZoom] = useState(false)
  const [archive, setArchive] = useState(false)
  const [file, label, heading, intro, detail] = changes[index]
  const shot = '/updates/070/' + file + '.webp'
  function select(value: number) {
    setArchive(false)
    setIndex(value)
  }
  const giving = !archive && index === 0
  const paid = tier !== 'free'
  const visit = () => { close(); support() }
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
        giving ? <article className="update-story release-welcome">
          <div className="release-hero">
            <span><StudioIcon name="support" /> {paid ? 'Supported by you' : 'Community supported'}</span>
            <h3>{paid ? 'Thanks for keeping us online.' : heading}</h3>
            <p>Every practice round, photo and class message costs money to host. Your one-time contribution helps pay those bills so every cadet can study for free.</p>
            <button type="button" onClick={visit}>{paid ? 'View your plan' : 'Support now'} <StudioIcon name="arrow" /></button>
          </div>
          <div className="release-tiers">
            {[
              ['2', 'Supporter', 'Show a supporter badge on your profile.'],
              ['5', 'Supporter+', 'Add nine extra themes to your collection.'],
              ['10', 'Pro Supporter', 'Upload photos or GIF banners and save custom name styles.'],
            ].map(([price, plan, perk]) => <div key={price}>
              <strong>${price}</strong><span><b>{plan}{tier === 'tier' + price && ' · Your plan'}</b>{perk}</span>
            </div>)}
          </div>
          <p>We fixed delayed payment updates and made sure a repeat confirmation can’t lower your plan.</p>
          <button type="button" className="release-compare" onClick={() => setZoom(true)}>Preview all plans <StudioIcon name="diagonal" /></button>
        </article> :
        <article key={file} className="update-story" aria-live="polite">
          <button type="button" className="update-shot" aria-label={'Enlarge ' + label + ' screenshot'} onClick={() => setZoom(true)}>
            <img src={shot} alt={label + ' in LEO Study'} width="1280" height="720" /><StudioIcon name="diagonal" />
          </button>
          <h3>{heading}</h3><p>{intro}</p><p>{detail}</p>
        </article>}
      </div>
      <footer><button type="button" onClick={() => giving ? close() : select(archive ? index : index - 1)}>
        {giving ? 'Maybe later' : <><StudioIcon name="back" /> Back</>}</button>
        <span>{archive ? 'v0.62' : (index + 1) + ' of ' + changes.length}</span>
        <button type="button" onClick={() => archive || index === changes.length - 1 ? close() : select(index + 1)}>
          {archive || index === changes.length - 1 ? 'Done' : giving ? 'See updates' : 'Next'} <StudioIcon name="arrow" /></button></footer>
    </section>
    {zoom && <StudioOverlay title={label} className="update-zoom" dismiss={() => setZoom(false)}>
      <button type="button" aria-label="Close screenshot" onClick={() => setZoom(false)}>
        <img src={shot} alt={label} /><StudioIcon name="close" />
      </button>
    </StudioOverlay>}
  </StudioOverlay>
}
