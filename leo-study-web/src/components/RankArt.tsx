import { memo, useId } from 'react'
import { BannerPicture } from './ProfileBanner'
import { palette } from './rankColors'
import './RankArt.css'

type Rank = keyof typeof palette
type Props = { rankKey?: string | null }

function knownRank(key: Props['rankKey']): key is Rank {
  return typeof key === 'string' && Object.hasOwn(palette, key)
}

function series(n: number, point: (index: number) => string) {
  return Array.from({ length: n }, (_, i) => point(i)).join(' ')
}

function polar(radius: number, angle: number) {
  const rad = Math.PI * angle / 180
  return (radius * Math.cos(rad)).toFixed(2) + ' ' + (radius * Math.sin(rad)).toFixed(2)
}

function ripple(waves: number, offset: number) {
  return 'M' + series(120, i => polar(56 + 3.75 * Math.cos((i * waves + offset) * Math.PI / 60), 3 * i)) + 'Z'
}

// Reuse the geometry on every avatar, including long leaderboard lists.
const dune = ripple(3, 0)
// Raise the interlaced bands only on diagonals, leaving space at six
// o'clock for the separate medal. The photo stays inside radius 50.
function weave(count: number, offset: number, length: number) {
  return 'M' + series(181, i => {
    const angle = i * 2
    const sine = Math.sin(angle * Math.PI / 90)
    const flare = (count === 2 ? Math.max(0, sine * offset) : sine) ** 8
    const twist = count === 2 ? -sine : Math.cos(count * angle * Math.PI / 180)
    return polar(56 + length * flare + 2.8 * twist * offset, angle)
  }) + 'Z'
}
const coilA = weave(8, 1, 6.5)
const coilB = weave(8, -1, 6.5)
const silkA = weave(2, 1, 18)
const silkB = weave(2, -1, 18)
const flutes = series(9, i => {
  const angle = (i - 4) * 4
  return 'M' + polar(55, angle) + 'L' + polar(69 - angle * angle * .031, angle)
})
const engraving = series(36, i => {
  const angle = i * 2.8 - 5
  return 'M' + polar(57, angle) + 'L' + polar(60.7, angle + 1)
})
const cuts = series(24, i => 'M' + polar(53, i * 15) + 'L' + polar(59, i * 15 + 6))
const tickMarks = series(60, i => 'M' + polar(i % 5 ? 57 : 54, i * 6) + 'L' + polar(60.5, i * 6))
const sunBands = series(7, i => {
  const y = 3 + i * 7
  const outer = Math.sqrt(60 ** 2 - y ** 2)
  const inner = Math.sqrt(53 ** 2 - y ** 2)
  return `M${-outer} ${y}H${-inner}M${inner} ${y}H${outer}`
})

