import test from 'node:test'
import assert from 'node:assert/strict'
import { WORLD, getSpawnPoint, isWalkable } from '../src/utils/mapData.js'

test('world dimensions match the authored city map and collision grid', () => {
  assert.equal(WORLD.width, 8000)
  assert.equal(WORLD.height, 8000)
})

test('spawn uses the exact coordinates authored in collision.json', () => {
  const spawn = getSpawnPoint()
  assert.deepEqual(spawn, { x: 6947, y: 4000 })
  assert.equal(isWalkable(spawn.x, spawn.y), true)
})

test('world boundaries reject positions outside the authored map', () => {
  assert.equal(isWalkable(-20, WORLD.height / 2), false)
  assert.equal(isWalkable(WORLD.width + 20, WORLD.height / 2), false)
  assert.equal(isWalkable(WORLD.width / 2, -20), false)
  assert.equal(isWalkable(WORLD.width / 2, WORLD.height + 20), false)
})
