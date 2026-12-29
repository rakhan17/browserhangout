export const WORLD = Object.freeze({ width: 3200, height: 4600 })
export const PARK = Object.freeze({ x: 1540, y: 3650, width: 1180, height: 700 })
export const PLAZA = Object.freeze({ x: 1540, y: 3650, rx: 330, ry: 240 })
export const FOUNTAIN = Object.freeze({ x: 1540, y: 3650, r: 58 })
export const WATERFALL = Object.freeze({ x: 1540, y: 3370, w: 360, h: 180 })
export const COAST = Object.freeze({ left: 100, top: 100, right: 3100, bottom: 4500 })

const road = (x, y, width, height, name, major = false) => ({ x, y, width, height, name, major })
export const ROADS = [
  road(1840, 130, 148, 4340, 'Central Avenue', true),
  road(530, 130, 108, 4340, 'West Boulevard'),
  road(2660, 130, 108, 4340, 'East Boulevard'),
  road(120, 620, 2960, 126, 'North Cross Street', true),
  road(120, 1510, 2960, 126, 'Market Street', true),
  road(120, 2420, 2960, 126, 'Residential Drive', true),
  road(120, 3190, 2960, 112, 'Parkway'),
  road(120, 4310, 2960, 126, 'South Avenue', true),
  road(1080, 620, 92, 890, 'West Lane'),
  road(2260, 1636, 92, 784, 'East Lane'),
  road(1080, 2546, 92, 644, 'Park Lane'),
  road(2260, 2546, 92, 644, 'Park Lane East')
]

const houseRows = [
  { y: 250, xs: [220, 365, 690, 835, 1190, 1335, 2260, 2410, 2780], roof: 0 },
  { y: 850, xs: [220, 365, 690, 835, 1190, 1335, 2260, 2410, 2780], roof: 1 },
  { y: 1740, xs: [220, 365, 690, 835, 1190, 1335, 2260, 2410, 2780], roof: 2 },
  { y: 2070, xs: [220, 365, 690, 835, 1190, 1335, 2260, 2410, 2780], roof: 3 },
  { y: 2645, xs: [220, 365, 690, 835, 1190, 1335, 2410, 2780], roof: 0 },
  { y: 2860, xs: [220, 365, 690, 835, 1190, 1335, 2410, 2780], roof: 1 },
  { y: 4410, xs: [220, 365, 690, 835, 1190, 1335, 2260, 2410, 2780], roof: 2 }
]
const roofColors = ['#b9674f', '#5d8291', '#82916b', '#85878b']
export const HOUSES = houseRows.flatMap((row, rowIndex) => row.xs.map((x, index) => {
  const width = index % 3 === 0 ? 108 : 116
  const height = rowIndex % 2 === 0 ? 116 : 108
  return {
    id: 'house-' + rowIndex + '-' + index,
    x, y: row.y + (index % 2) * 20, width, height,
    roof: roofColors[(row.roof + index) % roofColors.length],
    wall: ['#e7ddc9', '#d7dfd6', '#d7d3c9', '#e3d5c9'][(rowIndex + index) % 4],
    doorSide: index % 2 ? 'south' : 'east'
  }
}))

const treeCandidates = [
  ...Array.from({ length: 34 }, (_, i) => ({ x: 175 + (i % 2) * 205, y: 170 + Math.floor(i / 2) * 255, r: 24 + (i % 3) * 3 })),
  ...Array.from({ length: 34 }, (_, i) => ({ x: 2840 + (i % 2) * 180, y: 170 + Math.floor(i / 2) * 255, r: 24 + (i % 3) * 3 })),
  ...Array.from({ length: 18 }, (_, i) => ({ x: 770 + (i % 3) * 205, y: 330 + Math.floor(i / 3) * 680, r: 20 + (i % 4) * 3 })),
  ...Array.from({ length: 18 }, (_, i) => ({ x: 2410 + (i % 3) * 125, y: 330 + Math.floor(i / 3) * 680, r: 20 + (i % 4) * 3 })),
  ...Array.from({ length: 22 }, (_, i) => ({ x: 1010 + (i % 6) * 108, y: 3500 + Math.floor(i / 6) * 165, r: 22 + (i % 3) * 4 }))
]
export const TREES = treeCandidates.filter(tree => {
  const inPlaza = Math.abs(tree.x - PLAZA.x) < PLAZA.rx + tree.r + 28 && Math.abs(tree.y - PLAZA.y) < PLAZA.ry + tree.r + 28
  const inBuilding = BUILDINGS.some(house =>
    tree.x + tree.r > house.x - 8 && tree.x - tree.r < house.x + house.width + 8 &&
    tree.y + tree.r > house.y - 8 && tree.y - tree.r < house.y + house.height + 8
  )
  const onRoad = ROADS.some(road =>
    tree.x > road.x - tree.r - 12 && tree.x < road.x + road.width + tree.r + 12 &&
    tree.y > road.y - tree.r - 12 && tree.y < road.y + road.height + tree.r + 12
  )
  return !inPlaza && !inBuilding && !onRoad
})

export const BENCHES = [
  { x: 1300, y: 3490, a: 0 }, { x: 1780, y: 3490, a: 0 },
  { x: 1300, y: 3820, a: Math.PI }, { x: 1780, y: 3820, a: Math.PI },
  { x: 1540, y: 3460, a: Math.PI / 2 }, { x: 1540, y: 3840, a: -Math.PI / 2 }
]
export const ROCKS = [
  { x: 1220, y: 3380, r: 18 }, { x: 1860, y: 3380, r: 18 },
  { x: 1200, y: 3950, r: 20 }, { x: 1880, y: 3950, r: 20 }
]
export const FLOWER_BEDS = Array.from({ length: 16 }, (_, id) => {
  const angle = id * Math.PI * 2 / 16
  return { x: PLAZA.x + Math.cos(angle) * 395, y: PLAZA.y + Math.sin(angle) * 292, r: 18 }
})
export const BUILDINGS = HOUSES
export const INTERIOR_BUILDINGS = []

export function getSpawnPoint() {
  return { x: 1540, y: 4050 }
}

export function isWalkable(x, y, radius = 14) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false
  if (x < COAST.left + radius || y < COAST.top + radius ||
      x > COAST.right - radius || y > COAST.bottom - radius) return false

  // Buildings have solid footprints; lawns, sidewalks, and streets stay traversable.
  for (const house of HOUSES) {
    if (x + radius > house.x && x - radius < house.x + house.width &&
        y + radius > house.y && y - radius < house.y + house.height) return false
  }
  for (const tree of TREES) {
    if (Math.hypot(x - tree.x, y - tree.y) < tree.r + radius * .72) return false
  }
  for (const bench of BENCHES) {
    if (Math.abs(x - bench.x) < 34 + radius && Math.abs(y - bench.y) < 12 + radius) return false
  }
  for (const rock of ROCKS) {
    if (Math.hypot(x - rock.x, y - rock.y) < rock.r + radius) return false
  }
  if (Math.hypot(x - FOUNTAIN.x, y - FOUNTAIN.y) < FOUNTAIN.r + radius + 10) return false
  if (x > WATERFALL.x - WATERFALL.w / 2 - radius &&
      x < WATERFALL.x + WATERFALL.w / 2 + radius &&
      y > WATERFALL.y - 24 - radius && y < WATERFALL.y + WATERFALL.h / 2 + radius) return false
  return true
}
