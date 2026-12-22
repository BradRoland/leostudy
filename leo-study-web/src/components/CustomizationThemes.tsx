import type { CSSProperties } from 'react'

// One pair per stored theme ID. Player cards retain the owner's original
// color family even when viewed from a different display mode.
type Surface = {
  bg: string
  panel: string
  panelStrong: string
  text: string
  muted: string
  accent: string
  action: string
  good: string
}

function theme(id: string, name: string, primary: string, dark: Surface, light: Surface, defaultLight = false) {
  const palette = (surface: Surface, daylight: boolean) => ({
    ...surface,
    primary,
    border: `color-mix(in srgb, ${surface.text} ${daylight ? 14 : 11}%, transparent)`,
    bad: daylight ? '#a01c42' : '#ff9caa',
    onAction: daylight ? '#ffffff' : '#111321',
    bodyBase: surface.bg,
    bodyRadial: surface.panelStrong,
  })
  const modes = { dark: palette(dark, false), light: palette(light, true) }
  return { id, name, ...modes, vars: defaultLight ? modes.light : modes.dark }
}

export const appThemePresets = [
  theme('midnight', 'Midnight', '#4959d9',
    { bg: '#080b12', panel: '#111621', panelStrong: '#1a2030', text: '#f6f8ff', muted: '#a3adc1', accent: '#a4adff', action: '#c6cdff', good: '#5de4d3' },
    { bg: '#f2f5fb', panel: '#ffffff', panelStrong: '#e9eef8', text: '#161f36', muted: '#505c77', accent: '#4551b8', action: '#424fc2', good: '#066e6a' }),
  theme('pastel-sky', 'Pastel Sky', '#1464a6',
    { bg: '#09192b', panel: '#11263e', panelStrong: '#1e3651', text: '#edf7ff', muted: '#aac9e7', accent: '#87c8ff', action: '#b4ddff', good: '#79e2db' },
    { bg: '#e4f1ff', panel: '#f7fbff', panelStrong: '#d7eaff', text: '#112c49', muted: '#3d5775', accent: '#125993', action: '#125e9d', good: '#09655e' }, true),
  theme('pastel-rose', 'Pastel Rose', '#a4395e',
    { bg: '#211317', panel: '#301d24', panelStrong: '#432b34', text: '#fff2f0', muted: '#dbb8c2', accent: '#ffa8b9', action: '#ffcad5', good: '#81dbbd' },
    { bg: '#ffebf1', panel: '#fff9fa', panelStrong: '#fae1ea', text: '#392026', muted: '#71515d', accent: '#993256', action: '#a4395e', good: '#14654f' }, true),
  theme('pure-white', 'Clean White', '#334358',
    { bg: '#191b1e', panel: '#23272c', panelStrong: '#32383f', text: '#ffffff', muted: '#c3cbd2', accent: '#e6eefb', action: '#ffffff', good: '#94e6bc' },
    { bg: '#f5f5f5', panel: '#ffffff', panelStrong: '#eceef0', text: '#16191d', muted: '#4d5761', accent: '#27394c', action: '#16191d', good: '#17664e' }, true),
  theme('pure-black', 'Obsidian Black', '#5248b7',
    { bg: '#000000', panel: '#0e0e11', panelStrong: '#1e1e22', text: '#ffffff', muted: '#b7b6c3', accent: '#b9afff', action: '#d5cfff', good: '#70e3af' },
    { bg: '#e5e5eb', panel: '#fdfdfe', panelStrong: '#dfdfe9', text: '#050509', muted: '#4f4f60', accent: '#4c3fa9', action: '#171420', good: '#006553' }),
  theme('golden', 'Executive Gold', '#80530b',
    { bg: '#120f0a', panel: '#211d15', panelStrong: '#322b1e', text: '#fff6df', muted: '#d3c1a1', accent: '#f4c676', action: '#f5cf8e', good: '#86dfba' },
    { bg: '#f8efdf', panel: '#fffcf5', panelStrong: '#f1e4ca', text: '#31220c', muted: '#65553a', accent: '#795009', action: '#795009', good: '#206546' }),
  theme('ocean-mint', 'Ocean Mint', '#08665f',
    { bg: '#03181d', panel: '#0d272d', panelStrong: '#173a40', text: '#e8fcff', muted: '#a5ced1', accent: '#58e5cc', action: '#81efda', good: '#a8eca1' },
    { bg: '#def5f1', panel: '#f7fffc', panelStrong: '#d4ebe6', text: '#0b3330', muted: '#395958', accent: '#045e58', action: '#036761', good: '#316125' }),
  theme('lavender-dusk', 'Lavender Dusk', '#6742b4',
    { bg: '#161125', panel: '#241d38', panelStrong: '#352c50', text: '#f8f3ff', muted: '#cbbfe5', accent: '#c4a6ff', action: '#d7c3ff', good: '#88e4c2' },
    { bg: '#efe8ff', panel: '#fdfaff', panelStrong: '#e6def7', text: '#271b40', muted: '#594e75', accent: '#6039ac', action: '#6441ad', good: '#136350' }),
  theme('sage-stone', 'Sage Stone', '#43662f',
    { bg: '#11190f', panel: '#1d271c', panelStrong: '#2e3a28', text: '#f0f8ed', muted: '#bacbb3', accent: '#b2d89a', action: '#c5e5ad', good: '#74e2bd' },
    { bg: '#ebf1e2', panel: '#fbfdf7', panelStrong: '#e0ead6', text: '#20321a', muted: '#455b41', accent: '#396022', action: '#3b632a', good: '#006459' }),
  theme('berry-night', 'Berry Night', '#953782',
    { bg: '#1b0c1b', panel: '#2d172c', panelStrong: '#422340', text: '#fdeefe', muted: '#deb4da', accent: '#fa95df', action: '#ffbdf0', good: '#77e6c0' },
    { bg: '#f9e6f7', panel: '#fff9fe', panelStrong: '#f3ddf0', text: '#36142f', muted: '#6c4d64', accent: '#862972', action: '#8b2e77', good: '#13644e' }),
]

function luminance(rgb: number[]) {
  const [r, g, b] = rgb.map(channel => {
    const value = channel / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return r * 0.2126 + g * 0.7152 + b * 0.0722
}

// The same name may appear on a light page and a dark rank banner. Keep
// the chosen hue and adjust only as far as needed for each surface family.
export function readableName(color: string): CSSProperties {
  const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16))
  const shade = (onDark: boolean) => {
    const enough = (sample: number[]) => onDark ? luminance(sample) >= .45 : luminance(sample) <= .10
    if (enough(rgb)) return color
    const mix = (n: number) => rgb.map(channel => Math.round(channel + ((onDark ? 255 : 0) - channel) * n))
    let low = 0
    let high = 1
    for (let step = 0; step < 8; step++) {
      const mid = (low + high) / 2
      if (enough(mix(mid))) high = mid
      else low = mid
    }
    return `rgb(${mix(high).join(' ')})`
  }
  return {
    ['--name-on-dark' as string]: shade(true),
    ['--name-on-light' as string]: shade(false),
    color: 'var(--name-ink, currentColor)',
    WebkitTextFillColor: 'currentColor',
  }
}
