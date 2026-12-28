export const WORLD = Object.freeze({ width: 4800, height: 3600 })
export const COAST = Object.freeze({ edge: 160, beach: 160, landLeft: 160, landTop: 160, landRight: 4640, landBottom: 3440 })
export const PLAZA = Object.freeze({ x: 2400, y: 1740, rx: 430, ry: 360 })

// Rectangles are shared by the static renderer and the movement collision system.
export const BUILDINGS = [
  { id: 'tower-a', x: 430, y: 390, w: 310, h: 270, color: '#b8c3c4', roof: '#65777c', floors: 7, kind: 'tower' },
  { id: 'tower-b', x: 820, y: 390, w: 330, h: 290, color: '#d2c9b9', roof: '#788b8b', floors: 5, kind: 'tower' },
  { id: 'tower-c', x: 1240, y: 390, w: 330, h: 270, color: '#b7c5c6', roof: '#718589', floors: 8, kind: 'tower' },
  { id: 'tower-d', x: 1640, y: 390, w: 250, h: 290, color: '#d5d0c3', roof: '#8c928d', floors: 4, kind: 'tower' },
  { id: 'tower-e', x: 430, y: 820, w: 340, h: 280, color: '#c9d0ca', roof: '#687b7e', floors: 6, kind: 'tower' },
  { id: 'tower-f', x: 850, y: 830, w: 310, h: 280, color: '#d5c8b8', roof: '#8d7770', floors: 5, kind: 'tower' },
  { id: 'tower-g', x: 1250, y: 820, w: 340, h: 290, color: '#c1ccca', roof: '#708487', floors: 7, kind: 'tower' },
  { id: 'tower-h', x: 1650, y: 820, w: 240, h: 280, color: '#d4d0c4', roof: '#7c8982', floors: 4, kind: 'tower' },
  { id: 'tower-i', x: 430, y: 1460, w: 300, h: 260, color: '#c4ceca', roof: '#71858a', floors: 5, kind: 'tower' },
  { id: 'tower-j', x: 850, y: 1460, w: 330, h: 260, color: '#d5cabb', roof: '#8b7b70', floors: 6, kind: 'tower' },
  { id: 'tower-k', x: 1300, y: 1460, w: 300, h: 260, color: '#bfcac8', roof: '#718487', floors: 5, kind: 'tower' },
  { id: 'tower-l', x: 1690, y: 1460, w: 210, h: 260, color: '#d1cfc5', roof: '#7e8b83', floors: 4, kind: 'tower' },

  { id: 'home-a', x: 3250, y: 440, w: 230, h: 170, color: '#e7d9c1', roof: '#a96c55', kind: 'home', interior: true },
  { id: 'home-b', x: 3590, y: 440, w: 230, h: 170, color: '#e0e4d8', roof: '#647f98', kind: 'home', interior: true },
  { id: 'home-c', x: 3930, y: 440, w: 230, h: 170, color: '#e9d9c7', roof: '#6e896d', kind: 'home', interior: true },
  { id: 'home-d', x: 3250, y: 800, w: 230, h: 170, color: '#e2dfd1', roof: '#7b8587', kind: 'home', interior: true },
  { id: 'cafe-a', x: 3590, y: 800, w: 230, h: 170, color: '#eadcc9', roof: '#a66d57', kind: 'cafe', interior: true },
  { id: 'home-f', x: 3930, y: 800, w: 230, h: 170, color: '#dfe5d9', roof: '#71899a', kind: 'home', interior: true },
  { id: 'home-g', x: 3250, y: 1160, w: 230, h: 170, color: '#e8ddca', roof: '#6d896e', kind: 'home' },
  { id: 'home-h', x: 3590, y: 1160, w: 230, h: 170, color: '#e1dfd4', roof: '#a66e58', kind: 'home' },
  { id: 'home-i', x: 3930, y: 1160, w: 230, h: 170, color: '#e9ddc8', roof: '#778a9b', kind: 'home' },
  { id: 'home-j', x: 3250, y: 1520, w: 230, h: 170, color: '#e0e5d9', roof: '#a66e58', kind: 'home' },
  { id: 'home-k', x: 3590, y: 1520, w: 230, h: 170, color: '#e9deca', roof: '#6d896e', kind: 'home' },
  { id: 'home-l', x: 3930, y: 1520, w: 230, h: 170, color: '#e1e2d8', roof: '#778a9b', kind: 'home' },
  { id: 'home-m', x: 3250, y: 1880, w: 230, h: 170, color: '#e8dcc8', roof: '#71899a', kind: 'home' },
  { id: 'home-n', x: 3590, y: 1880, w: 230, h: 170, color: '#e1e5d8', roof: '#a66e58', kind: 'home' },
  { id: 'home-o', x: 3930, y: 1880, w: 230, h: 170, color: '#e8ddca', roof: '#6d896e', kind: 'home' },
]