function frame(rank: Rank, id: string) {
  const ink = 'url(#' + id + ')'
  const bevel = 'url(#' + id + '-bevel)'
  const [first, second] = palette[rank]
  // Angular dash lengths stay constant across concentric bands.
  const ring = (radius: number, width: number, dash?: string, turn = 0, color = ink) => (
    <circle r={radius} pathLength="360" strokeWidth={width} strokeDasharray={dash}
      strokeDashoffset={-turn} stroke={color} />
  )
  switch (rank) {
    case 'rank_01':
      return <>{ring(53, 4)}{ring(58, 1.35, undefined, 0, first)}</>
    case 'rank_02':
      return <>{ring(52.5, 3)}<path d={cuts} stroke={first} strokeWidth="3.5" />{ring(59.5, 1.8)}</>
    case 'rank_03':
      return <>{ring(52.5, 3)}<g strokeLinecap="round">{ring(59, 4.3, '.1 14.9')}</g></>
    case 'rank_04':
      return <>
        {ring(52, 2, undefined, 0, second)}
        <path d={dune} stroke={ink} strokeWidth="3.8" />
        <path d={dune} transform="rotate(60)" stroke={first} strokeWidth="1.5" />
      </>
    case 'rank_05':
      return <>
        {ring(53.5, 5, '79 11', 6)}
        {ring(59, 4.5, '42 48', -21, first)}
      </>
    case 'rank_06':
      return <>
        <circle cy="-3.8" r="55.7" stroke={second} strokeWidth="3" />
        <circle cy="3.8" r="55.7" stroke={ink} strokeWidth="4" />
        {ring(56, 1.5, '58 122', 61, first)}
      </>
    case 'rank_07':
      return <>
        {ring(52, 2.5)}
        {ring(56.8, 7, '180 180', 180)}
        {ring(60.8, 1.5, '126 234', 207, first)}
        {ring(55, 1.3, '180 180', 180, '#ad6032')}
        <path d={sunBands} stroke={second} strokeWidth="4" />
        {ring(56, 4.5, '61 299', 59.5, first)}
      </>
    case 'rank_08':
      return <>
        {ring(53.5, 5, '170 190', 56, second)}
        {ring(53.5, 5, '170 190', 236, first)}
        {ring(59, 3.5, '114 246', 214, second)}
        {ring(59, 3.5, '114 246', 34, first)}
        {[46, 226].map((angle, i) => (
          <g key={angle} transform={`rotate(${angle})`}>
            <path d="M58 -16Q72 1 49 32" stroke={i ? first : second} strokeWidth="1.8" />
            <circle cx="63" r="4.8" fill={i ? first : second} stroke="#192235" strokeWidth="1.4" />
            <circle cx="62" cy="-1" r="1.7" fill="white" />
          </g>
        ))}
      </>
    case 'rank_09':
      return (
        <g transform="rotate(15)">
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 30})`}>
              <path d="M61 0 52.83 30.5 51.5 0Z" fill={ink} />
              <path d="M51.5 0 52.83 30.5 44.6 25.75Z" fill={second} />
            </g>
          ))}
          {[30, 120, 210, 300].map(angle => (
            <g key={angle} transform={`rotate(${angle})`}>
              <path d="M54 -24 67 0 54 24 61 0Z" fill={ink} />
              <path d="M54 -24 67 0 61 0Z" fill="#efffff" />
            </g>
          ))}
          {ring(51.5, 1.7, undefined, 0, first)}
        </g>
      )
    case 'rank_10':
      return <>
        {ring(52, 2.6)}
        {ring(54, 1, undefined, 0, second)}
        <path d={tickMarks} stroke={first} strokeWidth="1.9" />
        {ring(56.7, 8, '6 84', -3)}
        {[45, 135, 225, 315].map(angle => (
          <g key={angle} transform={`rotate(${angle})`}>
            <path d="M55 -9 63 -6 66 0 63 6 55 9 53 0Z" fill={ink} stroke="#422f23" />
            <circle cx="59" r="2.6" fill="#312519" stroke={first} strokeWidth=".75" />
          </g>
        ))}
      </>
    case 'rank_11':
      return <>
        {ring(51, 1.6, undefined, 0, first)}
        <path d={coilB} stroke={bevel} strokeWidth="3.7" />
        <path d={coilA} stroke="#211a3c" strokeWidth="6.2" />
        <path d={coilA} stroke={ink} strokeWidth="5.1" />
        <path d={coilA} stroke="#f0e4ff" strokeWidth="1.2" />
        {[45, 135, 225, 315].map(angle => (
          <g key={angle} transform={`rotate(${angle})`}>
            <circle cx="63.5" r="4" fill="#211a3c" stroke={first} strokeWidth="1.3" />
            <circle cx="63.5" r="2.1" fill="#edeaff" />
          </g>
        ))}
      </>
    case 'rank_12':
      return <>
        {ring(52, 2.6)}
        {ring(55.5, 2.4, undefined, 0, second)}
        {ring(59, 4, '47 43', -23.5, bevel)}
        {ring(60, 1.2, '46 44', -23, first)}
        {[45, 135, 225, 315].map(angle => (
          <g key={angle} transform={`rotate(${angle})`}>
            <path d="M52 -20Q86 0 52 20Q59 0 52 -20Z" fill="#632d1c" />
            <path d={flutes} stroke={ink} strokeWidth="3.2" />
            <path d="M52 -20Q86 0 52 20" stroke="#ffe4b0" strokeWidth="1.4" />
          </g>
        ))}
        <g className="rank-art-glint">{ring(55.5, 2.6, '14 166', 20, '#fffcdf')}</g>
      </>
    case 'rank_13':
      return <>
        {ring(51.5, 2.3, '38 7', 26, first)}
        {ring(55.2, 3.3, '1 4', 0, second)}
        {ring(59.2, 3.6, '28 62', -14)}
        {[45, 135, 225, 315].map(angle => (
          <g key={angle} transform={`rotate(${angle})`}>
            <path d="M50 -22 61 -19 66 -11V11L61 19 50 22 53 8V-8Z" fill="#123432" stroke={first} strokeWidth="1" />
            <path d="M50 -22 61 -19 66 -11 59 -14Z M50 22 61 19 66 11 59 14Z" fill={ink} />
            <path d="M59 -14 66 -11V11L59 14Z" fill={bevel} />
            <path d="M54 -10V10" stroke="#6affda" strokeWidth="1.8" />
            <path d="M65 -7H70V7H65Z" fill={ink} stroke="#173233" strokeWidth="1.2" />
            <path d="M67 -5V5" stroke="#eaffee" strokeWidth="1.4" />
          </g>
        ))}
        <g className="rank-art-glint">{ring(51.5, 2.4, '10 80', -5, '#ebfff5')}</g>
      </>
    case 'rank_14':
      return <>
        {ring(50.8, 1.3, undefined, 0, first)}
        <path d={silkA} stroke={bevel} strokeWidth="6" />
        <path d={silkA} stroke="#dcd2ff" strokeWidth="1.2" />
        <path d={silkB} stroke="#261539" strokeWidth="8" />
        <path d={silkB} stroke={ink} strokeWidth="6.2" />
        <path d={silkB} stroke="#ffe6f8" strokeWidth="1.25" />
        <path d={silkA} stroke={bevel} strokeWidth="6" pathLength="360" strokeDasharray="27 63" strokeDashoffset="13.5" />
        <path d={silkA} stroke="#dcd2ff" strokeWidth="1.2" pathLength="360" strokeDasharray="27 63" strokeDashoffset="13.5" />
        <path className="rank-art-glint" d={silkB} pathLength="360" strokeDasharray="12 168" stroke="#fff5ff" strokeWidth="2.6" />
      </>
    case 'rank_15':
      return <>
        {ring(52.4, 4.5)}
        {ring(51, 1.1, undefined, 0, '#fff9df')}
        {ring(54.2, .9, undefined, 0, '#a4733f')}
        {ring(55.5, 1, '119 61', -12, second)}
        {ring(58.9, 5.4, '103 77', -8, bevel)}
        <path d={engraving} stroke="#493925" strokeWidth=".86" opacity=".64" />
        <path d={engraving} transform="rotate(180)" stroke="#493925" strokeWidth=".86" opacity=".64" />
        {ring(61, 1.3, '103 77', -8, ink)}
        <g clipPath={`url(#${id}-outside)`}>
          <ellipse rx="77" ry="23" transform="rotate(-43)" stroke="#17121d" strokeWidth="6.5" />
          <ellipse rx="77" ry="23" transform="rotate(-43)" stroke={ink} strokeWidth="4.6" />
          <ellipse rx="77" ry="23" transform="rotate(-43)" stroke="#fff7d0" strokeWidth="1.2" />
          <ellipse rx="70" ry="33" transform="rotate(-37)" stroke={second} strokeWidth="2.4" />
          <ellipse rx="70" ry="33" transform="rotate(-37)" stroke="#fff7d0" strokeWidth=".9" />
        </g>
        <g transform="translate(-46 -46) rotate(-42)">
          <circle r="10.5" fill="#111421" stroke={bevel} strokeWidth="1.9" />
          <circle r="8.1" fill={ink} />
          <circle cx="2.4" cy="-1" r="7.3" fill="#202535" />
          <path d="M-19 0Q0 7 19 0" stroke={ink} strokeWidth="1.7" />
          <circle cx="14.5" cy="1.4" r="2.2" fill="#fff5d7" />
        </g>
        <path d="M31 51Q53 53 58 7M7 58Q44 58 56 17" stroke={ink} strokeWidth="1.55" />
        <circle cx="43.8" cy="46.7" r="4.75" fill={ink} stroke="#392b18" strokeWidth="1.35" />
        <circle cx="42.9" cy="46" r="2.4" fill="#fff9dc" />
        <g className="rank-art-glint">{ring(52.4, 3.9, '12 168', 8, '#fffdf5')}</g>
      </>
  }
}

