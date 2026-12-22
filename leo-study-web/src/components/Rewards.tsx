import { useState, type ReactNode, type SyntheticEvent } from 'react'
import {
  autoDecorationKeyForLevel, getEffectiveProfileDecorationForLevel, getProfileDecoration, maxLevel,
  rewardCollection, rewardsEarnedBetween, xpRequiredForLevel, type ProfileDecoration,
} from '../lib/profileDecorationData'
import { RankBanner, RankFrame } from './RankArt'
import { RankMedal } from './RankMedal'
import { StudioIcon } from './StudioIcon'
import { StudioOverlay } from './StudioOverlay'
import './Rewards.css'

type Identity = {
  bannerUser?: string
  avatar: string
  name: string
  onError: (event: SyntheticEvent<HTMLImageElement>) => void
}

type Level = {
  level: number
  totalXp: number
  currentLevelXp: number
  nextLevelXp: number
  nextReward: ProfileDecoration | null
  progressPercent: number
}

export function ProfilePrint({ identity, decoration, children }: {
  identity: Identity
  decoration: ProfileDecoration
  children: ReactNode
}) {
  return (
    <div className="profile-print">
      <RankBanner rankKey={decoration.key} bannerUser={identity.bannerUser} />
      <span className="print-face">
        <img src={identity.avatar} alt="" onError={identity.onError} />
        <RankFrame rankKey={decoration.key} />
        <RankMedal rankKey={decoration.key} className="print-emblem" />
      </span>
      <span className="print-name">
        <strong>{identity.name}</strong>
        {children}
      </span>
    </div>
  )
}

function LockIcon() {
  return <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <rect width="10" height="7.5" x="3" y="7" rx="2" /><path d="M5 7V4.5a3 3 0 1 1 6 0V7M8 10v2"/>
  </svg>
}

const formatted = (n: number) => n.toLocaleString()
const nextLevelText = (level: Pick<Level, 'level' | 'currentLevelXp' | 'nextLevelXp'>) => level.level >= maxLevel ? 'Maximum level' :
  formatted(Math.max(0, level.nextLevelXp - level.currentLevelXp)) + ' XP to level ' + (level.level + 1)

export type RewardGain = Pick<Level, 'level' | 'currentLevelXp' | 'nextLevelXp' | 'progressPercent'> & {
  id: number
  amount: number
  fromLevel: number
}

export function ExperienceRail({ profile }: { profile: Level }) {
  const capped = profile.level >= maxLevel
  const percent = capped ? 100 : 100 * profile.currentLevelXp / Math.max(1, profile.nextLevelXp)
  const label = 'Level ' + profile.level + ' · ' + nextLevelText(profile)
  return (
    <div className="xp-horizon" role="progressbar" aria-label="Experience" aria-valuetext={label}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(percent)}>
      <span key={profile.level} style={{ transform: 'scaleX(' + Math.min(1, Math.max(0, percent / 100)) + ')' }} />
    </div>
  )
}

export function LevelMoment({ profile, moment }: {
  profile: Level
  moment: { from: number; level: number }
}) {
  const badge = rewardsEarnedBetween(moment.from, moment.level).at(-1)
  return <div className="level-moment" role="status">
    <div className="level-emblem">
      {badge ? <RankMedal rankKey={badge.key} /> : <StudioIcon name="stats" />}
    </div>
    <div><strong>Level {moment.level} <span>reached</span></strong>
      <small>{badge ? badge.title + ' unlocked' : nextLevelText(profile)}</small>
    </div>
  </div>
}

