import { codeMatcher } from '../lib/codeSearch'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Wordmark } from './AccountFrame'
import { StudioIcon, type IconKey } from './StudioIcon'
import './StudioNav.css'

type Destination = { path: string; label: string; icon: IconKey; group: string; terms?: string }
const items: Destination[] = [
  { path: '/home', label: 'Home', icon: 'home', group: 'Workspace', terms: 'dashboard' },
  { path: '/study', label: 'Study', icon: 'study', group: 'Workspace', terms: 'hub' },
  { path: '/games', label: 'Games', icon: 'games', group: 'Workspace', terms: 'play' },
  { path: '/library', label: 'Library', icon: 'library', group: 'Workspace', terms: 'code reference' },
  { path: '/scenarios', label: 'Scenarios', icon: 'scenarios', group: 'Workspace', terms: 'tmas' },
  { path: '/leaderboards', label: 'Leaderboards', icon: 'leaderboard', group: 'Class', terms: 'rankings scores' },
  { path: '/chat', label: 'Class chat', icon: 'chat', group: 'Class', terms: 'messages' },
  { path: '/stats', label: 'My stats', icon: 'stats', group: 'Class', terms: 'results progress accuracy' },
  { path: '/study/flashcards', label: 'Flashcards', icon: 'cards', group: 'Study', terms: 'review' },
  { path: '/study/guide', label: 'Study guide', icon: 'study', group: 'Study' },
  { path: '/study/practice-test', label: 'Practice test', icon: 'test', group: 'Study', terms: 'tmas exam' },
  { path: '/study/test', label: 'Custom test', icon: 'target', group: 'Study', terms: 'quiz code test' },
  { path: '/games/duel', label: '1v1', icon: 'duel', group: 'Games', terms: 'duel challenge multiplayer bot' },
  { path: '/games/speed', label: 'Speed Test', icon: 'speed', group: 'Games' },
  { path: '/games/matching', label: 'Matching', icon: 'match', group: 'Games' },
  { path: '/games/blaster', label: 'Code Blaster', icon: 'blaster', group: 'Games' },
  { path: '/profile', label: 'Settings', icon: 'settings', group: 'Account', terms: 'profile photo avatar theme' },
  { path: '/support', label: 'Support', icon: 'support', group: 'Account' },
]
const mainItems = items.filter(item => item.group === 'Workspace' || item.path === '/leaderboards')
const dockItems = mainItems.filter(item => !['/scenarios', '/library'].includes(item.path))
type Section = { codeSet: 'penal' | 'hs' | 'vehicle'; sectionNumber: string; title: string }
type Props = {
  path: string
  onChoose: (path: string) => void
  onCode: (code: Section) => void
  codes: Section[]
  children: ReactNode
  milestone?: ReactNode
  mode: 'search' | 'menu' | 'start' | null
  onMode: (mode: Props['mode']) => void
  disabled: boolean
}

export function StudioNav({ path, onChoose, onCode, codes, children, milestone, mode, onMode, disabled }: Props) {
  const root = '/' + path.split('/')[1]
  const nav = useRef<HTMLElement>(null)
  // React Bits Pill Nav and Dock, using measured label widths and native focus.
  useLayoutEffect(() => {
    const node = nav.current
    if (!node) return
    const move = (el: HTMLElement | null) => {
      node.style.setProperty('--nav-x', (el?.offsetLeft ?? 0) + 'px')
      node.style.setProperty('--nav-w', (el?.offsetWidth ?? 0) + 'px')
    }
    const reset = () => move(node.querySelector('[aria-current]'))
    const enter = (event: Event) => {
      if (event.target instanceof Element) {
        const target = event.target.closest('button')
        if (target) move(target)
      }
    }
    const resize = new ResizeObserver(reset)
    resize.observe(node)
    reset()
    node.addEventListener('pointerover', enter)
    node.addEventListener('pointerleave', reset)
    node.addEventListener('focusin', enter)
    node.addEventListener('focusout', reset)
    return () => {
      resize.disconnect()
      node.removeEventListener('pointerover', enter)
      node.removeEventListener('pointerleave', reset)
      node.removeEventListener('focusin', enter)
      node.removeEventListener('focusout', reset)
    }
  }, [root])
  useEffect(() => {
    const open = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k' || disabled) return
      if (document.querySelector('.profile-modal-overlay,.match-session-overlay,.speed-session-overlay,.blaster-session-overlay')) return
      event.preventDefault()
      onMode(mode ? null : 'search')
    }
    document.addEventListener('keydown', open)
    return () => document.removeEventListener('keydown', open)
  }, [disabled, mode, onMode])
  return (
    <>
      <header className="studio-top">
        <div className="studio-top-inner">
          <div className="studio-brand-slot">
            <button className="studio-mark" aria-label="LEO Study home" onClick={() => onChoose('/home')}><Wordmark /></button>
            {milestone}
          </div>
          <nav ref={nav} className="studio-tabs" aria-label="Main">
            {mainItems.map(item => (
              <button key={item.path} aria-current={root === item.path ? 'page' : undefined}
                onClick={() => onChoose(item.path)}>{item.label}</button>
            ))}
          </nav>
          <div className="studio-controls">
            <button type="button" className="studio-search" onClick={() => onMode('search')}
              aria-keyshortcuts="Control+k Meta+k" title="Search pages and codes (Ctrl or ⌘ K)" aria-label="Search pages and codes">
              <StudioIcon name="search" />
              <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
            </button>
            {children}
          </div>
        </div>
      </header>
      <nav className="studio-dock" aria-label="Mobile navigation">
        {dockItems.map(item => (
          <button key={item.path} aria-current={root === item.path ? 'page' : undefined}
            onClick={() => onChoose(item.path)}>
            <StudioIcon name={item.icon} />{item.path === '/leaderboards' ? 'Ranks' : item.label}
          </button>
        ))}
        <button onClick={() => onMode('menu')} aria-expanded={mode === 'menu'}
          aria-current={!dockItems.some(item => item.path === root) ? 'page' : undefined}>
          <StudioIcon name="more" />More
        </button>
      </nav>
      {mode && <Launcher mode={mode} close={() => onMode(null)} choose={onChoose} codes={codes} selectCode={onCode} />}
    </>
  )
}

