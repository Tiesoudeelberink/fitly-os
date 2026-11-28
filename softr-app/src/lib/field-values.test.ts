import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  choiceId,
  choiceLabel,
  dateText,
  idsOf,
  isEmail,
  linkId,
  linkLoader,
  linksOf,
  numberOf,
  paramOf,
  typedPhone,
} from './field-values.ts'

const COLUMNS = [
  { id: 'c1', label: 'Todo' },
  { id: 'c2', label: 'Done' },
] as const

test('a choice is read by its id in any shape, and names one of the choices or none', () => {
  assert.equal(choiceId('c2', COLUMNS), 'c2')
  assert.equal(choiceId({ id: 'c1' }, COLUMNS), 'c1')
  assert.equal(choiceId('Todo', COLUMNS), null, 'a label is not an id')
  assert.equal(choiceId(null, COLUMNS), null)
  assert.equal(choiceLabel('c1', COLUMNS), 'Todo')
  assert.equal(choiceLabel('x', COLUMNS), '')
})

test('a link reads as its entries, one or several, with a null label as empty', () => {
  assert.deepEqual(linksOf({ id: 'a', label: null }), [{ id: 'a', label: '' }])
  assert.deepEqual(
    linksOf([
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' },
    ]),
    [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' },
    ],
  )
  assert.deepEqual(linksOf(null), [])
  assert.deepEqual(
    linksOf([
      { id: 'a', label: { id: 'x', label: 'Acme' } },
      { id: 'b', label: 7 },
    ]),
    [
      { id: 'a', label: 'Acme' },
      { id: 'b', label: '7' },
    ],
    'a label that is a link or a number reads as its text',
  )
  assert.equal(linkId([{ id: 'a' }, { id: 'b' }]), 'a')
  assert.equal(linkId(''), null)
})

test('a date, a number and a param each read as their empty when the record holds nothing', () => {
  assert.equal(dateText(''), null)
  assert.equal(dateText('2026-10-13'), '2026-10-13')
  assert.equal(numberOf(undefined), null)
  assert.equal(numberOf(0), 0)
  assert.deepEqual(idsOf('c1,,c2'), ['c1', 'c2'])
  assert.deepEqual(idsOf(undefined), [])
  assert.equal(paramOf([]), undefined)
  assert.equal(paramOf(['c1', 'c2']), 'c1,c2')
})

test('a link loader searches the rows it was given by label', async () => {
  const load = linkLoader([
    { id: 'a', label: 'Acme' },
    { id: 'b', label: 'Blue Fern' },
  ])
  assert.deepEqual(await load('fern'), {
    options: [{ id: 'b', label: 'Blue Fern' }],
    nextOffset: null,
  })
  assert.deepEqual(await linkLoader()(''), { options: [], nextOffset: null })
})

test('a phone drops what a number cannot hold, but never rewrites a value saved with it', () => {
  assert.equal(typedPhone('+1 555', '+1 555a'), '+1 555')
  assert.equal(
    typedPhone('020 7946 0958 ext 12', '020 7946 0958 ext 123'),
    '020 7946 0958 ext 123',
  )
})

test('an email is checked by zod', () => {
  assert.equal(isEmail('ana@example.com'), true)
  assert.equal(isEmail('ana@example'), false)
})
