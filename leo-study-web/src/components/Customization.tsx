import type { CSSProperties, ReactNode } from 'react'
import { StudioIcon } from './StudioIcon'
import { appThemePresets } from './CustomizationThemes'
import './Customization.css'

export type NameStyle = {
  color: string
  fontFamily: string
  fontWeight: number
  fontStyle: 'normal' | 'italic'
  glowEnabled: boolean
  glowIntensity: number
}

export type NameStylePreset = {
  id: string
  name: string
  style: NameStyle
}

type Props = {
  banner: ReactNode
  mode: 'light' | 'dark'
  themeId: string
  canUseThemes: boolean
  onMode: (mode: Props['mode']) => void
  onTheme: (id: string) => void
  onSupport: () => void
  nameEditor?: NameEditorProps
}

type NameEditorProps = {
  username: string
  previewStyle?: CSSProperties
  formatName: (style: NameStyle) => CSSProperties | undefined
  style: NameStyle
  fonts: ReadonlyArray<{ label: string, value: string }>
  colors: string[]
  update: (patch: Partial<NameStyle>) => void
  presets: NameStylePreset[]
  presetName: string
  setPresetName: (name: string) => void
  addPreset: () => void
  applyPreset: (preset: NameStylePreset) => void
  deletePreset: (id: string) => void
}

function ThemeSample({ palette }: { palette: typeof appThemePresets[number]['dark'] }) {
  return (
    <svg aria-hidden="true" className="look-sample" viewBox="0 0 164 82" fill="none">
      <rect width="164" height="82" rx="9" fill={palette.bg} />
      <rect x="11" y="11" width="36" height="5" rx="2.5" fill={palette.text} />
      <rect x="116" y="9" width="37" height="9" rx="4.5" fill={palette.action} />
      <rect x="11" y="26" width="90" height="46" rx="5" fill={palette.panel} />
      <rect x="109" y="26" width="44" height="46" rx="5" fill={palette.panel} />
      <path d="M19 36H93M19 49H93M19 62H93" stroke={palette.border} />
      <path className="look-trend" d="M19 60C29 61 32 42 42 46S55 61 65 48S80 52 93 35" stroke={palette.accent} strokeWidth="2.4" strokeLinecap="round" pathLength="1" />
      <circle cx="131" cy="48" r="12" stroke={palette.panelStrong} strokeWidth="5" />
      <path d="M131 36a12 12 0 1 1-12 12" stroke={palette.good} strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}

function Lock() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="4" y="8" width="12" height="9" rx="2" />
      <path d="M6.5 8V6a3.5 3.5 0 0 1 7 0v2" />
    </svg>
  )
}

export function Customization({ mode, themeId, canUseThemes, onMode, onTheme, onSupport, nameEditor, banner }: Props) {
  return (
    <div className="look-editor">
      {banner}
      <section aria-labelledby="look-themes">
        <div className="look-heading">
          <h3 id="look-themes">Website theme</h3>
          <div role="group" aria-label="Display mode" className="look-mode">
            <button type="button" aria-pressed={mode === 'light'} onClick={() => onMode('light')}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                <circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>
              </svg>
              Light
            </button>
            <button type="button" aria-pressed={mode === 'dark'} onClick={() => onMode('dark')}>
              <StudioIcon name="theme" /> Dark
            </button>
          </div>
        </div>
        <div className="look-gallery" role="group" aria-label="Website themes">
          {appThemePresets.map(theme => {
            const active = theme.id === themeId
            const locked = !canUseThemes && !active
            return (
              <button key={theme.id} type="button" className="look-choice" aria-pressed={active}
                aria-label={locked ? `${theme.name}, requires Supporter+` : theme.name}
                disabled={locked} onClick={() => onTheme(theme.id)}>
                <ThemeSample palette={theme[mode]} />
                <span>{theme.name}
                  {active ? <StudioIcon name="check" /> : locked ? <Lock /> : null}
                </span>
              </button>
            )
          })}
        </div>
        {!canUseThemes && <p className="look-hint">Supporter+ ($5) unlocks all nine additional themes.</p>}
      </section>
      <section className="look-names" aria-labelledby="look-username">
        <div className="look-heading">
          <div>
            <h3 id="look-username">Display name</h3>
            {!nameEditor && <p className="look-hint">Pro Supporter ($10) includes custom fonts, colors, glow and saved styles.</p>}
          </div>
          {!nameEditor && <button className="secondary" type="button" onClick={onSupport}>View plans <StudioIcon name="arrow" /></button>}
        </div>
        {nameEditor && <NameEditor {...nameEditor} />}
      </section>
    </div>
  )
}


