import collisionData from '../../collision.json'
import { createWorld } from '../../collision.js'

// These dimensions and coordinates are authored by city-map.svg and
// collision.json. Keep them in lockstep; never rescale the source assets.
export const WORLD = Object.freeze({ width: collisionData.width, height: collisionData.height })
export const collisionWorld = createWorld(collisionData)

export function getSpawnPoint() {
  return { x: collisionData.spawn.x, y: collisionData.spawn.y }
}

export function isWalkable(x, y, radius = 20) {
  return !collisionWorld.blocked(x, y, radius)
}
