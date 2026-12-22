import assert from 'node:assert/strict'
import test from 'node:test'
import { advanceTargets, type Orbit } from './soloBlasterMotion.ts'

function target(x: number, y: number, floatX = 1, floatY = -2): Orbit {
  return { x, y, floatX, floatY, radius: 36 }
}

test('a contact bounces once, including when the touch viewport is narrow', () => {
  const a = target(40, 20), b = target(60, 20, -1)
  advanceTargets([a, b], 320, 600, .016)
  assert.ok((b.x - a.x) * 3.2 >= 78)
  assert.equal(a.floatX, -1)
  advanceTargets([a, b], 320, 600, .016)
  assert.equal(a.floatX, -1)
  assert.equal(b.floatX, 1)
})

test('five targets stay visible and independently tappable through rotation and wall contacts', () => {
  const group = [target(20, 20), target(20, 20, -2), target(60, 20), target(90, 72), target(75, 68)]
  for (const [w, h] of [[300, 350], [900, 260], [340, 590]]) {
    for (const body of group) body.radius = Math.min(41, w * .115, h * .125)
    for (let tick = 0; tick < 1200; tick++) {
      advanceTargets(group, w, h, .1)
      for (const [index, a] of group.entries()) {
        const x = a.x * w / 100, y = a.y * h / 100
        assert.ok(x >= a.radius && x <= w - a.radius)
        assert.ok(y >= a.radius && y <= h * .78 - a.radius)
        for (const b of group.slice(0, index)) {
          assert.ok(Math.hypot(x - b.x * w / 100, y - b.y * h / 100) >= a.radius + b.radius)
        }
      }
    }
  }
})