function NameEditor({ username, previewStyle, formatName, style, fonts, colors, update, presets, presetName, setPresetName, addPreset, applyPreset, deletePreset }: NameEditorProps) {
  return (
    <>
      <div className="look-fields">
        <div className="look-preview">
          <span className="tier-name-custom" style={previewStyle}>{username}</span>
        </div>
        <div className="look-format">
          <label>Font
            <span className="look-font">
              <select aria-label="Font" value={style.fontFamily} onChange={event => update({ fontFamily: event.target.value })}>
                {fonts.map(font => <option key={font.value} value={font.value}>{font.label}</option>)}
              </select>
              <StudioIcon name="down" />
            </span>
          </label>
          <button type="button" aria-pressed={style.fontWeight === 700} onClick={() => update({ fontWeight: style.fontWeight === 700 ? 600 : 700 })}><b>Bold</b></button>
          <button type="button" aria-pressed={style.fontStyle === 'italic'} onClick={() => update({ fontStyle: style.fontStyle === 'italic' ? 'normal' : 'italic' })}><i>Italic</i></button>
        </div>
        <div role="group" aria-label="Name color" className="look-colors">
          <label>
            <span className="look-color-button" style={{ backgroundColor: style.color }}>
              <input type="color" aria-label="Custom name color" value={style.color} onChange={event => update({ color: event.target.value })} />
            </span>
            Name color <span>{style.color.toUpperCase()}</span>
          </label>
          {colors.map(color => (
            <button key={color} type="button" aria-label={`Use ${color}`} aria-pressed={color === style.color.toLowerCase()}
              onClick={() => update({ color })} style={{ color }}>
              {color === style.color.toLowerCase() && <span><StudioIcon name="check" /></span>}
            </button>
          ))}
        </div>
        <div className="look-glow">
          <label>
            <input type="checkbox" checked={style.glowEnabled} onChange={event => update({ glowEnabled: event.target.checked })} />
            Glow
          </label>
          <input type="range" min={0} max={100} value={style.glowIntensity} aria-label="Glow intensity"
            aria-valuetext={style.glowIntensity + '%'} style={{ '--intensity': style.glowIntensity + '%' } as CSSProperties}
            disabled={!style.glowEnabled} onChange={event => update({ glowIntensity: Number(event.target.value) })} />
          <output>{style.glowIntensity}%</output>
        </div>
      </div>
      <p className="look-hint">Name colors adjust for contrast on light and dark backgrounds.</p>
      <div className="look-presets">
        <label>Preset name
          <input value={presetName} maxLength={24} placeholder="e.g. Neon blue" onChange={event => setPresetName(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); addPreset() } }} />
        </label>
        <button className="secondary" type="button" onClick={addPreset} disabled={!presetName.trim()}>Save preset</button>
      </div>
      {presets.length > 0 && <div className="look-styles">
        {presets.map(preset => (
          <div key={preset.id}>
            <button type="button" onClick={() => applyPreset(preset)}>
              <span className="look-swatch" style={{ backgroundColor: preset.style.color }} />
              <span className="tier-name-custom" style={formatName(preset.style)}>{preset.name}</span>
            </button>
            <button type="button" onClick={() => deletePreset(preset.id)} aria-label={`Delete ${preset.name}`}><StudioIcon name="close" /></button>
          </div>
        ))}
      </div>}
      {presets.length >= 8 && <p className="look-hint">Saving another preset replaces the oldest one.</p>}
    </>
  )
}
