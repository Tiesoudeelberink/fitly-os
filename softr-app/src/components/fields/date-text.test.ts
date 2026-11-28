import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseDay, parseTime } from './date-text.ts'

const as = (dateLocale: string, fixedDate: Parameters<typeof parseDay>[1]['fixedDate'] = null) => ({ dateLocale, fixedDate })

test('a typed date reads back in the order and the words the app shows it in', () => {
  assert.equal(parseDay('05.01.2026', as('de-DE')), '2026-01-05')
  assert.equal(parseDay('1/5/2026', as('en-US')), '2026-01-05')
  assert.equal(parseDay('5/1/2026', as('en-GB')), '2026-01-05')
  assert.equal(parseDay('5 janv. 2026', as('fr-FR')), '2026-01-05')
  assert.equal(parseDay('Jan 5, 2026', as('en-US')), '2026-01-05')
  // The words a locale puts around the date are skipped.
  assert.equal(parseDay('5 de jan. de 2026', as('pt-BR')), '2026-01-05')
  assert.equal(parseDay('23 мая 2026 г.', as('ru-RU')), '2026-05-23')
  assert.equal(parseDay('2026年1月5日', as('zh-CN')), '2026-01-05')
  assert.equal(parseDay('5 בינו׳ 2026', as('he-IL')), '2026-01-05')
  assert.equal(parseDay('11 de des. 2026', as('ca-ES')), '2026-12-11')
  // A month by name in English reads in any locale, and a year first reads in any order.
  assert.equal(parseDay('5 January 2026', as('de-DE')), '2026-01-05')
  assert.equal(parseDay('2026-01-05', as('en-US')), '2026-01-05')
  // A two-digit year is in this century.
  assert.equal(parseDay('1/5/26', as('en-US')), '2026-01-05')
})

test("a typed date follows the app's fixed format", () => {
  assert.equal(parseDay('05/01/2026', as('en-US', { format: 'DD-MM-YYYY', separator: '/', hour12: false })), '2026-01-05')
  assert.equal(parseDay('Jan 5th, 2026', as('de-DE', { format: 'FRIENDLY', separator: '-', hour12: true })), '2026-01-05')
})

test('text that is not a whole date is no date, never a guess', () => {
  for (const text of ['5', '', 'tomorrow', '2026-02-30', '13/13/2026', '1/5', '5 Foo 2026'])
    assert.equal(parseDay(text, as('en-US')), null, text)
})

test('a typed time reads on a 24-hour or a 12-hour clock, and anything else is no time', () => {
  assert.equal(parseTime('14:37'), '14:37')
  assert.equal(parseTime('1437'), '14:37')
  assert.equal(parseTime('2:37 pm'), '14:37')
  assert.equal(parseTime('9'), '09:00')
  for (const text of ['25:00', '13 pm', 'noon', '9:61']) assert.equal(parseTime(text), undefined, text)
})
