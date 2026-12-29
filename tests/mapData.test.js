import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BENCHES, BUILDINGS, FOUNTAIN, getSpawnPoint, isWalkable,
  ROADS, ROCKS, TREES, WATERFALL, WORLD
} from '../src/utils/mapData.js'

test('the city spawn is on safe walkable ground', () => {
  const spawn = getSpawnPoint()
  assert.ok(spawn.x > 0 && spawn.x < WORLD.width)
  assert.ok(spawn.y > 0 && spawn.y < WORLD.height)
  assert.equal(isWalkable(spawn.x, spawn.y), true)
})

test('the coastal outline blocks the surrounding sea', () => {
  assert.equal(isWalkable(20, WORLD.height / 2), false)
  assert.equal(isWalkable(WORLD.width - 20, WORLD.height / 2), false)
  assert.equal(isWalkable(WORLD.width / 2, 20), false)
  assert.equal(isWalkable(WORLD.width / 2, WORLD.height - 20), false)
})

test('the city is larger than the previous garden map', () => {
  assert.equal(WORLD.width, 3600)
  assert.equal(WORLD.height, 5538)
  assert.ok(BUILDINGS.length >= 20)
  assert.ok(ROADS.length >= 8)
})

test('houses, trees, benches and rocks have collision', () => {
  const house = BUILDINGS[0]
  assert.equal(isWalkable(house.x + house.width / 2, house.y + house.height / 2), true)
  assert.equal(isWalkable(house.x + 2, house.y + house.height / 2), false)
  assert.equal(isWalkable(house.x + house.width / 2, house.y + house.height + 5), true)
  for (const obstacle of TREES) assert.equal(isWalkable(obstacle.x, obstacle.y), false)
  for (const obstacle of BENCHES) assert.equal(isWalkable(obstacle.x, obstacle.y), false)
  for (const obstacle of ROCKS) assert.equal(isWalkable(obstacle.x, obstacle.y), false)
})

test('trees are not placed over asphalt or zebra crossings', () => {
  for (const tree of TREES) {
    for (const road of ROADS) {
      const overlaps = tree.x > road.x - tree.r - 12 &&
        tree.x < road.x + road.width + tree.r + 12 &&
        tree.y > road.y - tree.r - 12 &&
        tree.y < road.y + road.height + tree.r + 12
      assert.equal(overlaps, false)
    }
  }
})

test('fountain and waterfall pools remain solid', () => {
  assert.equal(isWalkable(FOUNTAIN.x, FOUNTAIN.y), false)
  assert.equal(isWalkable(WATERFALL.x, WATERFALL.y), false)
})