export const PARK_TREES = [
  [1950, 1370], [2850, 1370], [1950, 2110], [2850, 2110],
  [2100, 1510], [2700, 1510], [2100, 1970], [2700, 1970],
  [1800, 1740], [3000, 1740]
].map(([x, y], id) => ({ id, x, y, r: 35 }))
export const PALMS = [
  [520, 2980], [900, 3050], [1350, 2940], [1800, 3070], [2200, 2940],
  [2700, 3060], [3150, 2940], [3550, 3070], [4050, 2950], [4380, 3100]
].map(([x, y], id) => ({ id, x, y, r: 25 }))
export const STREET_TREES = [
  [2050, 520], [2050, 820], [2050, 1100], [2050, 2460],
  [3050, 500], [3050, 800], [3050, 1100], [3050, 1500], [3050, 1900], [3050, 2350],
  [4450, 500], [4450, 900], [4450, 1300], [4450, 1700], [4450, 2100]
].map(([x, y], id) => ({ id, x, y, r: 25 }))
const TREE_CANDIDATES = [...PARK_TREES, ...PALMS, ...STREET_TREES]

const BENCH_CANDIDATES = [
  { x: 2180, y: 1510, a: 0 }, { x: 2620, y: 1510, a: 0 },
  { x: 2180, y: 1970, a: 0 }, { x: 2620, y: 1970, a: 0 },
  { x: 2400, y: 1330, a: Math.PI / 2 }, { x: 2400, y: 2150, a: Math.PI / 2 }
]
const LIGHT_CANDIDATES = [
  [1870, 1300], [2930, 1300], [1870, 2180], [2930, 2180],
  [2180, 1190], [2620, 1190], [2180, 2290], [2620, 2290],
  [1980, 950], [2820, 950], [1980, 2500], [2820, 2500]
].map(([x, y]) => ({ x, y }))

export const ROADS = [
  { x: 300, y: 700, w: 1650, h: 112 },
  { x: 300, y: 1260, w: 1650, h: 112 },
  { x: 300, y: 1880, w: 1650, h: 112 },
  { x: 300, y: 2460, w: 4150, h: 126 },
  { x: 3000, y: 300, w: 126, h: 2440 },
  { x: 1950, y: 300, w: 126, h: 950 },
  { x: 1950, y: 2250, w: 126, h: 500 },
  { x: 3000, y: 300, w: 126, h: 2440 },
  { x: 3180, y: 680, w: 1100, h: 88 },
  { x: 3180, y: 1040, w: 1100, h: 88 },
  { x: 3180, y: 1400, w: 1100, h: 88 },
  { x: 3180, y: 1760, w: 1100, h: 88 },
  { x: 3180, y: 2120, w: 1100, h: 88 }
]
const onRoad = (x, y, pad = 0) => ROADS.some(r => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad)
export const ALL_TREES = TREE_CANDIDATES.filter(t => !onRoad(t.x, t.y, t.r + 8))
export const BENCHES = BENCH_CANDIDATES.filter(b => !onRoad(b.x, b.y, 34))
export const STREETLIGHTS = LIGHT_CANDIDATES.filter(l => !onRoad(l.x, l.y, 18))
export const INTERIOR_BUILDINGS = BUILDINGS.filter(b => b.interior)
export const COLLIDERS = BUILDINGS.filter(b => !b.interior).map(b => ({ x: b.x - 10, y: b.y - 10, w: b.w + 20, h: b.h + 20 }))
export const FOUNTAIN = { x: 2400, y: 1740, r: 72 }
export const DOCK = { x: 3750, y: 3190, w: 180, h: 360 }

export function isWalkable(x, y, radius = 14) {
  const onDock = x >= DOCK.x + radius && x <= DOCK.x + DOCK.w - radius && y >= DOCK.y + radius && y <= DOCK.y + DOCK.h - radius
  if (!onDock && (x < COAST.landLeft + radius || y < COAST.landTop + radius || x > COAST.landRight - radius || y > COAST.landBottom - radius)) return false
  for (const b of INTERIOR_BUILDINGS) {
    const insideX = x > b.x + radius && x < b.x + b.w - radius
    const insideY = y > b.y + radius && y < b.y + b.h - radius
    if (insideX && insideY) return true
    const wall = 10
    const nearLeft = Math.abs(x - b.x) < radius + wall && y > b.y - radius && y < b.y + b.h + radius
    const nearRight = Math.abs(x - (b.x + b.w)) < radius + wall && y > b.y - radius && y < b.y + b.h + radius
    const nearTop = Math.abs(y - b.y) < radius + wall && x > b.x - radius && x < b.x + b.w + radius
    const doorOpen = Math.abs(x - (b.x + b.w / 2)) < 30 && y >= b.y + b.h - radius && y <= b.y + b.h + 28
    const nearBottom = Math.abs(y - (b.y + b.h)) < radius + wall && x > b.x - radius && x < b.x + b.w + radius && !doorOpen
    if (nearLeft || nearRight || nearTop || nearBottom) return false
  }
  for (const r of COLLIDERS) {
    const nearestX = Math.max(r.x, Math.min(x, r.x + r.w))
    const nearestY = Math.max(r.y, Math.min(y, r.y + r.h))
    if (Math.hypot(x - nearestX, y - nearestY) < radius) return false
  }
  for (const tree of ALL_TREES) if (Math.hypot(x - tree.x, y - tree.y) < tree.r + radius) return false
  for (const bench of BENCHES) if (Math.hypot(x - bench.x, y - bench.y) < 27 + radius) return false
  if (Math.hypot(x - FOUNTAIN.x, y - FOUNTAIN.y) < FOUNTAIN.r + radius) return false
  return true
}

export function getSpawnPoint() {
  return { x: 2400, y: 1740 + FOUNTAIN.r + 90 }
}
