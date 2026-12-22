import { useLayoutEffect, useRef, type CSSProperties, type MouseEvent, type PointerEvent } from 'react'
import { advanceTargets, type Orbit } from '../lib/soloBlasterMotion'

type Target = Omit<Orbit, 'radius'> & { id: string; label: string; size: number; rotation: number }

export function BlasterField<T extends Target>({ targets, level, onHit }: {
  targets: T[]
  level: number
  onHit: (target: T, event: MouseEvent<HTMLButtonElement>) => void
}) {
  const field = useRef<HTMLDivElement>(null)
  const ship = useRef<HTMLDivElement>(null)
  const positions = useRef(new Map<string, Orbit>())

  // Retain moving targets between questions. Keep per-frame work inside the field.
  useLayoutEffect(() => {
    const root = field.current
    if (!root) return
    const buttons = root.querySelectorAll<HTMLButtonElement>('.blaster-target')
    const bodies = targets.map(t => positions.current.get(t.id) ?? {
      x: t.x, y: t.y, floatX: t.floatX, floatY: t.floatY, radius: 0,
    })
    positions.current = new Map(targets.map((t, i) => [t.id, bodies[i]]))
    const speed = Math.min(3.4, 1 + Math.max(0, level - 1) * 0.12)
    let width = 0, height = 0
    function draw(delta: number) {
      advanceTargets(bodies, width, height, delta)
      bodies.forEach(({ x, y }, i) => {
        buttons[i].style.translate = (x * width / 100) + 'px ' + (y * height / 100) + 'px'
      })
    }
    const measure = () => {
      width = root.clientWidth
      height = root.clientHeight
      bodies.forEach((body, i) => { body.radius = buttons[i].offsetWidth / 2 })
      draw(0)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    let last = performance.now()
    let frame = requestAnimationFrame(move)
    function move(now: number) {
      draw(speed * Math.max(0, Math.min(.05, (now - last) / 1000)))
      last = now
      frame = requestAnimationFrame(move)
    }
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [targets, level])

  function aim(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const dx = event.clientX - rect.left - rect.width / 2
    const dy = event.clientY - rect.top - rect.height * .86
    const angle = Math.atan2(dy, dx) * (180 / Math.PI) + 90
    ship.current?.style.setProperty('--ship-angle', Math.max(-76, Math.min(76, angle)) + 'deg')
  }

  return <div className="blaster-field" ref={field} onPointerMove={aim}>
    {targets.map(target => <button key={target.id} type="button" className="blaster-target"
      style={{ '--target-size': target.size + 'px', '--rotation': target.rotation + 'deg' } as CSSProperties}
      onClick={event => onHit(target, event)}>
      <span>{target.label}</span>
    </button>)}
    <div className="blaster-ship" ref={ship} aria-hidden>
      <svg viewBox="0 0 64 64" fill="none">
        <path d="M32 4 58 53 32 41 6 53Z" fill="#949fff" stroke="#e2e7ff" strokeWidth="2" strokeLinejoin="round"/>
        <path d="M32 7v33L8 51Z" fill="#ccd2ff"/>
        <path d="M32 22 41 40 32 36 23 40Z" fill="#11172c"/>
        <path d="M27 46 32 58 37 46 32 44Z" fill="#64f4e1"/>
      </svg>
    </div>
  </div>
}