export const RankFrame = memo(function RankFrame({ rankKey }: Props) {
  const id = useId()
  if (!knownRank(rankKey)) return null
  const [first, second, dark] = palette[rankKey]
  const polished = rankKey >= 'rank_11'
  const edge = rankKey === 'rank_15' ? '#b7c6de' : second
  return (
    <svg aria-hidden="true" focusable="false" className="rank-art-frame" viewBox="-62 -62 124 124" fill="none">
      <defs>
        <linearGradient id={id} x1="15%" y1="0%" x2="80%" y2="100%">
          <stop stopColor={first} />
          <stop offset=".2" stopColor="#fff" stopOpacity=".97" />
          <stop offset=".43" stopColor={first} />
          {polished && <stop offset=".51" stopColor={dark} />}
          <stop offset=".65" stopColor={rankKey === 'rank_14' ? '#ed95cd' : second} />
          {polished && <stop offset=".82" stopColor="#fff7e9" />}
          <stop offset="1" stopColor={first} />
        </linearGradient>
        {polished && (
          <linearGradient id={id + '-bevel'} x1="100%" y1="15%" x2="0%" y2="80%">
            <stop stopColor={edge} />
            <stop offset=".2" stopColor="#efefff" />
            <stop offset=".35" stopColor={edge} />
            <stop offset=".49" stopColor={dark} />
            <stop offset=".62" stopColor={edge} />
            <stop offset=".77" stopColor="#f9f6ff" />
            <stop offset="1" stopColor={edge} />
          </linearGradient>
        )}
        {rankKey === 'rank_15' && (
          <clipPath id={id + '-outside'}>
            <path clipRule="evenodd" d="M-62 -62H62V62H-62ZM-55 0A55 55 0 1 0 55 0A55 55 0 1 0-55 0Z" />
          </clipPath>
        )}
      </defs>
      <circle r="53.5" stroke="#101522" strokeWidth="8.5" />
      {frame(rankKey, id)}
    </svg>
  )
})

