import { memo, useId } from 'react'
import { palette } from './rankColors'

// The inner motif is large enough to survive the small badge in the profile header.
// Each set from Solstice on also gets its own silhouette outside the central stone.
function motif(n: number, light: string, shade: string) {
  switch (n) {
    case 1: return <path d="M32 16 43 46 32 40 21 46ZM32 24 26 40 32 36Z" fillRule="evenodd" />
    case 2: return <path d="M33 17H44L34 29H43L22 49 28 34H20Z" />
    case 3: return <>
      <path d="M32 14 35 28 47 32 35 35 32 50 29 35 17 32 29 28Z"/>
      <path d="M21 20 27 24 25 26ZM43 20 37 24 39 26ZM21 44 27 40 25 38ZM43 44 37 40 39 38Z" fill={light} />
    </>
    case 4: return <>
      <path d="M16 39 29 19 36 31 40 26 49 39 40 33 35 39 28 28Z"/>
      <path d="M17 42Q25 36 34 41T48 41Q43 48 32 44T17 42" fill={light} />
    </>
    case 5: return <path d="M16 23H49L40 30H26ZM23 33H39L33 39H28ZM17 26 24 31 32 42 31 49Z" />
    case 6: return <path d="M16 37C23 36 22 17 38 21Q46 23 48 32C43 26 36 28 37 34Q38 39 48 38C42 48 30 46 25 39Q31 42 36 40 28 37 32 29C26 32 25 42 16 37Z" />
    case 7: return <>
      <path d="M20 34a12 12 0 0 1 24 0ZM17 36H47L45 39H19ZM21 41H43L39 44H25Z"/>
      <path d="M31 15h2v5h-2zm-9 3 3 4-2 1-3-4zm20 0-3 4 2 1 3-4z" fill={light}/>
    </>
    case 8: return <>
      <path d="M16 34Q22 15 37 20L34 15 48 25 35 30 38 25Q26 21 16 34Z" fill="#81bbff"/>
      <path d="M48 30Q42 49 27 44L30 49 16 39 29 34 26 39Q38 43 48 30Z" fill="#ff8876"/>
      <circle cx="32" cy="32" r="3.5" fill="#fff4da"/>
    </>
    case 9: return <>
      <path d="M16 28 23 20H41L48 28 32 46Z" />
      <path d="M16 28H48L32 46ZM23 20 26 28 32 20 38 28 41 20" fill={shade}/>
      <path d="M26 28H38L32 46Z" fill={light} />
      <path d="M16 28H48" stroke="white" strokeWidth=".8"/>
    </>
    case 10: return <>
      <path d="M19 19 32 26 45 19 38 32 45 45 32 38 19 45 26 32Z" fill={shade}/>
      <path d="M32 14 36 28 49 32 36 36 32 50 28 36 15 32 28 28Z" />
      <path d="M32 14V32H49L36 28ZM32 50V32H15L28 36Z" fill="#fff5d9"/>
      <circle cx="32" cy="32" r="3" fill="#5f3a26"/>
    </>
    case 11: return <g fill="none" strokeWidth="3.6">
      <path d="M20 21C39 15 25 49 44 43" stroke={light}/>
      <path d="M20 43C39 49 25 15 44 21" stroke="#aa85ff"/>
      <path d="M24 26H40M24 38H40" opacity=".6" stroke={shade} strokeWidth="1.7"/>
    </g>
    case 12: return <>
      {Array.from({ length: 12 }, (_, i) => <path key={i} transform={'rotate(' + 30 * i + ' 32 32)'} d="M32 14l2.2 9h-4.4Z"/>)}
      <circle cx="32" cy="32" r="7" fill="#ffce7a"/><path d="M25 32a7 7 0 0 1 14 0" fill="#fff3cf"/>
    </>
    case 13: return <>
      <path d="M32 31 27 45H37ZM32 17 35 26H29Z" />
      <circle cx="32" cy="30" r="3.3" fill="#effff6"/>
      <path d="M25 24Q19 30 25 36M39 24Q45 30 39 36M22 20Q12 30 22 40M42 20Q52 30 42 40" fill="none" stroke={light} strokeWidth="2.4" strokeLinecap="round"/>
    </>
    case 14: return <>
      {Array.from({ length: 8 }, (_, i) => <g key={i} transform={'rotate(' + 45 * i + ' 32 32)'}>
        <path d="M32 14 38 26 32 32Z" fill={i % 2 ? '#a6adff' : '#ffaed5'}/>
        <path d="M32 14 26 26 32 32Z" fill={i % 2 ? '#735bd5' : '#c34f9b'}/>
      </g>)}
      <path d="M32 19 35 29 45 32 35 35 32 45 29 35 19 32 29 29Z" fill="#fff" />
    </>
    case 15: return <>
      <circle cx="32" cy="32" r="14" fill={light}/>
      <circle cx="35" cy="30" r="13" fill="#090e1a"/>
      <ellipse cx="32" cy="32" rx="20" ry="5.5" transform="rotate(-29 32 32)" stroke={light} strokeWidth="1.5" fill="none"/>
      <path d="M36 17 38 22 43 24 38 25 36 30 35 25 29 24 35 22Z" fill="#fff8e3"/>
    </>
  }
}