function Launcher({ mode, codes, close, choose, selectCode }: {
  mode: NonNullable<Props['mode']>
  codes: Section[]
  close: () => void
  choose: Props['onChoose']
  selectCode: Props['onCode']
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const search = query.toLowerCase().trim()
  const available = mode === 'start' ? items.flatMap(item => {
    if (item.path === '/scenarios') return [{ ...item, group: 'Study' }]
    return ['Study', 'Games'].includes(item.group) ? [item] : []
  }) : items.filter(item => {
    if (search) return [item.label,item.terms,item.group].join(' ').toLowerCase().includes(search)
    if (mode === 'menu') return !dockItems.includes(item)
    return true
  })
  const results = available.map(item => ({ ...item, select: () => choose(item.path) }))
  if (search) {
    const prefixes = { penal: 'Penal', hs: 'Health & Safety', vehicle: 'Vehicle' }
    codes.filter(codeMatcher(search))
      .slice(0, 18).forEach(code => {
        results.push({
          path: code.codeSet + code.sectionNumber, icon: 'library', group: 'Code library',
          label: prefixes[code.codeSet] + ' ' + code.sectionNumber + ' · ' + code.title, select: () => selectCode(code),
        })
      })
  }
  const title = mode === 'start' ? 'Start a session' : mode === 'menu' ? 'More' : 'Search'
  const searching = mode === 'search'
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    if (mode === 'search') element.querySelector('input')?.focus()
    else element.querySelector('button')?.focus()
    return () => element.close()
  }, [mode])
  const pick = (i: number) => {
    if (!results[i]) return
    close()
    results[i].select()
  }
  return (
    <dialog ref={dialog} className="studio-dialog" aria-label={title}
      onCancel={event => { event.preventDefault(); close() }}
      onClick={event => { if (event.target === event.currentTarget) close() }}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing) return
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
          event.preventDefault()
          pick(index)
        }
        if (!results.length || !['ArrowDown','ArrowUp'].includes(event.key)) return
        event.preventDefault()
        const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length
        setIndex(next)
        const row = document.getElementById('jump-' + next)
        row?.scrollIntoView({ block: 'nearest' })
        if (!(event.target instanceof HTMLInputElement)) row?.focus()
      }}>
      <div className="studio-menu">
        <div className="studio-menu-head">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}><StudioIcon name="close" /></button>
        </div>
        {mode !== 'start' && (
          <label className="jump-search">
            <StudioIcon name="search" />
            <input type="search" autoComplete="off" aria-label="Search pages and codes"
              role={searching ? 'combobox' : undefined} aria-expanded={searching || undefined}
              aria-controls="jump-results" aria-autocomplete={searching ? 'list' : undefined}
              aria-activedescendant={searching && results[index] ? 'jump-' + index : undefined}
              placeholder="Find a page, game or code…" value={query}
              onChange={event => {
                setIndex(0)
                setQuery(event.target.value)
                dialog.current?.querySelector('.jump-list')?.scrollTo(0,0)
              }} />
          </label>
        )}
        {results.length === 0 && <p role="status">No matches. Try a code number or a shorter name.</p>}
        <div className="jump-list" id="jump-results" role={searching ? 'listbox' : undefined}
          aria-label={searching ? 'Search results' : undefined}>
          {results.map((item, i) => (
            <div key={item.path} role={searching ? 'none' : undefined}>
              {results[i-1]?.group !== item.group && <h3 aria-hidden={searching}>{item.group}</h3>}
              <button id={'jump-' + i} data-highlight={index === i}
                role={searching ? 'option' : undefined} aria-selected={searching ? index === i : undefined}
                tabIndex={searching ? -1 : undefined}
                onFocus={() => setIndex(i)} onClick={() => pick(i)}>
                <StudioIcon name={item.icon} /><span>{item.label}</span>
                <StudioIcon name={searching && i === index ? 'enter' : 'right'} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </dialog>
  )
}
