import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import http from 'node:http'

const fixtures = JSON.parse(await readFile(process.env.TENANT_HTTP_FIXTURE, 'utf8'))
const base = 'http://127.0.0.1:3000'
const request = (path, { host = '127.0.0.1:3000', forged, token, cookie, body, method = 'GET' } = {}) => new Promise((resolve, reject) => {
  const data = body === undefined ? undefined : JSON.stringify(body)
  const req = http.request(base + path, { method, headers: {
    Host: host, ...(forged ? { 'X-Forwarded-Host': forged } : {}),
    ...(token ? { Authorization: 'JWT ' + token } : {}), ...(cookie ? { Cookie: cookie } : {}),
    ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}),
  } }, res => {
    const chunks = []
    res.on('data', chunk => chunks.push(chunk))
    res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString('utf8') }))
  })
  req.setTimeout(180000, () => req.destroy(new Error('HTTP request timed out: ' + path)))
  req.on('error', reject)
  req.end(data)
})
const status = (res, code, name) => assert.equal(res.status, code, name + ' status')
const noStore = res => assert.match(res.headers['cache-control'] ?? '', /no-store/)
const contains = (res, value) => assert.ok(res.text.includes(value), 'Missing expected marker: ' + value)
const absent = (res, value) => assert.ok(!res.text.includes(value), 'Unexpected marker: ' + value)
for (const item of fixtures) {
  const other = fixtures.find(f => f.label !== item.label)
  const host = item.label.toLowerCase() + '.example.invalid'
  const forged = other.label.toLowerCase() + '.example.invalid'
  for (const [path, title, body] of [['/http-shared', 'HTTP page ', 'HTTP body '], ['/posts/http-article', 'HTTP article ', 'HTTP article body ']]) {
    const res = await request(path, { host, forged })
    status(res, 200, path)
    noStore(res)
    contains(res, title + item.label)
    contains(res, body + item.label)
    if (path === '/http-shared') {
      contains(res, 'CTA body ' + item.label)
      contains(res, 'Article link ' + item.label)
      contains(res, 'CTA article ' + item.label)
      contains(res, 'href="/posts/http-article"')
    } else {
      absent(res, 'CTA body ' + item.label)
    }
    contains(res, 'Home ' + item.label)
    absent(res, title + other.label)
    absent(res, body + other.label)
    absent(res, 'CTA body ' + other.label)
    absent(res, 'Home ' + other.label)
  }
  const stale = await request('/http-stale-link', { host, forged })
  status(stale, 200, 'page with deleted target')
  noStore(stale)
  contains(stale, 'Retained content ' + item.label)
  contains(stale, 'Retained CTA ' + item.label)
  absent(stale, 'Obsolete link ' + item.label)
  absent(stale, 'Obsolete CTA ' + item.label)
  absent(stale, 'href="/posts/http-obsolete"')
  absent(stale, 'Retained content ' + other.label)
  status(await request('/posts/http-obsolete', { host, forged }), 404, 'deleted target')
  console.log('PASS stale relationship omission tenant ' + item.label)
  const unpublished = await request('/http-unpublished-link', { host, forged })
  status(unpublished, 200, 'page with unpublished target')
  noStore(unpublished)
  contains(unpublished, 'Retained unpublished content ' + item.label)
  contains(unpublished, 'Retained unpublished CTA ' + item.label)
  absent(unpublished, 'Unpublished link ' + item.label)
  absent(unpublished, 'Unpublished CTA ' + item.label)
  absent(unpublished, 'href="/posts/http-unpublished"')
  absent(unpublished, 'Retained unpublished content ' + other.label)
  status(await request('/posts/http-unpublished', { host, forged }), 404, 'unpublished target')
  console.log('PASS unpublished relationship omission tenant ' + item.label)
  const nav = await request('/api/tenant-navigation', { host, forged })
  status(nav, 200, 'cross-bundle tenant navigation API')
  noStore(nav)
  assert.equal(JSON.parse(nav.text).header[0].label, 'Home ' + item.label)
  console.log('PASS HTTP published Website and navigation tenant ' + item.label)
  const redirect = await request('/http-old', { host, forged })
  status(redirect, 307, 'real Website redirect')
  assert.equal(redirect.headers.location, item.label === 'A' ? '/http-shared' : '/posts/http-article')
  noStore(redirect)
  for (const path of ['/http-draft-' + item.label.toLowerCase(), '/http-draft-' + other.label.toLowerCase(), '/search', '/posts', '/posts/page/1']) {
    const res = await request(path, { host, forged })
    status(res, 404, path)
    noStore(res)
  }
  status(await request('/next/preview?previewSecret=ci-only-disposable-preview-secret&path=/http-shared', { host }), 403, 'preview')
  console.log('PASS HTTP redirect, draft and deferred route denial tenant ' + item.label)
  const login = await request('/api/users/login', { method: 'POST', body: { email: item.email, password: item.password } })
  status(login, 200, 'native HTTP login')
  const authenticated = JSON.parse(login.text)
  assert.ok(authenticated.token, 'login token missing')
  const cookie = (login.headers['set-cookie'] ?? []).map(value => value.split(';')[0]).join('; ')
  assert.ok(cookie, 'login cookie missing')
  const result = await request('/api/pages?limit=100&depth=0&draft=true', { token: authenticated.token })
  status(result, 200, 'native authenticated Pages REST')
  const docs = JSON.parse(result.text).docs
  assert.ok(docs.some(doc => doc.id === item.page))
  assert.ok(!docs.some(doc => doc.id === other.page))
  const foreign = await request('/api/pages/' + other.page + '?draft=true', { token: authenticated.token })
  assert.ok([403, 404].includes(foreign.status), 'foreign Page HTTP access')
  const rejected = await request('/api/pages/' + other.page, { token: authenticated.token, method: 'PATCH', body: { title: 'Forbidden HTTP change' } })
  assert.ok([403, 404].includes(rejected.status), 'foreign Page HTTP mutation')
  console.log('PASS HTTP native login and foreign REST denial tenant ' + item.label)
  const admin = await request('/admin/collections/pages', { cookie })
  status(admin, 200, 'authenticated native Admin Pages view')
  contains(admin, 'HTTP page ' + item.label)
  absent(admin, 'HTTP page ' + other.label)
  console.log('PASS HTTP native Admin Pages SSR tenant ' + item.label)
}
const unknown = await request('/http-shared', { host: 'unknown.example.invalid', forged: 'a.example.invalid' })
status(unknown, 404, 'unknown host')
absent(unknown, 'HTTP body A')
absent(unknown, 'HTTP body B')
const anonymous = await request('/api/pages')
assert.ok([401, 403, 404].includes(anonymous.status), 'anonymous collection read')
const loginPage = await request('/admin/login')
status(loginPage, 200, 'native Admin login page')
console.log('PASS W14 actual Next HTTP Website SSR, host/header/draft isolation, redirect and no-store, native REST login and authenticated Admin Pages SSR')
