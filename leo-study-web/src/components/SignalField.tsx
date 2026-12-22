import { useEffect, useRef } from 'react'

// A small, dependency-free interpretation of React Bits' Floating Lines.
// The two sine envelopes trade places across the canvas, folding each ribbon.
export function SignalField() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const shell = canvas.closest('.app-shell')
    let w = 0, h = 0, frame = 0, prev = 0, phase = 0
    let visible = true, targetX = .55, targetY = 0, x = .55, y = 0
    const animated = () => !motion.matches && !shell?.classList.contains('reduced-effects')
    const paint = () => {
      if (!w || !h) return
      const scale = Math.min(h, w * .53)
      const gradient = ctx.createLinearGradient(0, 0, w, 0)
      gradient.addColorStop(0, '#3a43db')
      gradient.addColorStop(.27, '#9269ff')
      gradient.addColorStop(.5, '#726aff')
      gradient.addColorStop(.74, '#368fff')
      gradient.addColorStop(1, '#3ef6de')
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = gradient
      for (let ribbon = 0; ribbon < 3; ribbon++) {
        const count = ribbon === 0 ? 15 : 8
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1)
          const angle = phase + t * 1.25
          ctx.globalAlpha = ribbon === 0 ? .17 + .47 * t ** 4 : .08 + .2 * t ** 2
          ctx.lineWidth = i === count - 1 ? 1.45 : .8
          ctx.beginPath()
          for (let j = 0; j <= 160; j++) {
            const u = j / 160
            const bend = y * Math.exp(-((u - x) ** 2) * 29) * (.6 + t * .5)
            const wave = ribbon === 0
              ? .176 * Math.sin(u * 7.6 - 1.1 + angle * .95) + .089 * Math.sin(u * 13.2 + .8 - angle * .7)
              : ribbon === 1
                ? .21 * Math.sin(u * 6.9 - .52 - angle * .77) - .043 * Math.cos(u * 12 + angle)
                : .15 * Math.sin(u * 9.4 + .6 + angle * .7) - .09 * Math.cos(u * 5 - angle)
            const cy = h * .5 + scale * (wave + bend + (t - .5) * .12)
            ctx.lineTo(w * u, cy)
          }
          ctx.stroke()
        }
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
    const draw = (now: number) => {
      if (now - prev > 48) {
        phase += Math.min(64, now - prev) * .00013
        x += (targetX - x) * .1
        y += (targetY - y) * .1
        prev = now
        paint()
      }
      frame = requestAnimationFrame(draw)
    }
    const sync = () => {
      cancelAnimationFrame(frame)
      if (!visible || document.hidden) return
      if (animated()) frame = requestAnimationFrame(draw)
      else { y = 0; paint() }
    }
    const resize = new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio || 1, 1.75)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      paint()
    })
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
    const effects = new MutationObserver(sync)
    const point = (e: PointerEvent) => {
      if (!visible || !animated() || e.pointerType !== 'mouse' || !w || !h) return
      const rect = canvas.getBoundingClientRect()
      const u = (e.clientX - rect.left) / w
      const v = (e.clientY - rect.top) / h
      if (v < 0 || v > 1 || u < 0 || u > 1) { targetY = 0; return }
      targetX = u
      targetY = (v - .5) * .32
    }
    if (shell) effects.observe(shell, { attributes: true, attributeFilter: ['class'] })
    resize.observe(canvas)
    observer.observe(canvas)
    motion.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pointermove', point)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      observer.disconnect()
      effects.disconnect()
      motion.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('pointermove', point)
    }
  }, [])
  return <canvas ref={ref} aria-hidden="true" className="signal-field"
    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />
}
