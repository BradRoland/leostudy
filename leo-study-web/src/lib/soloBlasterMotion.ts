export type Orbit = {
  x: number
  y: number
  floatX: number
  floatY: number
  radius: number
}

// Positions and speeds use percentages so rotating a phone preserves the field.
// Resolve contacts in pixels because the targets are circles on every aspect ratio.
export function advanceTargets(bodies: Orbit[], width: number, height: number, delta: number) {
  if (!width || !height) return
  const sx = width / 100
  const sy = height / 100
  function contain(body: Orbit) {
    const edgeX = Math.max(6, (body.radius + 3) / sx)
    const edgeY = Math.max(8, (body.radius + 3) / sy)
    if (body.x < edgeX) { body.x = edgeX; body.floatX = Math.abs(body.floatX) }
    if (body.x > 100 - edgeX) { body.x = 100 - edgeX; body.floatX = -Math.abs(body.floatX) }
    if (body.y < edgeY) { body.y = edgeY; body.floatY = Math.abs(body.floatY) }
    if (body.y > 78 - edgeY) { body.y = 78 - edgeY; body.floatY = -Math.abs(body.floatY) }
  }
  for (const body of bodies) {
    body.x += body.floatX * delta
    body.y += body.floatY * delta
    contain(body)
  }

  // A spawn or resize can put a group of targets against the same wall.
  for (let pass = 0; pass < 12; pass++) {
    let clear = true
    for (let i = 0; i < bodies.length; i++) {
      for (let j = 0; j < i; j++) {
        const a = bodies[i], b = bodies[j]
        const dx = (a.x - b.x) * sx, dy = (a.y - b.y) * sy
        const gap = a.radius + b.radius + 6
        if (dx * dx + dy * dy >= gap * gap) continue
        const distance = Math.hypot(dx, dy)
        const nx = distance ? dx / distance : Math.cos(i + j)
        const ny = distance ? dy / distance : Math.sin(i + j)
        const adjustment = (gap - distance + 0.1) / 2
        a.x += nx * adjustment / sx
        a.y += ny * adjustment / sy
        b.x -= nx * adjustment / sx
        b.y -= ny * adjustment / sy
        // Exchange velocities once, only while approaching.
        if ((a.floatX - b.floatX) * sx * nx + (a.floatY - b.floatY) * sy * ny < 0) {
          const vx = a.floatX, vy = a.floatY
          a.floatX = b.floatX
          a.floatY = b.floatY
          b.floatX = vx
          b.floatY = vy
        }
        contain(a)
        contain(b)
        clear = false
      }
    }
    if (clear) break
  }
}
