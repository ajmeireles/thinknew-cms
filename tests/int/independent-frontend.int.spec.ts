import { createServer } from 'node:http'
import { once } from 'node:events'
import { test, expect } from 'vitest'
// @ts-expect-error The independent JavaScript example intentionally has no TypeScript dependency.
import { createFrontend } from '../../examples/independent-frontend/server.mjs'

test('independent frontend handles backend failure without exposing response details', async () => {
  const backend = createServer((_req, res) => res.writeHead(503).end('private diagnostic'))
  backend.listen(0, '127.0.0.1')
  await once(backend, 'listening')
  const address = backend.address()
  if (!address || typeof address === 'string') throw new Error('Missing backend address')
  const frontend = createFrontend({ backend: 'http://127.0.0.1:' + address.port })
  frontend.listen(0, '127.0.0.1')
  await once(frontend, 'listening')
  try {
    const local = frontend.address()
    if (!local || typeof local === 'string') throw new Error('Missing frontend address')
    const response = await fetch('http://127.0.0.1:' + local.port)
    expect(response.status).toBe(502)
    expect(await response.text()).toBe('Content service unavailable')
    await new Promise<void>((resolve, reject) => backend.close((error) => error ? reject(error) : resolve()))
    const offline = await fetch('http://127.0.0.1:' + local.port)
    expect(offline.status).toBe(502)
    expect(await offline.text()).toBe('Content service unavailable')
  } finally {
    if (backend.listening) await new Promise<void>((resolve) => backend.close(() => resolve()))
    await new Promise<void>((resolve) => frontend.close(() => resolve()))
  }
})
