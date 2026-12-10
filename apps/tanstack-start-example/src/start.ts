import { affordances } from '@affordances/tanstack-start/server'
import { createMiddleware, createStart } from '@tanstack/react-start'

// each page's graph at its own url, its action calls, and /.well-known/affordances.json
const graph = createMiddleware({ type: 'request' }).server(affordances())

export const startInstance = createStart(() => ({ requestMiddleware: [graph] }))
