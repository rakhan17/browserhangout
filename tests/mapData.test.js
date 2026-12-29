import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ALL_TREES,
  BENCHES,
  BUILDINGS,
  FOUNTAIN,
  getSpawnPoint,
  isWalkable,
  ROADS,
  ROCKS,
  WATERFALL,
  WORLD
} from '../src/utils/mapData.js'

test('the garden spawn is on safe walkable ground', () => {
  const spawn = getSpawnPoint()
  assert.ok(spawn.x > 0 && spawn.x < WORLD.width)
  assert.ok(spawn.y > 0 && spawn.y < WORLD.height)
  assert.equal(isWalkable(spawn.x, spawn.y), true)
})

test('the shoreline blocks movement into the sea', () => {
  assert.equal(isWalkable(20, WORLD.height / 2), false)
  assert.equal(isWalkable(WORLD.width - 20, WORLD.height / 2), false)
  assert.equal(isWalkable(WORLD.width / 2, 20), false)
  assert.equal(isWalkable(WORLD.width / 2, WORLD.height - 20), false)
})

test('the fountain and waterfall pools have solid collision', () => {
  assert.equal(isWalkable(FOUNTAIN.x, FOUNTAIN.y), false)
  assert.equal(isWalkable(WATERFALL.x, WATERFALL.y), false)
})

test('trees, benches, and rocks cannot be walked through', () => {
  for (const obstacle of ALL_TREES) assert.equal(isWalkable(obstacle.x, obstacle.y), false)
  for (const obstacle of BENCHES) assert.equal(isWalkable(obstacle.x, obstacle.y), false)
  for (const obstacle of ROCKS) assert.equal(isWalkable(obstacle.x, obstacle.y), false)
})

test('V5 keeps the world focused on the garden, without city roads or buildings', () => {
  assert.equal(BUILDINGS.length, 0)
  assert.equal(ROADS.length, 0)
  assert.equal(WORLD.width, 2600)
  assert.equal(WORLD.height, 1900)
})
