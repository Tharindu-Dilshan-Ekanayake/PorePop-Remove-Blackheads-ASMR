import assert from 'node:assert/strict'
import { test } from 'node:test'

import { accept, boardsFor, closeSpaBoards, guestName, MAX_RUSH, openSpaBoards, submit, weekOf } from '../src/spaBoards.js'

const NOW = Date.UTC(2026, 11, 29, 12)

test('a claim is kept within what a person can do', () => {
  const first = accept(null, { pores: 1e9, stars: 1e9, rush: 1e9 }, NOW)
  assert.equal(first.pores, 5000)
  assert.equal(first.stars, Math.floor(5000 / 27) * 3)
  assert.equal(first.rush, 0)
  const next = accept(first, { pores: 1e9 }, NOW + 10_000)
  assert.equal(next.pores, 5000 + 200 + 80)
  assert.equal(accept(null, { pores: 'x', stars: NaN, rush: -4 }, NOW).pores, 0)
  assert.equal(accept(null, { rush: MAX_RUSH }, NOW).rush, MAX_RUSH)
})

test('scores never go down, but the rush starts over every week', () => {
  const a = accept(null, { pores: 100, stars: 3, rush: 90 }, NOW)
  const b = accept(a, { pores: 10, stars: 0, rush: 40 }, NOW + 5000)
  assert.deepEqual([b.pores, b.stars, b.rush], [100, 3, 90])
  const c = accept(b, { pores: 100, stars: 3, rush: 40 }, NOW + 7 * 86_400_000)
  assert.equal(c.rush, 40)
  assert.equal(c.best, 90)
})

test('weeks start on Monday', () => {
  assert.equal(weekOf(Date.UTC(2026, 11, 28)), weekOf(Date.UTC(2027, 0, 3, 23)))
  assert.notEqual(weekOf(Date.UTC(2026, 11, 27, 23)), weekOf(Date.UTC(2026, 11, 28)))
})

test('boards: best first, your own line marked, no ids given away', async () => {
  await openSpaBoards({ mongoUri: null, path: ':memory:' })
  await submit({ playerId: 'guest-a', verified: false, name: 'Rude word' }, { pores: 60, stars: 6, rush: 80 }, NOW)
  await submit({ playerId: 'b', verified: true, name: 'Bea' }, { pores: 90, stars: 3, rush: 120 }, NOW)
  assert.equal(await submit({ playerId: 'b', verified: true, name: 'Bea' }, { rush: 500 }, NOW + 500), null)
  const { rush, stars } = await boardsFor('guest-a', NOW)
  assert.deepEqual(rush.top, [{ name: 'Bea', value: 120, me: false }, { name: guestName('guest-a'), value: 80, me: true }])
  assert.deepEqual(rush.you, { value: 80, place: 2 })
  assert.equal(stars.top[0].me, true)
  assert.equal((await boardsFor(null, NOW + 7 * 86_400_000)).rush.top.length, 0)
  await closeSpaBoards()
})