export const RankMedal = memo(function RankMedal({ rankKey, className = '' }: { rankKey: string; className?: string }) {
  const id = useId()
  if (!Object.hasOwn(palette, rankKey)) return null
  const n = Number(rankKey.slice(-2))
  const [light, shade, stone] = palette[rankKey as keyof typeof palette]
  const metal = 'url(#' + id + '-rim)'
  const enamel = 'url(#' + id + '-stone)'
  const winged = n >= 10
  const bezel = n < 4 ? 'M32 7a25 25 0 1 1 0 50 25 25 0 1 1 0-50'
    : n < 7 ? 'M32 4 51 13 60 32 51 51 32 60 13 51 4 32 13 13Z'
      : n < 10 ? 'M32 3 57 18 57 46 32 61 7 46 7 18Z'
        : 'M32 3 42 10 55 14 57 30 51 46 32 61 13 46 7 30 9 14 22 10Z'
  return (
    <svg viewBox={winged ? '-11 -2 86 68' : '0 0 64 64'} aria-hidden="true" focusable="false"
      className={'rank-medal ' + className} fill={metal} data-rank={n}>
      <defs>
        <linearGradient id={id + '-rim'} x1="15%" x2="66%" y1="0%" y2="98%">
          <stop stopColor={shade}/><stop offset=".25" stopColor="#fff"/><stop offset=".4" stopColor={light}/>
          <stop offset=".61" stopColor={shade}/><stop offset=".85" stopColor={light}/><stop offset="1" stopColor={shade}/>
        </linearGradient>
        <radialGradient id={id + '-stone'} cx=".35" cy=".05" r="1.08">
          <stop stopColor={stone}/><stop offset=".85" stopColor="#0b1020"/><stop offset="1" stopColor={stone}/>
        </radialGradient>
      </defs>
      {winged && [false, true].map(mirror => (
        <g key={String(mirror)} transform={mirror ? 'translate(64) scale(-1 1)' : undefined}>
          {n === 10 && <path d="M-8 23 16 19 19 46 4 34Z"/>}
          {n === 11 && <path d="M-9 17 21 24 17 43 2 37 10 34 -2 31 -6 26 9 29 -4 23Z"/>}
          {n > 11 && <>
            <path d="M-10 12Q-3 18 15 17L23 47 3 39 -5 29 8 32 -5 25Z" stroke={shade} strokeWidth=".7"/>
            <path d="M-10 12 0 23 17 28 3 27 9 34 -5 29 6 38 17 39 8 21Z" fill={light}/>
            <path d="M-6 19 9 24 10 27ZM0 33 12 36 14 40Z" fill={stone}/>
          </>}
          {n > 13 && <path d="M-4 6 24 19 11 17ZM5 45 19 48 25 57Z" fill={light}/>}
        </g>
      ))}
      <path d={bezel} stroke={shade} strokeWidth=".7" />
      <path d={bezel} transform="translate(32 32) scale(.881) translate(-32 -32)" fill={enamel} stroke="#101527" strokeWidth="1"/>
      {n >= 7 && <circle cx="32" cy="32" r="21" fill="none" stroke={metal} strokeWidth="1.4" strokeDasharray={n >= 10 ? '2 1' : '21 1'}/>}
      {n >= 10 && [8,56].map(y => <path key={y} d="M0-4 4 0 0 4-4 0Z" transform={'translate(32 ' + y + ')'} stroke={metal} fill={light} strokeWidth="1.2"/>)}
      {motif(n, light, shade)}
      {n === 15 && <>
        <ellipse cx="32" cy="32" rx="38" ry="24" transform="rotate(-30 32 32)" stroke="#ffdfa1" fill="none" strokeWidth=".9"/>
        <circle cx="65" cy="13" r="2.1" fill="#fff1c7"/>
      </>}
    </svg>
  )
})
