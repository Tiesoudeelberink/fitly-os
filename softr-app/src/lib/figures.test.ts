/// <reference types="node" />
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Formatting } from '@softr/sdk'
import { fillBuckets, pivot, relativeTime } from './figures.ts'

test('a trend starts at the first whole bucket of its window', () => {
  const rows = [
    { x: '2026-08-14', v: 1 },
    { x: '2026-09-02', v: 2 },
    { x: '2026-10-05', v: 3 },
  ]
  const months = (from: string) =>
    fillBuckets([rows], 'month', from, '2026-10-21').map((row) => row.x)
  assert.deepEqual(
    months('2026-08-12'),
    ['2026-09', '2026-10'],
    'August holds only part of the window',
  )
  assert.deepEqual(
    months('2026-08-01'),
    ['2026-08', '2026-09', '2026-10'],
    'a window from the first of the month keeps it',
  )
  // 2026-08-10 is a Monday.
  const weeks = (from: string) =>
    fillBuckets([rows], 'week', from, '2026-08-20').map((row) => row.x)
  assert.equal(
    weeks('2026-08-12')[0],
    '2026-08-17',
    'a window from a Wednesday',
  )
  assert.equal(weeks('2026-08-10')[0], '2026-08-10', 'a window from a Monday')
})

test('a window inside the current bucket keeps that bucket', () => {
  const rows = [{ x: '2026-10-08', v: 2 }]
  assert.deepEqual(
    fillBuckets([rows], 'month', '2026-10-07', '2026-10-21').map(
      (row) => row.x,
    ),
    ['2026-10'],
    'two weeks into October is still October',
  )
  // 2026-10-19 is a Monday.
  assert.deepEqual(
    fillBuckets(
      [[{ x: '2026-10-20', v: 1 }]],
      'week',
      '2026-10-20',
      '2026-10-21',
    ).map((row) => row.x),
    ['2026-10-19'],
    'a window from this Tuesday is this week',
  )
})

test('a stacked bar over a week puts each timestamp in its week and adds the parts up', () => {
  // 2026-10-05 and 2026-10-12 are Mondays.
  const rows = [
    { x: '2026-10-05T08:00:00.000Z', s: 'Bug', v: 1 },
    { x: '2026-10-07T15:00:00.000Z', s: 'Bug', v: 1 },
    { x: '2026-10-08T09:00:00.000Z', s: 'Question', v: 1 },
    { x: '2026-10-13T11:00:00.000Z', s: 'Bug', v: 1 },
    { x: 'No date', s: 'Bug', v: 2 },
  ]
  assert.deepEqual(pivot(rows, 'week'), {
    rows: [
      { x: '2026-10-05', Bug: 2, Question: 1 },
      { x: '2026-10-12', Bug: 1 },
      { x: 'No date', Bug: 2 },
    ],
    series: ['Bug', 'Question'],
  })
  assert.equal(
    pivot(rows).rows.length,
    5,
    'without a bucket, each x is its own bar',
  )
})

test('a timestamp from the last day reads in hours, any other date in days', () => {
  const formatting: Formatting = {
    dateLocale: 'en-US',
    numberLocale: 'en-US',
    timeZone: null,
    fixedDate: null,
    weekStart: null,
    language: 'en',
    rtl: false,
  }
  const now = '2026-10-21T14:00:00.000Z'
  const when = (value: string) => relativeTime(value, now, formatting)
  assert.equal(when('2026-10-21T14:00:20.000Z'), 'Now')
  assert.equal(when('2026-10-21T13:35:00.000Z'), '25m ago')
  assert.equal(when('2026-10-21T10:00:00.000Z'), '4h ago')
  assert.equal(
    when('2026-10-20T20:00:00.000Z'),
    '18h ago',
    'less than a day ago',
  )
  assert.equal(when('2026-10-19T09:00:00.000Z'), '2 days ago')
  assert.equal(when('2026-10-21'), 'Today', 'a date alone has no hours')
  assert.equal(when('2026-10-20'), 'Yesterday')
  assert.equal(when('2026-09-01'), 'Sep 1, 2026', 'more than a week away')
})

test('days count in the app time zone', () => {
  const formatting: Formatting = {
    dateLocale: 'en-US',
    numberLocale: 'en-US',
    timeZone: 'Pacific/Auckland',
    fixedDate: null,
    weekStart: null,
    language: 'en',
    rtl: false,
  }
  // 3:00 on Oct 22 in Auckland, still Oct 21 in UTC.
  const now = '2026-10-21T14:00:00.000Z'
  assert.equal(relativeTime('2026-10-22', now, formatting), 'Today')
  assert.equal(
    relativeTime('2026-10-19T09:00:00.000Z', now, formatting),
    '3 days ago',
    'Oct 19 in Auckland',
  )
})
