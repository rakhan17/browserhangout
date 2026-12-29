export const WORLD = Object.freeze({ width: 2600, height: 1900 })
export const PLAZA = Object.freeze({ x: 1300, y: 1020, rx: 500, ry: 370 })
export const FOUNTAIN = Object.freeze({ x: 1300, y: 1020, r: 72 })
export const WATERFALL = Object.freeze({ x: 1300, y: 500, w: 390, h: 220 })
export const DOCK = Object.freeze({ x: 0, y: 0, w: 0, h: 0 })
export const COAST = Object.freeze({ landLeft: 88, landTop: 88, landRight: 2512, landBottom: 1812 })

// The V5 world deliberately contains one destination: a quiet central garden.
export const BUILDINGS = []
export const INTERIOR_BUILDINGS = []
export const ROADS = []
export const STREETLIGHTS = []
export const COLLIDERS = []

export const ALL_TREES = [
  [250,260],[560,220],[900,230],[1700,230],[2040,240],[2350,300],
  [235,650],[245,1040],[250,1450],[520,1670],[900,1730],
  [1700,1730],[2070,1660],[2360,1450],[2350,1040],[2350,650],
  [480,480],[2120,480],[480,1510],[2120,1510]
].map(([x,y],id)=>({ id, x, y, r: 25 + (id % 3) * 3 }))

export const BENCHES = [
  { x: 1050, y: 760, a: Math.PI / 2 },
  { x: 1550, y: 760, a: Math.PI / 2 },
  { x: 1050, y: 1280, a: Math.PI / 2 },
  { x: 1550, y: 1280, a: Math.PI / 2 },
  { x: 1300, y: 690, a: 0 },
  { x: 1300, y: 1350, a: 0 }
]

export const ROCKS = [
  { x: 930, y: 560, r: 15 }, { x: 1660, y: 600, r: 19 },
  { x: 940, y: 1470, r: 16 }, { x: 1660, y: 1460, r: 18 }
]

export const FLOWER_BEDS = Array.from({ length: 18 }, (_, id) => {
  const angle = id * Math.PI * 2 / 18
  return {
    x: PLAZA.x + Math.cos(angle) * 560,
    y: PLAZA.y + Math.sin(angle) * 408,
    r: 22
  }
})

export function isWalkable(x, y, radius = 14) {
  if (x < COAST.landLeft + radius || y < COAST.landTop + radius ||
      x > COAST.landRight - radius || y > COAST.landBottom - radius) return false

  // Fountain basin and the waterfall's stone pool are solid obstacles.
  if (Math.hypot(x - FOUNTAIN.x, y - FOUNTAIN.y) < FOUNTAIN.r + radius + 12) return false
  if (x > WATERFALL.x - WATERFALL.w / 2 - radius &&
      x < WATERFALL.x + WATERFALL.w / 2 + radius &&
      y > WATERFALL.y - 58 - radius &&
      y < WATERFALL.y + WATERFALL.h / 2 + radius) return false

  for (const tree of ALL_TREES) {
    if (Math.hypot(x - tree.x, y - tree.y) < tree.r + radius) return false
  }
  for (const bench of BENCHES) {
    if (Math.abs(x - bench.x) < 34 + radius && Math.abs(y - bench.y) < 17 + radius) return false
  }
  for (const rock of ROCKS) {
    if (Math.hypot(x - rock.x, y - rock.y) < rock.r + radius) return false
  }
  return true
}

export function getSpawnPoint() {
  return { x: 1300, y: 1400 }
}
