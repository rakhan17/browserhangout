const SCALE = 3600 / 520
const p = (x, y) => ({ x: x * SCALE, y: y * SCALE })
const rect = (x, y, width, height, extra = {}) => ({
  x: x * SCALE, y: y * SCALE, width: width * SCALE, height: height * SCALE, ...extra
})

export const WORLD = Object.freeze({ width: 3600, height: 5538 })
export const COAST = Object.freeze({ left: 19 * SCALE, top: 19 * SCALE, right: 501 * SCALE, bottom: 781 * SCALE })

export const PARK = Object.freeze({
  x: 190 * SCALE, y: 666 * SCALE, width: 250 * SCALE, height: 198 * SCALE
})
export const PLAZA = Object.freeze({
  x: 190 * SCALE, y: 674 * SCALE, rx: 105 * SCALE, ry: 78 * SCALE
})
export const FOUNTAIN = Object.freeze({ x: 190 * SCALE, y: 690 * SCALE, r: 22 * SCALE })
export const WATERFALL = Object.freeze({ x: 190 * SCALE, y: 646 * SCALE, w: 92 * SCALE, h: 52 * SCALE })

export const ROADS = [
  rect(335, 28, 36, 744, { name: 'Central Boulevard', major: true }),
  rect(39, 188, 313, 38, { name: 'North Cross Street', major: true }),
  rect(39, 341, 305, 38, { name: 'Market Street', major: true }),
  rect(41, 475, 299, 36, { name: 'Residential Drive', major: true }),
  rect(132, 208, 26, 152, { name: 'West Lane' }),
  rect(232, 360, 26, 133, { name: 'East Lane' }),
  rect(344, 188, 136, 38, { name: 'East Cross Street' }),
  rect(340, 341, 140, 38, { name: 'Garden Street' }),
  rect(338, 475, 132, 36, { name: 'South Street' })
]

const houseRows = [
  { y: 101, xs: [84, 145, 206, 267], type: 0 },
  { y: 158, xs: [84, 145, 206, 267], type: 1 },
  { y: 267, xs: [84, 145, 206, 267], type: 2 },
  { y: 321, xs: [84, 145, 206, 267], type: 0 },
  { y: 418, xs: [86, 148, 210, 272], type: 1 },
  { y: 101, xs: [398], type: 2 },
  { y: 158, xs: [398], type: 0 },
  { y: 267, xs: [398], type: 1 },
  { y: 321, xs: [398], type: 2 },
  { y: 418, xs: [398], type: 0 }
]
const roofColors = ['#b9674f', '#698a9a', '#87916e', '#85878b']
export const HOUSES = houseRows.flatMap((row, rowIndex) => row.xs.map((cx, index) => ({
  id: 'home-' + rowIndex + '-' + index,
  x: (cx - 17) * SCALE,
  y: (row.y - 15) * SCALE,
  width: 34 * SCALE,
  height: 32 * SCALE,
  roof: roofColors[(row.type + index) % roofColors.length],
  wall: ['#e7dfce', '#dce4dc', '#e8dfcf'][(rowIndex + index) % 3],
  doorSide: 'south'
})))
export const BUILDINGS = HOUSES
export const INTERIOR_BUILDINGS = [0, 3, 7, 12, 18, 22].map(index => HOUSES[index]).filter(Boolean)

const treePoints = [
  ...Array.from({ length: 10 }, (_, i) => ({ x: 43, y: 53 + i * 47 })),
  ...Array.from({ length: 10 }, (_, i) => ({ x: 478, y: 52 + i * 47 })),
  ...Array.from({ length: 7 }, (_, i) => ({ x: 84 + i * 31, y: 575 + (i % 2) * 8 })),
  ...Array.from({ length: 7 }, (_, i) => ({ x: 83 + i * 31, y: 750 - (i % 2) * 8 })),
  // Small street-side saplings are drawn into the map art, not treated as solid trees.
]
export const TREES = treePoints.map((tree, index) => ({
  x: tree.x * SCALE,
  y: tree.y * SCALE,
  r: (index % 3 === 0 ? 8 : 6) * SCALE
})).filter(tree => !ROADS.some(road =>
  tree.x > road.x - tree.r - 12 && tree.x < road.x + road.width + tree.r + 12 &&
  tree.y > road.y - tree.r - 12 && tree.y < road.y + road.height + tree.r + 12
))
export const ALL_TREES = TREES

