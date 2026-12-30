import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { buildConfig, getPayload } from 'payload'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant'

if (process.env.CI !== 'true' || process.env.DATABASE_URL !== 'postgresql://tenant_ci:tenant_ci_disposable@127.0.0.1:5432/tenant_ci') {
  throw new Error('Disposable tenant CI database required')
}
const platform = ({ req }) => req.user?.role === 'platform'
const signedIn = ({ req }) => Boolean(req.user)
const config = buildConfig({
  secret: 'tenant-fixture-disposable-secret',
  db: postgresAdapter({ pool: { connectionString: process.env.DATABASE_URL } }),
  admin: { user: 'users' },
  typescript: { autoGenerate: false },
  collections: [
    { slug: 'users', auth: true, access: { create: platform, update: platform, delete: platform, read: platform }, fields: [
      { name: 'role', type: 'select', options: ['platform', 'editor'], defaultValue: 'editor', required: true }
    ] },
    { slug: 'tenants', access: { create: platform, update: platform, delete: platform, read: signedIn }, fields: [
      { name: 'name', type: 'text', required: true }
    ] },
    { slug: 'settings', access: { create: signedIn, read: signedIn, update: signedIn, delete: platform }, fields: [
      { name: 'label', type: 'text', required: true }
    ] },
    { slug: 'articles', versions: { drafts: true }, access: { create: signedIn, read: signedIn, update: signedIn, delete: signedIn }, fields: [
      { name: 'title', type: 'text', required: true }
    ] }
  ],
  plugins: [multiTenantPlugin({
    collections: { articles: {}, settings: { isGlobal: true } },
    cleanupAfterTenantDelete: false,
    userHasAccessToAllTenants: user => user.role === 'platform'
  })]
})
const payload = await getPayload({ config })
try {
  const a = await payload.create({ collection: 'tenants', data: { name: 'A' } })
  const b = await payload.create({ collection: 'tenants', data: { name: 'B' } })
  const editor = await payload.create({ collection: 'users', data: { email: 'a@example.invalid', password: randomBytes(32).toString('hex'), role: 'editor', tenants: [{ tenant: a.id }] } })
  const editorB = await payload.create({ collection: 'users', data: { email: 'b@example.invalid', password: randomBytes(32).toString('hex'), role: 'editor', tenants: [{ tenant: b.id }] } })
  const administrator = await payload.create({ collection: 'users', data: { email: 'platform@example.invalid', password: randomBytes(32).toString('hex'), role: 'platform' } })
  const user = { ...editor, collection: 'users' }
  const own = await payload.create({ collection: 'articles', data: { title: 'A article', tenant: a.id, _status: 'published' }, draft: false })
  const other = await payload.create({ collection: 'articles', data: { title: 'B article', tenant: b.id, _status: 'published' }, draft: false })
  const scope = { collection: 'articles', user, overrideAccess: false }
  const result = await payload.find(scope)
  assert.deepEqual(result.docs.map(doc => doc.id), [own.id])
  console.log('PASS D01/D02 own list and foreign exclusion')
  await assert.rejects(payload.findByID({ ...scope, id: other.id }))
  await assert.rejects(payload.create({ ...scope, data: { title: 'forbidden', tenant: b.id } }))
  await assert.rejects(payload.update({ ...scope, id: own.id, data: { tenant: b.id } }))
  console.log('PASS D03 foreign create and reassignment denied')
  await assert.rejects(payload.update({ ...scope, id: other.id, data: { title: 'forbidden' } }))
  await assert.rejects(payload.delete({ ...scope, id: other.id }))
  assert.equal((await payload.findByID({ collection: 'articles', id: other.id })).title, 'B article')
  console.log('PASS D04 foreign update/delete denied')
  await assert.rejects(payload.update({ collection: 'users', id: editor.id, user, overrideAccess: false, data: { role: 'platform', tenants: [{ tenant: b.id }] } }))
  console.log('PASS D05 privilege change denied')
  for (const data of [{ role: 'platform' }, { tenants: [{ tenant: b.id }] }]) {
    await assert.rejects(payload.update({ collection: 'users', id: editor.id, user, overrideAccess: false, data }))
  }
  const unchanged = await payload.findByID({ collection: 'users', id: editor.id, depth: 0 })
  assert.equal(unchanged.role, 'editor')
  assert.deepEqual(unchanged.tenants.map(row => row.tenant), [a.id])
  console.log('PASS D05 separate escalation attempts and unchanged membership')
  const scopeB = { collection: 'articles', user: { ...editorB, collection: 'users' }, overrideAccess: false }
  assert.deepEqual((await payload.find(scopeB)).docs.map(doc => doc.id), [other.id])
  await assert.rejects(payload.findByID({ ...scopeB, id: own.id }))
  await assert.rejects(payload.create({ ...scopeB, data: { title: 'forbidden', tenant: a.id } }))
  await assert.rejects(payload.update({ ...scopeB, id: other.id, data: { tenant: a.id } }))
  await assert.rejects(payload.update({ ...scopeB, id: own.id, data: { title: 'forbidden' } }))
  await assert.rejects(payload.delete({ ...scopeB, id: own.id }))
  assert.equal((await payload.findByID({ collection: 'articles', id: own.id })).title, 'A article')
  console.log('PASS D01-D04 symmetric editor B')
  const adminScope = { collection: 'articles', user: { ...administrator, collection: 'users' }, overrideAccess: false }
  assert.deepEqual(new Set((await payload.find(adminScope)).docs.map(doc => doc.id)), new Set([own.id, other.id]))
  for (const id of [own.id, other.id]) {
    const updated = await payload.update({ ...adminScope, id, data: { title: 'Platform edit', _status: 'published' }, draft: false })
    assert.equal(updated.title, 'Platform edit')
  }
  console.log('PASS D10 explicit platform administrator read and update')
  for (const [caller, ownTenant, foreignTenant, foreignScope] of [[scope, a, b, scopeB], [scopeB, b, a, scope]]) {
    const draft = await payload.create({ ...caller, draft: true, data: { title: 'Private draft', tenant: ownTenant.id } })
    await assert.rejects(payload.findByID({ ...foreignScope, id: draft.id, draft: true }))
    await assert.rejects(payload.create({ ...caller, draft: true, data: { title: 'Forbidden draft', tenant: foreignTenant.id } }))
    await assert.rejects(payload.update({ ...caller, id: draft.id, draft: true, data: { tenant: foreignTenant.id } }))
    assert.equal((await payload.findByID({ ...caller, id: draft.id, draft: true, depth: 0 })).tenant, ownTenant.id)
  }
  console.log('PASS D03 symmetric draft membership enforcement')
  const settingsA = await payload.create({ collection: 'settings', data: { label: 'Brand A', tenant: a.id } })
  const settingsB = await payload.create({ collection: 'settings', data: { label: 'Brand B', tenant: b.id } })
  for (const [caller, ownSettings, foreignSettings] of [[scope, settingsA, settingsB], [scopeB, settingsB, settingsA]]) {
    const settingsScope = { ...caller, collection: 'settings' }
    assert.deepEqual((await payload.find(settingsScope)).docs.map(doc => doc.id), [ownSettings.id])
    await assert.rejects(payload.update({ ...settingsScope, id: foreignSettings.id, data: { label: 'Forbidden' } }))
    assert.equal((await payload.update({ ...settingsScope, id: ownSettings.id, data: { label: ownSettings.label + ' edited' } })).label, ownSettings.label + ' edited')
  }
  console.log('PASS D09 symmetric tenant settings isolation')
  for (const id of [own.id, other.id]) {
    const published = await payload.findByID({ collection: 'articles', id, draft: false, depth: 0 })
    assert.equal(published._status, 'published', 'Public delivery fixture must be explicitly published')
  }
  const trustedTenants = new Map([['a', a.id], ['b', b.id]])
  async function publishedContent(tenantKey) {
    const tenant = trustedTenants.get(tenantKey)
    if (tenant === undefined) throw new Error('Unknown tenant')
    return payload.find({ collection: 'articles', overrideAccess: true, draft: false, depth: 0,
      where: { and: [{ tenant: { equals: tenant } }, { _status: { equals: 'published' } }] },
      select: { title: true }, limit: 100 })
  }
  await assert.rejects(publishedContent(undefined))
  await assert.rejects(publishedContent('unknown'))
  await assert.rejects(payload.find({ collection: 'articles', overrideAccess: false }), { status: 403 })
  console.log('PASS D06 missing/unknown tenant and direct anonymous access denied')
  for (const [key, expected] of [['a', own], ['b', other]]) {
    const result = await publishedContent(key)
    assert.deepEqual(result.docs.map(doc => doc.id), [expected.id])
    assert.equal(result.docs[0].title, 'Platform edit')
  }
  console.log('PASS D07 trusted tenant delivery excludes drafts and foreign content')
  const servers = []
  const children = []
  try {
    for (const [key, expected] of [['a', own], ['b', other]]) {
      const backend = createServer(async (req, res) => {
        if (req.method !== 'GET' || req.url !== '/api/pages?where%5B_status%5D%5Bequals%5D=published&select%5Btitle%5D=true&select%5Bslug%5D=true&select%5B_status%5D=true&depth=0&limit=100') {
          res.writeHead(404).end()
          return
        }
        try {
          const result = await publishedContent(key)
          res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ docs: result.docs.map(doc => ({ title: doc.title, slug: String(doc.id), _status: 'published' })) }))
        } catch {
          res.writeHead(502).end()
        }
      })
      servers.push(backend)
      backend.listen(0, '127.0.0.1')
      await once(backend, 'listening')
      const child = spawn(process.execPath, ['--input-type=module', '-e', "import { createFrontend } from './examples/independent-frontend/server.mjs'; const server = createFrontend({backend:process.env.CONTENT_URL}); server.listen(0,'127.0.0.1',()=>console.log(server.address().port))"], { env: { CONTENT_URL: 'http://127.0.0.1:' + backend.address().port }, stdio: ['ignore', 'pipe', 'inherit'] })
      children.push(child)
      const port = await Promise.race([once(child.stdout, 'data').then(([data]) => Number(String(data).trim())), once(child, 'exit').then(() => { throw new Error('Frontend exited') })])
      const response = await fetch('http://127.0.0.1:' + port, { signal: AbortSignal.timeout(5000) })
      assert.equal(response.status, 200)
      const html = await response.text()
      assert.ok(html.includes('(' + expected.id + ')'))
      assert.ok(!html.includes('(' + (key === 'a' ? other.id : own.id) + ')'))
      assert.ok(!html.includes('Private draft'))
    }
    console.log('PASS D08 independent frontend processes receive only assigned published content')
  } finally {
    for (const child of children) child.kill()
    for (const server of servers) await new Promise(resolve => server.close(resolve))
  }
  // D11: version history is a separate access surface from current documents.
  // Read and restore permissions must be checked on the actual native operations.
  const denied = error => [403, 404].includes(error?.status)
  for (const [caller, ownTenant, ownDoc, foreignDoc] of [[scope, a, own, other], [scopeB, b, other, own]]) {
    const ownHistory = await payload.findVersions({ ...caller, where: { parent: { equals: ownDoc.id } }, depth: 0, limit: 100 })
    assert.ok(ownHistory.docs.length > 0, 'Own history must exist')
    assert.ok(ownHistory.docs.every(doc => doc.version.tenant === ownTenant.id))
    const foreignHistory = await payload.findVersions({ ...caller, where: { parent: { equals: foreignDoc.id } }, depth: 0, limit: 100 })
    assert.equal(foreignHistory.totalDocs, 0)
    // Privileged setup reads are confined to this synthetic test fixture.
    const foreignVersion = (await payload.findVersions({ collection: 'articles', overrideAccess: true, where: { parent: { equals: foreignDoc.id } }, depth: 0, limit: 1 })).docs[0]
    assert.ok(foreignVersion, 'Foreign history must exist')
    const foreignBefore = await payload.findByID({ collection: 'articles', id: foreignDoc.id, overrideAccess: true, depth: 0, draft: false })
    await assert.rejects(payload.findVersionByID({ ...caller, id: String(foreignVersion.id), depth: 0 }), denied)
    await assert.rejects(payload.restoreVersion({ ...caller, id: String(foreignVersion.id) }), denied)
    const foreignAfter = await payload.findByID({ collection: 'articles', id: foreignDoc.id, overrideAccess: true, depth: 0, draft: false })
    assert.equal(foreignAfter.title, foreignBefore.title)
    assert.equal(foreignAfter.tenant, foreignBefore.tenant)
    const ownVersion = ownHistory.docs.find(doc => doc.version._status === 'published' && doc.version.title !== 'Platform edit')
    assert.ok(ownVersion, 'An earlier published version must exist')
    assert.equal((await payload.findVersionByID({ ...caller, id: String(ownVersion.id), depth: 0 })).version.tenant, ownTenant.id)
    await payload.restoreVersion({ ...caller, id: String(ownVersion.id) })
    const restored = await payload.findByID({ ...caller, id: ownDoc.id, depth: 0, draft: false })
    assert.equal(restored.tenant, ownTenant.id)
    assert.equal(restored.title, ownVersion.version.title)
  }
  console.log('PASS D11 symmetric version list/read/restore isolation and own restoration')
  // D12: an authenticated editor with no tenant membership must not gain access.
  const unassigned = await payload.create({ collection: 'users', overrideAccess: true, data: { email: 'unassigned@example.invalid', password: randomBytes(32).toString('hex'), role: 'editor', tenants: [] } })
  const noTenant = { collection: 'articles', user: { ...unassigned, collection: 'users' }, overrideAccess: false }
  await assert.rejects(payload.find(noTenant), denied)
  await assert.rejects(payload.findByID({ ...noTenant, id: own.id }), denied)
  await assert.rejects(payload.create({ ...noTenant, data: { title: 'Forbidden', tenant: a.id } }), denied)
  await assert.rejects(payload.update({ ...noTenant, id: own.id, data: { title: 'Forbidden' } }), denied)
  await assert.rejects(payload.delete({ ...noTenant, id: own.id }), denied)
  await assert.rejects(payload.findVersions(noTenant), denied)
  console.log('PASS D12 unassigned editor denied current and historical content access')
} finally {
  await payload.destroy()
}
