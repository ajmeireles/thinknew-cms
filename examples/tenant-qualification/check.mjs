import assert from 'node:assert/strict'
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
    { slug: 'articles', access: { create: signedIn, read: signedIn, update: signedIn, delete: signedIn }, fields: [
      { name: 'title', type: 'text', required: true }
    ] }
  ],
  plugins: [multiTenantPlugin({
    collections: { articles: {} },
    cleanupAfterTenantDelete: false,
    userHasAccessToAllTenants: user => user.role === 'platform'
  })]
})
const payload = await getPayload({ config })
try {
  const a = await payload.create({ collection: 'tenants', data: { name: 'A' } })
  const b = await payload.create({ collection: 'tenants', data: { name: 'B' } })
  const editor = await payload.create({ collection: 'users', data: { email: 'a@example.invalid', password: randomBytes(32).toString('hex'), role: 'editor', tenants: [{ tenant: a.id }] } })
  const user = { ...editor, collection: 'users' }
  const own = await payload.create({ collection: 'articles', data: { title: 'A article', tenant: a.id } })
  const other = await payload.create({ collection: 'articles', data: { title: 'B article', tenant: b.id } })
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
} finally {
  await payload.destroy()
}