export function EarnedReward({ gain }: { gain: RewardGain }) {
  const { level, fromLevel } = gain
  const unlocked = rewardsEarnedBetween(fromLevel, level)
  const newest = unlocked.at(-1)
  const xp = '+' + formatted(gain.amount) + ' XP'
  const title = newest
    ? unlocked.length === 1 ? newest.title + ' unlocked' : unlocked.length + ' badges unlocked'
    : level > fromLevel ? 'Level ' + level + ' reached' : xp + ' earned'
  const detail = level > fromLevel && !newest ? nextLevelText(gain) : 'Level ' + level + ' · ' + nextLevelText(gain)
  const progress = level >= maxLevel ? 100 : gain.progressPercent

  return (
    <article className="earned-reward session-xp-reward-card" role="status">
      {newest && <RankMedal rankKey={newest.key} />}
      <div className="earned-reward-info">
        <div className="reward-range"><b>{title}</b><span>{level > fromLevel ? xp : progress + '%'}</span></div>
        <progress max="100" value={progress} aria-label={'Level ' + level + ' progress'} />
        <span>{detail}</span>
      </div>
    </article>
  )
}

const filters = ['All', 'Earned', 'Locked'] as const

type Props = {
  identity: Identity
  profile: Level
  selectedKey: string
  choose: (key: string) => void
  readOnly: boolean
  achievements: [string, number][]
}

