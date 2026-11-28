import { createCsrfMiddleware, createStart } from '@tanstack/react-start'
import { softrAuthMiddleware } from '@softr/sdk'
import { plainValidationErrors } from '#/lib/plain-validation-errors.ts'

export const startInstance = createStart(() => ({
  requestMiddleware: [
    createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === 'serverFn' }),
    softrAuthMiddleware(),
  ],
  functionMiddleware: [plainValidationErrors],
}))
