export const WORLD = { width: 2400, height: 1800 }
export const RIVER = { centerY: (x) => 885 + Math.sin(x / 260) * 42 + Math.sin(x / 105) * 10, halfWidth: 82 }
export const BRIDGES = [{ x: 1190, width: 176 }]

let seed = 92841
const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
export const TREES = Array.from({ length: 74 }, (_, i) => {
  let x = 70 + random() * 2260, y = 70 + random() * 1660
  if (Math.abs(y - RIVER.centerY(x)) < 155 || (x > 900 && x < 1500 && y > 580 && y < 1120)) y = y < 850 ? 420 + random() * 120 : 1260 + random() * 130
  return { id: i, x, y, r: 22 + random() * 15, tone: Math.floor(random() * 3) }
})
export const FLOWERS = Array.from({ length: 260 }, () => ({ x: random() * WORLD.width, y: random() * WORLD.height, s: 1 + random() * 2.2, tone: Math.floor(random() * 4) }))
export const BENCHES = [
  { x: 930, y: 610, a: 0.2 }, { x: 1450, y: 620, a: -0.2 },
  { x: 920, y: 1150, a: -0.2 }, { x: 1450, y: 1150, a: 0.2 },
  { x: 650, y: 440, a: 0.8 }, { x: 1750, y: 1350, a: -0.7 }
]
export const ROCKS = Array.from({ length: 36 }, () => ({ x: 80 + random() * 2240, y: 80 + random() * 1640, r: 3 + random() * 5 }))
export function isWalkable(x, y, radius = 13) {
  if (x < radius || y < radius || x > WORLD.width - radius || y > WORLD.height - radius) return false
  const riverDistance = Math.abs(y - RIVER.centerY(x))
  const onBridge = BRIDGES.some(b => Math.abs(x - b.x) < b.width / 2 && riverDistance < RIVER.halfWidth + 30)
  if (riverDistance < RIVER.halfWidth + radius && !onBridge) return false
  for (const tree of TREES) if (Math.hypot(x - tree.x, y - tree.y) < tree.r * 0.82 + radius) return false
  for (const bench of BENCHES) if (Math.hypot(x - bench.x, y - bench.y) < 29 + radius) return false
  return true
}