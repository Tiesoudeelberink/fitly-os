/// <reference types="node" />
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromZoned, joinDuration, splitDuration, zonedParts } from './field-values.ts'

test('a duration splits into the units it is shown in and joins back to milliseconds', () => {
  const parts = splitDuration(93_784_500, ['d', 'h', 'm', 's', 'ms'])
  assert.deepEqual(parts, { d: 1, h: 2, m: 3, s: 4, ms: 500 })
  assert.equal(joinDuration(parts), 93_784_500)
})

test('a duration shown without days carries them in hours', () => {
  assert.deepEqual(splitDuration(90_000_000, ['h', 'm']), { d: 0, h: 25, m: 0, s: 0, ms: 0 })
})

test('an empty duration splits to zeros', () => {
  assert.deepEqual(splitDuration(null, ['h', 'm']), { d: 0, h: 0, m: 0, s: 0, ms: 0 })
})

test('a UTC instant reads in a fixed zone and writes back unchanged', () => {
  assert.deepEqual(zonedParts('2026-03-29T07:30:00Z', 'Europe/Warsaw'), { date: '2026-03-29', time: '09:30' })
  assert.equal(fromZoned('2026-03-29', '09:30', 'Europe/Warsaw'), '2026-03-29T07:30:00Z')
})

test('a wall time in a DST gap resolves forward rather than throwing', () => {
  // 02:30 does not exist in Warsaw on 2026-03-29; Temporal's 'compatible' moves it to 03:30 CEST.
  assert.equal(fromZoned('2026-03-29', '02:30', 'Europe/Warsaw'), '2026-03-29T01:30:00Z')
})
