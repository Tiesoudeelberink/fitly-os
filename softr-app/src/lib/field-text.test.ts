/// <reference types="node" />
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fieldText } from './field-text.ts'

test('a choice or a linked record reads as its label', () => {
  assert.equal(fieldText({ id: 'c1', label: 'Open' }), 'Open')
  assert.equal(fieldText({ id: 'c1', label: null }), '')
  assert.equal(fieldText({ id: 'c1' }), '')
  assert.equal(
    fieldText({ id: 'r1', label: { id: 'r2', label: 'Acme' } }),
    'Acme',
  )
})

test('a multi-value field reads as its labels, empty ones left out', () => {
  assert.equal(
    fieldText([
      { id: 'a', label: 'Ann' },
      { id: 'b', label: '' },
      { id: 'c', label: 'Cy' },
    ]),
    'Ann, Cy',
  )
})

test('nothing reads as nothing, and a scalar as itself', () => {
  assert.equal(fieldText(null), '')
  assert.equal(fieldText(undefined), '')
  assert.equal(fieldText(42), '42')
  assert.equal(fieldText('text'), 'text')
})
