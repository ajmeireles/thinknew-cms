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

  // W04: qualify the actual Pages slug index and the public route handler.
  const publish = (editor, tenant, title, slug) => payload.create({
    ...scope(editor), draft: false,
    data: {
      title, slug, generateSlug: false, tenant: tenant.id, _status: 'published',
      hero: { type: 'none' }, layout: [{ blockType: 'content', columns: [{ size: 'full' }] }],
    },
  })
  const publishedA = await publish(editorA, a, 'Public A', 'shared')
  const publishedB = await publish(editorB, b, 'Public B', 'shared')
  assert.equal(publishedA.slug, 'shared')
  assert.equal(publishedB.slug, 'shared')
  await assert.rejects(publish(editorA, a, 'Duplicate A', 'shared'))
  await assert.rejects(publish(editorB, b, 'Duplicate B', 'shared'))
  const { GET } = await import('../src/app/(frontend)/api/tenant-pages/[slug]/route.ts')
  const request = (host, slug, extraHeaders = {}) => GET(
    new Request('http://127.0.0.1/api/tenant-pages/' + slug + '?tenant=spoof&draft=true', {
      headers: { ...(host ? { host } : {}), ...extraHeaders },
    }),
    { params: Promise.resolve({ slug }) },
  )
  for (const [host, expected, otherHost] of [['a.example.invalid', 'Public A', 'b.example.invalid'], ['b.example.invalid', 'Public B', 'a.example.invalid']]) {
    const response = await request(host, 'shared', { 'x-forwarded-host': otherHost })
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'private, no-store')
    assert.deepEqual(await response.json(), { title: expected, slug: 'shared' })
  }
  for (const [host, slug] of [[null, 'shared'], ['unknown.example.invalid', 'shared'], ['a.example.invalid', 'synthetic-a'], ['b.example.invalid', 'synthetic-b'], ['a.example.invalid', 'missing']]) {
    assert.equal((await request(host, slug)).status, 404)
  }
  await assert.rejects(payload.find({ collection: 'pages', overrideAccess: false, context: { publicPageCapability: 'trusted published page delivery', publicPageTenant: a.id } }), denied)
  await assert.rejects(payload.findVersions({ collection: 'pages', overrideAccess: false }), denied)
  console.log('PASS W04 same slug across tenants, duplicate denial, published-only host-bound route and no cache sharing')

  // W05: a real hero reference must target the document tenant, not simply the caller's memberships.
  const link = target => ({ type: 'none', links: [{ link: { type: 'reference', label: 'Related page', reference: { relationTo: 'pages', value: target.id } } }] })
  const dual = await payload.create({ collection: 'users', overrideAccess: true, data: { email: 'dual@example.invalid', password: randomBytes(32).toString('hex'), role: 'editor', tenants: [{ tenant: a.id }, { tenant: b.id }] } })
  const invalidLink = error => error?.status === 400 && String(error?.message).includes('Hero reference must target a page in the same tenant')
  for (const [editor, own, target, foreign] of [[editorA, pageA, publishedA, publishedB], [editorB, pageB, publishedB, publishedA]]) {
    const result = await payload.update({ ...scope(editor), id: own.id, draft: true, data: { hero: link(target) } })
    assert.equal(result.hero.links[0].link.reference.value, target.id)
    for (const caller of [editor, dual, admin]) {
      await assert.rejects(payload.update({ ...scope(caller), id: own.id, draft: true, data: { hero: link(foreign) } }), invalidLink)
    }
    const unchanged = await payload.findByID({ ...scope(editor), id: own.id, draft: true })
    assert.equal(unchanged.hero.links[0].link.reference.value, target.id)
  }
  console.log('PASS W05 symmetric actual hero reference isolation including dual membership and platform caller')
} finally {
  await payload.destroy()
}
