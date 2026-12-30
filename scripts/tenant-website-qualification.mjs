import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { getPayload } from 'payload'
const { assertDisposableTenantDatabase } = await import('../src/tenancy/websiteIsolation.ts')
assertDisposableTenantDatabase()
const { default: config } = await import('../src/payload.config.ts')
const payload = await getPayload({ config })
const denied = error => [403, 404].includes(error?.status)
const context = { disableRevalidate: true }
try {
  const createTenant = name => payload.create({ collection: 'tenants', overrideAccess: true, data: { name } })
  const a = await createTenant('Synthetic A')
  const b = await createTenant('Synthetic B')
  const createEditor = (email, tenant) => payload.create({
    collection: 'users', overrideAccess: true,
    data: { email, password: randomBytes(32).toString('hex'), role: 'editor', tenants: tenant ? [{ tenant: tenant.id }] : [] },
  })
  const editorA = await createEditor('a@example.invalid', a)
  const editorB = await createEditor('b@example.invalid', b)
  const unassigned = await createEditor('unassigned@example.invalid', null)
  const admin = await payload.create({ collection: 'users', overrideAccess: true, data: { email: 'platform@example.invalid', password: randomBytes(32).toString('hex'), role: 'platform' } })
  const asUser = user => ({ user: { ...user, collection: 'users' }, overrideAccess: false })
  const scope = user => ({ ...asUser(user), collection: 'pages', context, depth: 0 })
  const createPage = (caller, tenant, slug) => payload.create({
    ...scope(caller), draft: true,
    data: { title: slug, slug, tenant: tenant.id, _status: 'draft', hero: { type: 'none' } },
  })
  const pageA = await createPage(editorA, a, 'synthetic-a')
  const pageB = await createPage(editorB, b, 'synthetic-b')
  for (const [editor, tenant, own, foreignTenant, foreign] of [[editorA, a, pageA, b, pageB], [editorB, b, pageB, a, pageA]]) {
    const caller = scope(editor)
    assert.deepEqual((await payload.find({ ...caller, draft: true })).docs.map(doc => doc.id), [own.id])
    await assert.rejects(payload.findByID({ ...caller, id: foreign.id, draft: true }), denied)
    await assert.rejects(createPage(editor, foreignTenant, 'forbidden'))
    await assert.rejects(payload.update({ ...caller, id: own.id, draft: true, data: { tenant: foreignTenant.id } }))
    await assert.rejects(payload.update({ ...caller, id: foreign.id, draft: true, data: { title: 'Forbidden' } }), denied)
    await assert.rejects(payload.delete({ ...caller, id: foreign.id }), denied)
    const updated = await payload.update({ ...caller, id: own.id, draft: true, data: { title: 'Editor revision' } })
    assert.equal(updated.tenant, tenant.id)
    assert.equal(updated.title, 'Editor revision')
    assert.ok((await payload.findVersions({ ...caller, where: { parent: { equals: own.id } } })).totalDocs > 0)
    assert.equal((await payload.findVersions({ ...caller, where: { parent: { equals: foreign.id } } })).totalDocs, 0)
    await assert.rejects(payload.update({ ...asUser(editor), collection: 'users', id: editor.id, data: { role: 'platform', tenants: [{ tenant: foreignTenant.id }] } }), denied)
    const unchanged = await payload.findByID({ collection: 'users', id: editor.id, depth: 0, overrideAccess: true })
    assert.equal(unchanged.role, 'editor')
    assert.deepEqual(unchanged.tenants.map(row => row.tenant), [tenant.id])
  }
  console.log('PASS W01 actual Website Pages symmetric draft CRUD, history and membership isolation')
  const platformPages = await payload.find({ ...scope(admin), draft: true })
  assert.deepEqual(new Set(platformPages.docs.map(doc => doc.id)), new Set([pageA.id, pageB.id]))
  await assert.rejects(payload.find({ ...scope(unassigned), draft: true }), denied)
  await assert.rejects(payload.find({ collection: 'pages', overrideAccess: false, draft: true }), denied)
  console.log('PASS W02 explicit platform access; anonymous and unassigned access denied')
  for (const collection of ['posts', 'media', 'categories', 'redirects', 'forms', 'form-submissions', 'search']) {
    assert.ok(payload.collections[collection], 'Expected Website collection: ' + collection)
    await assert.rejects(payload.find({ collection, ...asUser(editorA) }), denied)
  }
  for (const slug of ['header', 'footer']) {
    await assert.rejects(payload.findGlobal({ slug, ...asUser(editorA) }), denied)
  }
  console.log('PASS W03 deferred Website collections and globals denied to tenant editor')
} finally {
  await payload.destroy()
}
