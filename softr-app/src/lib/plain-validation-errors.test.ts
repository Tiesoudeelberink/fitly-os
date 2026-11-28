/// <reference types="node" />
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { execValidator } from '@tanstack/react-start'
import { z } from 'zod'
import { toPlainError } from './plain-validation-errors.ts'

test('a refused input shows its message, not JSON', async () => {
  const schema = z.object({
    email: z.email({ message: 'Enter a valid email address' }),
  })
  const refused: unknown = await execValidator(schema, { email: 'nope' }).then(
    () => assert.fail('the input should be refused'),
    (error: unknown) => error,
  )

  const shown = toPlainError(refused)
  assert.ok(shown instanceof Error)
  assert.equal(shown.message, 'Enter a valid email address')
})

test('any other error keeps its message', () => {
  for (const message of [
    'Only admins can invite people',
    '[1, 2]',
    '[{"message": "Rate limit"}]',
  ]) {
    const error = new Error(message)
    assert.equal(toPlainError(error), error)
  }
})
