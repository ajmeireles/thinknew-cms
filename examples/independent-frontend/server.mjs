import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'

const escape = (value) => String(value).replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

export function createFrontend({ backend = 'http://127.0.0.1:3000' } = {}) {
  const endpoint = new URL('/api/pages', backend)
  endpoint.search = new URLSearchParams({
    'where[_status][equals]': 'published',
    'select[title]': 'true',
    'select[slug]': 'true',
    'select[_status]': 'true',
    depth: '0',
    limit: '100',
  }).toString()

  return createServer(async (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    if (req.method !== 'GET' || req.url !== '/') {
      res.writeHead(404).end('Not found')
      return
    }
    try {
      const response = await fetch(endpoint, { redirect: 'error', signal: AbortSignal.timeout(5000) })
      if (!response.ok) throw new Error('Backend request failed')
      const { docs } = await response.json()
      if (!Array.isArray(docs)) throw new Error('Invalid response')
      const items = docs.filter((doc) => doc._status === 'published' && typeof doc.title === 'string' && typeof doc.slug === 'string')
      res.end('<!doctype html><html lang="en"><meta charset="utf-8"><title>ThinkNew independent frontend</title><h1>Published pages</h1><ul>' +
        items.map((doc) => '<li>' + escape(doc.title) + ' (' + escape(doc.slug) + ')</li>').join('') +
        '</ul></html>')
    } catch {
      res.writeHead(502).end('Content service unavailable')
    }
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createFrontend({ backend: process.env.THINKNEW_CONTENT_URL || 'http://127.0.0.1:3000' })
  server.listen(3300, '127.0.0.1', () => console.log('Independent frontend: http://127.0.0.1:3300'))
}
