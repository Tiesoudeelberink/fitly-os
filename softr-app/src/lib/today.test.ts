/// <reference types="node" />
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { daysLate, isOverdue } from './today.ts'

test('a date and time falls on its day in the app time zone', () => {
  // Oct 22 in Auckland, still Oct 21 in UTC.
  const today = { day: '2026-10-22', zone: 'Pacific/Auckland' }
  assert.equal(isOverdue('2026-10-21', today, false), true)
  assert.equal(
    isOverdue('2026-10-21', today, true),
    false,
    'a done record is never overdue',
  )
  assert.equal(
    isOverdue('2026-10-21T12:00:00.000Z', today, false),
    false,
    'Oct 22 in Auckland',
  )
  assert.equal(isOverdue('not a date', today, false), false)
  assert.equal(daysLate('2026-10-21', today.day, today.zone), 1)
  assert.equal(
    daysLate('2026-10-21T12:00:00.000Z', today.day, today.zone),
    0,
    'Oct 22 in Auckland',
  )
  assert.equal(daysLate(null, today.day, today.zone), 0)
})