export const BENCHES = [
  { x: 125 * SCALE, y: 650 * SCALE, a: 0 },
  { x: 256 * SCALE, y: 650 * SCALE, a: 0 },
  { x: 125 * SCALE, y: 704 * SCALE, a: Math.PI },
  { x: 256 * SCALE, y: 704 * SCALE, a: Math.PI }
]
export const ROCKS = [
  { x: 96 * SCALE, y: 604 * SCALE, r: 6 * SCALE },
  { x: 284 * SCALE, y: 604 * SCALE, r: 6 * SCALE },
  { x: 95 * SCALE, y: 732 * SCALE, r: 6 * SCALE },
  { x: 285 * SCALE, y: 732 * SCALE, r: 6 * SCALE }
]
export const FLOWER_BEDS = [
  { x: 110 * SCALE, y: 615 * SCALE, r: 12 * SCALE },
  { x: 270 * SCALE, y: 615 * SCALE, r: 12 * SCALE },
  { x: 110 * SCALE, y: 728 * SCALE, r: 12 * SCALE },
  { x: 270 * SCALE, y: 728 * SCALE, r: 12 * SCALE }
]

export function getSpawnPoint() {
  return p(190, 735)
}

const LAND_POLYGON = [
  [30, 25], [432, 26], [480, 35], [492, 102], [483, 312],
  [485, 443], [492, 520], [480, 652], [482, 722], [447, 779],
  [37, 770], [27, 693], [25, 570], [31, 502], [21, 445],
  [33, 374], [24, 305], [30, 194], [30, 116]
]

function pointInLand(px, py) {
  let inside = false
  for (let i = 0, j = LAND_POLYGON.length - 1; i < LAND_POLYGON.length; j = i++) {
    const [xi, yi] = LAND_POLYGON[i]
    const [xj, yj] = LAND_POLYGON[j]
    const crosses = ((yi > py) !== (yj > py)) &&
      (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi)
    if (crosses) inside = !inside
  }
  return inside
}

export function isWalkable(x, y, radius = 16) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false
  if (x < COAST.left + radius || y < COAST.top + radius ||
      x > COAST.right - radius || y > COAST.bottom - radius) return false

  const mapX = x / SCALE
  const mapY = y / SCALE
  const inset = radius / SCALE * .7
  if (![
    [mapX, mapY], [mapX - inset, mapY], [mapX + inset, mapY],
    [mapX, mapY - inset], [mapX, mapY + inset]
  ].every(([px, py]) => pointInLand(px, py))) return false

  for (const house of HOUSES) {
    const inside = x + radius > house.x && x - radius < house.x + house.width &&
      y + radius > house.y && y - radius < house.y + house.height
    if (!inside) continue
    const interior = INTERIOR_BUILDINGS.some(item => item.id === house.id)
    const insideRoom = interior &&
      x > house.x + 5 * SCALE + radius &&
      x < house.x + house.width - 5 * SCALE - radius &&
      y > house.y + 5 * SCALE + radius &&
      y < house.y + house.height - 7 * SCALE - radius
    if (insideRoom) continue
    const doorX = house.x + house.width / 2
    const atDoor = Math.abs(x - doorX) < 5 * SCALE + radius &&
      y > house.y + house.height - 5 * SCALE - radius &&
      y < house.y + house.height + radius
    if (!atDoor) return false
  }

  for (const tree of TREES) {
    if (Math.hypot(x - tree.x, y - tree.y) < tree.r + radius * .72) return false
  }
  for (const bench of BENCHES) {
    if (Math.abs(x - bench.x) < 18 * SCALE + radius &&
        Math.abs(y - bench.y) < 7 * SCALE + radius) return false
  }
  for (const rock of ROCKS) {
    if (Math.hypot(x - rock.x, y - rock.y) < rock.r + radius) return false
  }

  // The fountain basin and stepped waterfall are water hazards.
  if (Math.hypot(x - FOUNTAIN.x, y - FOUNTAIN.y) < FOUNTAIN.r + radius * .65) return false
  if (x > WATERFALL.x - WATERFALL.w / 2 - radius &&
      x < WATERFALL.x + WATERFALL.w / 2 + radius &&
      y > WATERFALL.y - WATERFALL.h / 2 - radius &&
      y < WATERFALL.y + WATERFALL.h / 2 + radius) return false

  return true
}
