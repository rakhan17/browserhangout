export const MAP_VIEWBOX = Object.freeze({ width: 213.015, height: 326.66 })

export const WORLD = Object.freeze({ width: 3600, height: 5521 })

// Start on the central paved route in the supplied map.svg.
export function getSpawnPoint() {
  return {
    x: 106.5 * WORLD.width / MAP_VIEWBOX.width,
    y: 160 * WORLD.height / MAP_VIEWBOX.height
  }
}

/**
 * Derive house collision from the actual SVG pixels. The supplied map is left
 * untouched; its original warm roof fills are used as the collision source.
 */
export function createMapCollisionMask(image) {
  const width = Math.ceil(MAP_VIEWBOX.width * 2)
  const height = Math.ceil(MAP_VIEWBOX.height * 2)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return null

  context.clearRect(0, 0, width, height)
  context.drawImage(image, 0, 0, width, height)
  const pixels = context.getImageData(0, 0, width, height).data
  const land = new Uint8Array(width * height)
  const roof = new Uint8Array(width * height)

  const isRoofColor = (r, g, b) => {
    const darkTerracotta = Math.abs(r - 139) + Math.abs(g - 69) + Math.abs(b - 42) < 105
    const warmBrick = Math.abs(r - 162) + Math.abs(g - 81) + Math.abs(b - 52) < 105
    const terracottaHighlight = Math.abs(r - 191) + Math.abs(g - 96) + Math.abs(b - 64) < 105
    return darkTerracotta || warmBrick || terracottaHighlight
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x
      const offset = pixel * 4
      const alpha = pixels[offset + 3]
      if (alpha > 18) land[pixel] = 1
      if (alpha > 90 && isRoofColor(pixels[offset], pixels[offset + 1], pixels[offset + 2])) {
        roof[pixel] = 1
      }
    }
  }

  // Keep only building-sized connected roof regions, ignoring tiny map details.
  const solid = new Uint8Array(width * height)
  const visited = new Uint8Array(width * height)
  const queue = []
  for (let start = 0; start < roof.length; start++) {
    if (!roof[start] || visited[start]) continue
    queue.length = 0
    queue.push(start)
    visited[start] = 1
    let head = 0
    let minX = width, minY = height, maxX = 0, maxY = 0
    const component = []

    while (head < queue.length) {
      const index = queue[head++]
      component.push(index)
      const x = index % width
      const y = Math.floor(index / width)
      minX = Math.min(minX, x)
      minY = Math.min(minY, y)
      maxX = Math.max(maxX, x)
      maxY = Math.max(maxY, y)
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue
          const nx = x + dx
          const ny = y + dy
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
          const next = ny * width + nx
          if (roof[next] && !visited[next]) {
            visited[next] = 1
            queue.push(next)
          }
        }
      }
    }

    const componentWidth = maxX - minX + 1
    const componentHeight = maxY - minY + 1
    if (component.length >= 28 && componentWidth >= 9 && componentHeight >= 6) {
      for (const index of component) solid[index] = 1
    }
  }

  return { width, height, land, solid }
}

export function isWalkable(x, y, radius = 16, mask = null) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false
  if (x < radius || y < radius || x > WORLD.width - radius || y > WORLD.height - radius) return false
  if (!mask) return true

  const px = x / WORLD.width * (mask.width - 1)
  const py = y / WORLD.height * (mask.height - 1)
  const radiusX = Math.max(1, radius / WORLD.width * mask.width)
  const radiusY = Math.max(1, radius / WORLD.height * mask.height)
  const reach = Math.max(radiusX, radiusY)
  const minX = Math.max(0, Math.floor(px - reach))
  const maxX = Math.min(mask.width - 1, Math.ceil(px + reach))
  const minY = Math.max(0, Math.floor(py - reach))
  const maxY = Math.min(mask.height - 1, Math.ceil(py + reach))

  for (let sampleY = minY; sampleY <= maxY; sampleY++) {
    for (let sampleX = minX; sampleX <= maxX; sampleX++) {
      const dx = (sampleX - px) / radiusX
      const dy = (sampleY - py) / radiusY
      if (dx * dx + dy * dy > 1) continue
      const index = sampleY * mask.width + sampleX
      if (!mask.land[index] || mask.solid[index]) return false
    }
  }
  return true
}
