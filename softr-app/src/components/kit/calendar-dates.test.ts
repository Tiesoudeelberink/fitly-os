/// <reference types="node" />
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  capListDays,
  dayIn,
  daysCovered,
  isRealDay,
  overlaps,
  storedEnd,
  storedStart,
  weekOf,
} from './calendar-dates.ts'

const WARSAW = 'Europe/Warsaw'

test('a link names a day only if the day exists', () => {
  assert.equal(isRealDay('2026-02-28'), true)
  assert.equal(isRealDay('2026-02-30'), false)
  assert.equal(isRealDay('2026-2-3'), false)
  assert.equal(isRealDay(undefined), false)
})

test('a day is read in the zone the calendar draws in, not on the UTC clock', () => {
  // Midnight in Warsaw is still the day before in UTC.
  assert.equal(dayIn(new Date('2026-10-28T23:00:00Z'), WARSAW), '2026-10-29')
})

test('a week starts on the day the app counts first', () => {
  assert.deepEqual(weekOf('2026-10-29', 1), [
    '2026-10-26',
    '2026-10-27',
    '2026-10-28',
    '2026-10-29',
    '2026-10-30',
    '2026-10-31',
    '2026-11-01',
  ])
  assert.equal(weekOf('2026-10-29', 0)[0], '2026-10-25')
})

test("a move goes back in the shape each field stores, a day field taking the last day the calendar's exclusive end covers", () => {
  const midnight = new Date('2026-10-28T23:00:00Z')
  assert.equal(storedStart(midnight, true, WARSAW), '2026-10-29')
  assert.equal(storedStart(midnight, false, WARSAW), '2026-10-28T23:00:00.000Z')
  assert.equal(
    storedEnd(new Date('2026-10-31T23:00:00Z'), true, true, WARSAW),
    '2026-10-31',
  )
  assert.equal(
    storedEnd(new Date('2026-10-30T15:00:00Z'), false, true, WARSAW),
    '2026-10-30',
  )
})

test('an entry stored with its last day overlaps that whole day, and not the next', () => {
  const entry = { start: '2026-10-29', end: '2026-10-30' }
  const day = (date: string) =>
    [
      new Date(`${date}T00:00:00+01:00`),
      new Date(`${date}T23:59:59+01:00`),
    ] as const
  assert.equal(overlaps(entry, ...day('2026-10-30'), WARSAW), true)
  assert.equal(overlaps(entry, ...day('2026-10-31'), WARSAW), false)
})

test('a list draws an entry on every day it covers, an end at midnight belonging to the day before', () => {
  assert.deepEqual(
    daysCovered({ start: '2026-10-29', end: '2026-10-31' }, WARSAW),
    ['2026-10-29', '2026-10-30'],
  )
  assert.deepEqual(
    daysCovered(
      { start: '2026-10-29T08:00:00Z', end: '2026-10-29T23:00:00Z' },
      WARSAW,
    ),
    ['2026-10-29'],
  )
})

test('a busy list day keeps its spans, fills the rest up to the limit, and counts everything in Show all', () => {
  const span = { id: 'span', start: '2026-10-28', end: '2026-10-31' }
  const singles = ['a', 'b', 'c'].map((id) => ({
    id,
    start: '2026-10-29T08:00:00Z',
  }))
  const kept = capListDays([span, ...singles], 2, WARSAW)
  assert.deepEqual(
    kept.map((event) => event.id),
    ['span', 'a', 'more:2026-10-29'],
  )
  assert.equal(kept.at(-1)?.title, 'Show all 4')
})
