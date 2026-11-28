import { createMiddleware } from '@tanstack/react-start'

/**
 * When a server function refuses its input, TanStack Start throws an error
 * whose message is the list of issues as JSON. This keeps only the first
 * issue's message, so a form can show the error as it is. The full list,
 * with the field each issue is about, stays in the server log.
 */
export const plainValidationErrors = createMiddleware({
  type: 'function',
}).server(async ({ next }) => {
  try {
    return await next()
  } catch (error) {
    const plain = toPlainError(error)
    if (plain !== error) console.error(error)
    throw plain
  }
})

export function toPlainError(error: unknown): unknown {
  if (!(error instanceof Error)) return error
  const message = firstIssueMessage(error.message)
  return message === undefined ? error : new Error(message)
}

function firstIssueMessage(text: string): string | undefined {
  let issues: unknown
  try {
    issues = JSON.parse(text)
  } catch {
    return undefined
  }
  if (!Array.isArray(issues)) return undefined
  const first: unknown = issues[0]
  if (typeof first !== 'object' || first === null) return undefined
  if (!('message' in first) || !('path' in first)) return undefined
  if (!Array.isArray(first.path)) return undefined
  return typeof first.message === 'string' ? first.message : undefined
}