// The prints are drawn on a 400 × 104 spread. The optical center is on
// the right, near (316, 52), so both tall cards and wide headers can crop.
function print(rank: Rank) {
  const [first, second] = palette[rank]
  switch (rank) {
    case 'rank_01':
      return <>
        <circle cx="306" cy="58" r="35" fill={first} opacity=".1" />
        <path d="M86 58H400M306 0V104" stroke={first} opacity=".34" strokeWidth=".6" />
        {[35, 40, 58, 66, 90, 102, 122].map((r, i) =>
          <circle key={r} cx="306" cy="58" r={r} stroke={i % 2 ? second : first}
            strokeWidth={i === 2 ? 1.8 : .85} opacity={1 - i * .084} />)}
        <circle cx="364" cy="58" r="3" fill={first} />
      </>
    case 'rank_02':
      return (
        <g transform="skewX(-32)">
          <path d="M272 0H313V104H272ZM384 0H415V104H384Z" fill={second} opacity=".28" />
          <path d={series(38, i => `M${192 + i * 7} 0v104`)} stroke={first} strokeWidth=".85" opacity=".56" />
          <path d="M313 0H326V104H313ZM345 0H349V104H345ZM415 0H422V104H415Z" fill={first} />
          <path d="M353 0H384V104H353Z" fill={second} />
          <path d="M353 0H384L353 104Z" fill={first} opacity=".52" />
        </g>
      )
    case 'rank_03':
      return (
        <g transform="translate(326 49) rotate(-26)">
          <circle r="23" fill={second} opacity=".22" />
          <circle r="22" stroke={first} strokeWidth=".9" />
          {[34, 43, 57, 76, 99, 126].map((r, i) =>
            <ellipse key={r} rx={r * 1.55} ry={r * .88} stroke={i % 2 ? second : first}
              strokeLinecap="round" strokeDasharray={i % 2 ? undefined : '.1 6.3'} strokeWidth={i % 2 ? .75 : 2.2} />)}
          <circle cx="-65" cy="8" r="5.3" fill={first} />
          <circle cx="46" cy="25" r="2.5" fill={first} />
          <circle r="3.4" fill={first} />
        </g>
      )
    case 'rank_04':
      return <>
        <path d="M120 105Q230 -10 284 57T410 22V110Z" fill={second} opacity=".42" />
        <path d={series(25, i => `M97 ${58 + i * 3} C245 ${-150 + i * 11} 280 ${173 - i * 1.4} 406 ${-27 + i * 3.8}`)}
          stroke={first} strokeWidth=".8" opacity=".87" />
        <path d={series(12, i => `M102 ${83 + i * 4} C227 ${145 + i * 3} 316 ${-33 + i * 4} 411 ${20 + i * 3}`)}
          stroke={second} strokeWidth="1" />
      </>
    case 'rank_05':
      return (
        <g transform="rotate(-34 308 52)">
          {Array.from({ length: 11 }, (_, i) => (
            <rect key={i} x={165 + i * 25} y={i % 2 ? -74 : 5 - (i % 3) * 23} width="16" height={i % 2 ? 145 - i * 4 : 122}
              rx="8" fill={i % 2 ? second : first} opacity={i % 3 ? .54 : .94} />
          ))}
          <path d="M260 -50V61M335 26v114M385 -44V89" stroke="#d3dfff" strokeWidth="1.4" />
        </g>
      )
    case 'rank_06':
      return <>
        <path d="M107 103C241 113 264 -63 343 55S406 40 438 44V105Z" fill={first} opacity=".14" />
        <path d={series(16, i => `M88 ${49 + i * 4} C257 ${177 - i * 6} 264 ${-125 + i * 5} 345 ${20 + i * 2} Q380 ${95 + i * 3} 414 ${22 + i * 3}`)}
          stroke={first} strokeWidth=".95" />
        <path d={series(14, i => `M140 ${52 + i * 3} C255 ${-55 + i * 4} 285 ${192 - i * 4} 409 ${26 - i * 4}`)}
          stroke={second} strokeWidth="1.3" />
      </>
    case 'rank_07':
      return <>
        <circle cx="314" cy="62" r="55" stroke={second} strokeWidth=".8" />
        <circle cx="314" cy="62" r="72" stroke={second} strokeWidth=".6" opacity=".7" />
        <path d="M272 60a42 42 0 0 1 84 0Z" fill={first} />
        <path d="M0 63H400V104H0Z" fill="#211b21" />
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d={`M${272 + i * i * .6} ${65 + i * 5}h${84 - i * i * 1.2}`}
            stroke={i < 3 ? first : second} strokeWidth={4 - i * .4} />
        ))}
        <path d="M71 60H400M210 70H257M360 70H400M127 85H268M357 95H397" stroke={second} strokeWidth=".8" />
      </>
    case 'rank_08':
      return <>
        <path d="M80 117C192 111 283 -44 419 71" stroke={first} strokeWidth="13" opacity=".27" />
        <path d="M80 -20C174 -4 285 143 398 58" stroke={second} strokeWidth="13" opacity=".3" />
        <path d="M64 116C196 116 279 -44 419 71M83 74C188 67 289 -75 423 45" stroke={first} strokeWidth="1.7" />
        <path d="M89 -20C169 -4 285 143 398 58M110 -35C173 2 281 189 429 66" stroke={second} strokeWidth="1.7" />
        <circle cx="297" cy="30.25" r="5" fill={first} />
        <circle cx="329" cy="84.14" r="5" fill={second} />
      </>
    case 'rank_09':
      return <>
        <path d="M160 105 240 10 284 -5 356 5 413 74 400 105Z" fill={second} opacity=".54" />
        <path d="M283 -5 308 65 377 17Z" fill={first} />
        <path d="M241 9 308 65 283 -5ZM308 65 377 17 406 74Z" fill={second} />
        <path d="M177 104 241 9 263 76ZM308 65 406 74 366 109Z" fill={first} opacity=".65" />
        <path d="M222 109 241 9 308 65 264 109ZM308 65 301 109 366 109Z" fill="#132445" opacity=".65" />
        <path d="M177 104 241 9 308 65 377 17 406 74 308 65 366 109M241 9 222 109M264 109 308 65 283 -5"
          stroke="#e1f9ff" strokeWidth=".8" opacity=".67" />
      </>
    case 'rank_10':
      return (
        <g transform="translate(318 52)">
          <circle r="45" stroke={first} />
          <circle r="59" stroke={second} strokeWidth=".5" />
          <circle r="68" stroke={second} strokeWidth=".6" />
          <path d="M-201 0H89M0 -54V54" stroke={first} strokeWidth=".7" />
          <g transform="scale(.86)"><path d={tickMarks} stroke={first} strokeWidth="1.4" /></g>
          <g transform="rotate(-29)" stroke={first} strokeWidth=".7">
            {[12, 25, 37].map(r => <ellipse key={r} rx={r} ry="45" />)}
            <path d="M-45 0H45M-41 -18Q0 -24 41 -18M-41 18Q0 24 41 18M-30 -33Q0 -40 30 -33M-30 33Q0 40 30 33" />
          </g>
          <circle cx="-68" cy="0" r="3" fill={first} />
        </g>
      )
    case 'rank_11':
      return (
        <g transform="translate(312 52) rotate(-20)">
          {Array.from({ length: 26 }, (_, i) => (
            <ellipse key={i} cx={i * 8 - 115} rx={32 + Math.cos(i / 5) * 13} ry="51"
              transform={`rotate(${i * 5 - 45} ${i * 8 - 115} 0)`}
              stroke={i % 6 === 0 ? '#f1e6ff' : i % 3 ? first : second}
              strokeWidth={i % 6 === 0 ? 1.35 : 1} opacity=".9" />
          ))}
        </g>
      )
    case 'rank_12':
      return (
        <g transform="translate(325 81) rotate(-16)">
          {Array.from({ length: 22 }, (_, i) => (
            <circle key={i} r={14 + i * 5.7} cx={-i * 1.6} stroke={i % 4 ? first : second}
              strokeWidth={i % 6 === 0 ? 3.5 : .9} opacity={1 - i * .022} />
          ))}
          <circle r="14" fill={first} />
          <path d="M-14 0a14 14 0 0 1 28 0" stroke="#fff1cf" strokeWidth="1.8" />
        </g>
      )
    case 'rank_13':
      return (
        <g transform="translate(321 52)">
          <path d="M-195 0H89M0 -56V56M-100 -38H-37V38H116" stroke={second} opacity=".6" strokeWidth=".65" />
          {[19, 29, 41, 60, 82, 101].map((r, i) =>
            <circle key={r} r={r} pathLength="360" stroke={i % 2 ? second : first} strokeWidth={i % 2 ? 2.4 : 1.1}
              strokeDasharray={i % 2 ? '42 18' : '1 4'} strokeDashoffset={i * 15} />)}
          <path d="M-5 0H5M0 -5V5M-108 0H-94M54 0H66" stroke={first} strokeWidth="3" />
          <path d="M0 0 50 -32A60 60 0 0 1 60 0Z" fill={first} opacity=".34" />
          <path d="M0 0 50 -32" stroke="#e0ffe6" />
          <circle cx="50" cy="-32" r="4" fill="#c2ffdc" />
          <circle cx="50" cy="-32" r="8" stroke={first} />
          <path d="M-49 29h16v3h-16zm0 6h8v3h-8z" fill={first} />
        </g>
      )
    case 'rank_14':
      return <>
        <path d={series(19, i => `M124 ${100 - i * 4} C275 ${-184 + i * 12} 244 ${227 - i * 7} 425 ${12 + i * 1.2}`)}
          stroke={second} strokeWidth="1.8" />
        <path d={series(20, i => `M116 ${32 + i * 2} C318 ${214 - i * 6} 256 ${-121 + i * 4} 423 ${56 + i * 3}`)}
          stroke={first} strokeWidth="1.3" />
        <path d="M116 32C318 214 256 -121 423 56" stroke="#ffe5f2" strokeWidth="1.35" />
      </>
    case 'rank_15':
      return (
        <g transform="translate(316 51) rotate(-22)">
          <ellipse rx="117" ry="20" stroke={second} strokeWidth="1.1" />
          <ellipse rx="99" ry="13" stroke={first} strokeWidth=".7" />
          <circle r="61" stroke={first} strokeWidth=".7" opacity=".5" />
          <circle r="53" stroke={second} strokeWidth="7" opacity=".08" />
          <circle r="51" stroke={second} strokeWidth="3" opacity=".22" />
          <circle r="49" fill={first} />
          <circle cx="4.6" cy="3" r="48" fill="#0e1421" stroke={second} strokeWidth=".85" />
          <path d="M-24 -42A49 49 0 0 0-46 17" stroke="#fffdf2" strokeWidth="1.8" />
          <path d="M-47 28A55 55 0 0 1-48 -27" stroke={first} strokeWidth="3" strokeDasharray=".8 2" />
          <path d="M-117 0a117 20 0 0 0 234 0" stroke={first} strokeWidth="1.1" />
          <path d="M-99 0a99 13 0 0 0 198 0" stroke={second} strokeWidth="1.5" />
          <circle cx="63" cy="16.8" r="5.8" fill={first} />
          <circle cx="63" cy="16.8" r="9.2" stroke={first} strokeWidth=".8" />
          <circle cx="-82" cy="7.3" r="2.8" fill={second} />
        </g>
      )
  }
}

export const RankBanner = memo(function RankBanner({ rankKey, bannerUser }: Props & { bannerUser?: string }) {
  const color = knownRank(rankKey) ? palette[rankKey][2] : '#242e42'
  return (
    <span aria-hidden="true" className="rank-art-banner"
      style={{ background: `linear-gradient(115deg, #101520, ${color} 74%, #151c2e)` }}>
      {knownRank(rankKey) && (
        <svg viewBox="0 0 400 104" preserveAspectRatio="xMaxYMid slice" focusable="false" fill="none">
          {print(rankKey)}
        </svg>
      )}
      {bannerUser && <BannerPicture key={bannerUser} user={bannerUser} />}
    </span>
  )
})
