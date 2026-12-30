import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAP_VIEWBOX, WORLD, getSpawnPoint, isWalkable
} from '../src/utils/mapData.js'

test('the world preserves the proportions of the supplied map.svg viewBox', () => {
  const sourceRatio = MAP_VIEWBOX.width / MAP_VIEWBOX.height
  const worldRatio = WORLD.width / WORLD.height
  assert.ok(Math.abs(sourceRatio - worldRatio) < 0.001)
})

test('the initial spawn is inside the scaled map bounds', () => {
  const spawn = getSpawnPoint()
  assert.ok(spawn.x > 0 && spawn.x < WORLD.width)
  assert.ok(spawn.y > 0 && spawn.y < WORLD.height)
  assert.equal(isWalkable(spawn.x, spawn.y), true)
})

test('the world boundary rejects positions outside the original map', () => {
  assert.equal(isWalkable(-20, WORLD.height / 2), false)
  assert.equal(isWalkable(WORLD.width + 20, WORLD.height / 2), false)
  assert.equal(isWalkable(WORLD.width / 2, -20), false)
  assert.equal(isWalkable(WORLD.width / 2, WORLD.height + 20), false)
})

test('the map collision mask is optional until the SVG finishes loading', () => {
  assert.equal(isWalkable(WORLD.width / 2, WORLD.height / 2), true)
  assert.equal(isWalkable(WORLD.width / 2, WORLD.height / 2, 18), true)
})