export function Rewards({ identity, profile, selectedKey, choose, readOnly, achievements }: Props) {
  const [filter, setFilter] = useState<typeof filters[number]>('All')
  const [inspect, setInspect] = useState<ProfileDecoration | null>(null)
  const [status, setStatus] = useState('')
  const { level, totalXp, nextReward } = profile
  const worn = getEffectiveProfileDecorationForLevel(level, selectedKey)
  const earned = rewardCollection.filter(item => item.unlockLevel <= level)
  const display = rewardCollection.filter(item => filter === 'All' || (item.unlockLevel <= level) === (filter === 'Earned'))
  const total = rewardCollection.length
  const progress = level >= maxLevel ? 100 : profile.progressPercent
  const index = inspect ? rewardCollection.indexOf(inspect) : 0
  const canWear = inspect && level >= inspect.unlockLevel

  function equip(key: string) {
    const item = getProfileDecoration(key)
    if (item.unlockLevel > level) return
    choose(key)
    setStatus(key === 'auto' ? 'Your newest reward is selected automatically.' :
      key === 'none' ? 'Your original photo is showing.' : item.title + ' is now on your profile.')
    setInspect(null)
  }

  function change(offset: number) {
    setInspect(rewardCollection[(index + offset + total) % total])
  }

  return (
    <div className="rewards">
      <section className="rewards-overview" aria-label="Level progress">
        <ProfilePrint identity={identity} decoration={worn}>
          <span>Level {level} <i /> {formatted(totalXp)} XP</span>
        </ProfilePrint>
        <div className="rewards-progress">
          <div>
            <div className="reward-range"><b>{nextLevelText(profile)}</b><span>{progress}%</span></div>
            <progress max="100" value={progress} aria-label={'Level ' + level + ' progress'} />
            <span>{level < maxLevel ? formatted(profile.currentLevelXp) + ' of ' + formatted(profile.nextLevelXp) + ' XP this level' : 'You’ve reached level ' + maxLevel}</span>
          </div>
          {nextReward ? (
            <button type="button" className="next-reward" onClick={() => setInspect(nextReward)}>
              <RankMedal rankKey={nextReward.key} />
              <span><small>Next reward · Level {nextReward.unlockLevel}</small><b>{nextReward.title}</b></span>
              <StudioIcon name="right" />
            </button>
          ) : (
            <div className="next-reward">
              <RankMedal rankKey={autoDecorationKeyForLevel(level)} />
              <span><small>Complete collection</small><b>All {total} rewards earned</b></span>
            </div>
          )}
        </div>
        <details className="reward-record">
          <summary>Achievements &amp; XP <StudioIcon name="down" /></summary>
          <dl>{achievements.map(([title, amount]) => <div key={title}><dt>{title}</dt><dd>{formatted(amount)}</dd></div>)}</dl>
          <p>Earn XP with study time, flashcards, scenarios, mastered codes, streaks, games and 1v1 matches. High scores and leaderboard finishes also count.</p>
        </details>
      </section>

      <section aria-label="Your rewards" className="reward-gallery">
        <div className="reward-head">
          <h2>Badge collection <span>{earned.length} / {total}</span></h2>
          <div className="reward-filters" role="group" aria-label="Filter badges">
            {filters.map(label => (
              <button type="button" key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}>{label}</button>
            ))}
          </div>
        </div>
        <div className="reward-tools">
          <span className="reward-wearing">Wearing <b>{worn.title}</b></span>
          <div>
            <button type="button" aria-pressed={selectedKey === 'auto'} onClick={() => equip('auto')}>
              {selectedKey === 'auto' && <StudioIcon name="check" />}Auto-equip newest
            </button>
            <button type="button" aria-pressed={selectedKey === 'none'} onClick={() => equip('none')}>
              {selectedKey === 'none' && <StudioIcon name="check" />}No badge
            </button>
          </div>
        </div>
        <div className="reward-grid">
          {display.map(item => {
            const wearing = worn.key === item.key
            const locked = item.unlockLevel > level
            return (
              <button type="button" key={item.key} className="collection-item"
                data-equipped={wearing} data-locked={locked} aria-haspopup="dialog"
                aria-label={'Preview ' + item.title + ', level ' + item.unlockLevel + (wearing ? ', wearing' : locked ? ', locked' : ', earned')}
                onClick={() => setInspect(item)}>
                <span className="collection-art">
                  <RankBanner rankKey={item.key} />
                  <RankMedal rankKey={item.key} />
                </span>
                <span className="collection-caption">
                  <b>{item.title}</b>
                  <span>{locked ? <LockIcon /> : wearing ? <StudioIcon name="check" /> : null}
                    {wearing ? 'Wearing' : 'Lv ' + item.unlockLevel}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
        {!display.length && <p className="reward-quiet">You’ve earned every badge.</p>}
        <p className="reward-quiet" role="status">
          {status || 'Select a badge to preview its frame and banner.'}
          {readOnly && ' Changes stay in this preview.'}
        </p>
      </section>

      {inspect && (
        <StudioOverlay title="Badge preview" className="reward-dialog" dismiss={() => setInspect(null)}>
          <section className="reward-detail" onKeyDown={event => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault()
              change(event.key === 'ArrowLeft' ? -1 : 1)
            }
          }}>
            <header>
              <span>Badge {index + 1} of {total}</span>
              <button type="button" aria-label="Close preview" onClick={() => setInspect(null)}><StudioIcon name="close" /></button>
            </header>
            <div className="detail-presentation" key={inspect.key} aria-live="polite">
              <ProfilePrint identity={{ ...identity, bannerUser: undefined }} decoration={inspect}>
                <span>Level {level} <i /> {formatted(totalXp)} XP</span>
              </ProfilePrint>
              <div className="detail-emblem">
                <RankMedal rankKey={inspect.key} />
                <div>
                  <h2>{inspect.title}</h2>
                  <p>{inspect.description}</p>
                </div>
              </div>
              {canWear ? (
                <p className="detail-unlock"><StudioIcon name="check" /> Earned at level {inspect.unlockLevel}</p>
              ) : (
                <div className="detail-unlock">
                  <span><LockIcon /> Level {inspect.unlockLevel}</span>
                  <span>{formatted(Math.max(0, xpRequiredForLevel(inspect.unlockLevel) - totalXp))} XP to unlock</span>
                  <progress aria-label={'Progress to ' + inspect.title} value={totalXp} max={xpRequiredForLevel(inspect.unlockLevel)} />
                </div>
              )}
            </div>
            <footer>
              <button type="button" aria-label="Previous badge" onClick={() => change(-1)}><StudioIcon name="back" /></button>
              <button type="button" aria-label="Next badge" onClick={() => change(1)}><StudioIcon name="arrow" /></button>
              {canWear && selectedKey !== inspect.key ?
                <button type="button" className="primary" onClick={() => equip(inspect.key)}>
                  {readOnly ? 'Try on profile' : selectedKey === 'auto' && worn.key === inspect.key ? 'Keep this badge' : 'Wear this badge'}
                </button> :
                <button type="button" className="secondary" onClick={() => setInspect(null)}>Done</button>}
            </footer>
          </section>
        </StudioOverlay>
      )}
    </div>
  )
}
