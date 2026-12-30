import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { getPayload, handleEndpoints } from 'payload'
const { assertDisposableTenantDatabase } = await import('../src/tenancy/websiteIsolation.ts')
assertDisposableTenantDatabase()
const { getPlatformProxy } = await import('wrangler')
const runtime = await getPlatformProxy({ configPath: 'scripts/wrangler.tenant-ci.jsonc', persist: false, remoteBindings: false })
const { setDisposableR2Bucket } = await import('../src/tenancy/disposableR2.ts')
setDisposableR2Bucket(runtime.env.R2)
const { default: config } = await import('../src/payload.config.ts')
const payload = await getPayload({ config })
const denied = error => [403, 404].includes(error?.status)
const context = { disableRevalidate: true }
try {
  const createTenant = name => payload.create({ collection: 'tenants', overrideAccess: true, data: { name } })
  const a = await createTenant('Synthetic A')
  const b = await createTenant('Synthetic B')
  const passwords = new Map()
  const passwordFor = email => {
    const password = randomBytes(32).toString('hex')
    passwords.set(email, password)
    return password
  }
  const createEditor = (email, tenant) => payload.create({
    collection: 'users', overrideAccess: true,
    data: { email, password: passwordFor(email), role: 'editor', tenants: tenant ? [{ tenant: tenant.id }] : [] },
  })
  const editorA = await createEditor('a@example.invalid', a)
  const editorB = await createEditor('b@example.invalid', b)
  const unassigned = await createEditor('unassigned@example.invalid', null)
  const admin = await payload.create({ collection: 'users', overrideAccess: true, data: { email: 'platform@example.invalid', password: passwordFor('platform@example.invalid'), role: 'platform' } })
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
  for (const collection of ['payload-folders', 'forms', 'form-submissions']) {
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
  const dual = await payload.create({ collection: 'users', overrideAccess: true, data: { email: 'dual@example.invalid', password: passwordFor('dual@example.invalid'), role: 'editor', tenants: [{ tenant: a.id }, { tenant: b.id }] } })
  const invalidLink = error => error?.status === 400 && String(error?.message).includes('Content reference must target a document in the same tenant')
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

  // W06: actual category hierarchy and article relations, including draft writes.
  const categoryScope = user => ({ ...asUser(user), collection: 'categories', context, depth: 0 })
  const postScope = user => ({ ...asUser(user), collection: 'posts', context, depth: 0 })
  const createCategory = (editor, tenant, title, slug, parent) => payload.create({
    ...categoryScope(editor), data: { title, slug, generateSlug: false, tenant: tenant.id, ...(parent ? { parent: parent.id } : {}) },
  })
  const categoryA = await createCategory(editorA, a, 'Category A', 'shared-category')
  const categoryB = await createCategory(editorB, b, 'Category B', 'shared-category')
  assert.equal(categoryA.slug, categoryB.slug)
  const childA = await createCategory(editorA, a, 'Child A', 'child', categoryA)
  const childB = await createCategory(editorB, b, 'Child B', 'child', categoryB)
  const invalidParent = e => e?.status === 400 && String(e.message).includes('Category parent must belong to the same tenant')
  const invalidPost = e => e?.status === 400 && String(e.message).includes('Post relationship must belong to the same tenant')
  for (const [editor, tenant, own, child, foreign] of [[editorA, a, categoryA, childA, categoryB], [editorB, b, categoryB, childB, categoryA]]) {
    assert.equal(child.parent, own.id)
    assert.equal((await payload.findByID({ ...categoryScope(editor), id: child.id })).breadcrumbs.at(-1).doc, child.id)
    assert.equal((await payload.find({ ...categoryScope(editor), where: { id: { equals: foreign.id } } })).totalDocs, 0)
    await assert.rejects(createCategory(editor, tenant, 'Forbidden', 'forbidden', foreign), invalidParent)
    for (const caller of [editor, dual, admin]) {
      await assert.rejects(payload.update({ ...categoryScope(caller), id: child.id, data: { parent: foreign.id } }), invalidParent)
    }
    assert.equal((await payload.findByID({ ...categoryScope(editor), id: child.id })).parent, own.id)
  }
  const richText = { root: { type: 'root', version: 1, children: [{ type: 'paragraph', version: 1, children: [{ type: 'text', version: 1, text: 'Synthetic article', detail: 0, format: 0, mode: 'normal', style: '' }], direction: null, format: '', indent: 0 }], direction: null, format: '', indent: 0 } }
  const createPost = (editor, tenant, title, slug, category, draft = true) => payload.create({
    ...postScope(editor), draft,
    data: { title, slug, generateSlug: false, tenant: tenant.id, _status: draft ? 'draft' : 'published', content: richText, categories: [category.id] },
  })
  const postA = await createPost(editorA, a, 'Draft A', 'draft-article', categoryA)
  const postB = await createPost(editorB, b, 'Draft B', 'draft-article', categoryB)
  const pubPostA = await createPost(editorA, a, 'Article A', 'shared-article', categoryA, false)
  const pubPostB = await createPost(editorB, b, 'Article B', 'shared-article', categoryB, false)
  for (const [editor, tenant, own, related, foreign, ownCat, foreignCat] of [[editorA, a, postA, pubPostA, pubPostB, categoryA, categoryB], [editorB, b, postB, pubPostB, pubPostA, categoryB, categoryA]]) {
    assert.equal((await payload.find({ ...postScope(editor), draft: true, where: { id: { equals: foreign.id } } })).totalDocs, 0)
    assert.equal((await payload.findVersions({ ...postScope(editor), where: { parent: { equals: foreign.id } } })).totalDocs, 0)
    await assert.rejects(payload.update({ ...postScope(editor), id: foreign.id, draft: true, data: { title: 'Forbidden' } }), denied)
    await assert.rejects(payload.delete({ ...postScope(editor), id: foreign.id }), denied)
    await assert.rejects(createPost(editor, tenant, 'Forbidden', 'forbidden', foreignCat), invalidPost)
    const result = await payload.update({ ...postScope(editor), id: own.id, draft: true, data: { categories: [ownCat.id], relatedPosts: [related.id] } })
    assert.deepEqual(result.relatedPosts, [related.id])
    for (const caller of [editor, dual, admin]) {
      await assert.rejects(payload.update({ ...postScope(caller), id: own.id, draft: true, data: { relatedPosts: [foreign.id] } }), invalidPost)
      await assert.rejects(payload.update({ ...postScope(caller), id: own.id, draft: true, data: { categories: [foreignCat.id] } }), invalidPost)
    }
    await assert.rejects(payload.update({ ...postScope(editor), id: own.id, draft: true, data: { authors: [editor.id] } }), e => e?.status === 400)
    const unchanged = await payload.findByID({ ...postScope(editor), id: own.id, draft: true })
    assert.deepEqual(unchanged.relatedPosts, [related.id])
    assert.deepEqual(unchanged.categories, [ownCat.id])
    await assert.rejects(createPost(editor, tenant, 'Duplicate', 'shared-article', ownCat, false))
  }
  console.log('PASS W06 actual category hierarchy and Article draft relation isolation, scoped slugs and author denial')

  // W07: the real plugin-generated index follows published source ownership.
  const searchScope = user => ({ ...asUser(user), collection: 'search', depth: 0 })
  for (const [editor, tenant, article, foreign, expectedCategory] of [[editorA, a, pubPostA, pubPostB, categoryA], [editorB, b, pubPostB, pubPostA, categoryB]]) {
    const { docs } = await payload.find(searchScope(editor))
    assert.equal(docs.length, 1)
    assert.equal(docs[0].tenant, tenant.id)
    assert.equal(docs[0].doc.value, article.id)
    assert.equal(docs[0].categories[0].categoryID, String(expectedCategory.id))
    assert.equal((await payload.find({ ...searchScope(editor), where: { 'doc.value': { equals: foreign.id } } })).totalDocs, 0)
    await assert.rejects(payload.update({ ...searchScope(editor), id: docs[0].id, data: { title: 'Forged' } }), denied)
    await assert.rejects(payload.delete({ ...searchScope(editor), id: docs[0].id }), denied)
    await payload.update({ ...postScope(editor), id: article.id, draft: true, data: { title: 'Private revision', _status: 'draft' } })
    assert.equal((await payload.find(searchScope(editor))).docs[0].title, article.title)
  }
  await assert.rejects(payload.find({ collection: 'search', overrideAccess: false }), denied)
  assert.ok(!payload.collections.search.config.endpoints.some(endpoint => endpoint.path === '/reindex'))
  console.log('PASS W07 native search index tenant isolation, draft exclusion and direct mutation denial')

  // W08: public Article route remains host-scoped, published-only and minimally projected.
  const { GET: getPost } = await import('../src/app/(frontend)/api/tenant-posts/[slug]/route.ts')
  const requestPost = (host, slug) => getPost(new Request('http://127.0.0.1/api/tenant-posts/' + slug + '?draft=true', { headers: { host, 'x-forwarded-host': 'unknown.example.invalid' } }), { params: Promise.resolve({ slug }) })
  for (const [host, title] of [['a.example.invalid', 'Article A'], ['b.example.invalid', 'Article B']]) {
    const response = await requestPost(host, 'shared-article')
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { title, slug: 'shared-article' })
    assert.equal(response.headers.get('cache-control'), 'private, no-store')
    assert.equal((await requestPost(host, 'draft-article')).status, 404)
  }
  assert.equal((await requestPost('unknown.example.invalid', 'shared-article')).status, 404)
  // W09: per-tenant navigation using the native global-like collection.
  const navScope = user => ({ ...asUser(user), collection: 'tenant-navigation', context, depth: 0 })
  const navLink = (relationTo, target, label) => ({ link: { type: 'reference', label, reference: { relationTo, value: target.id } } })
  const custom = (url, label) => ({ link: { type: 'custom', url, label } })
  const navs = []
  for (const [editor, tenant, ownPage, ownPost, draftPage, foreignPage, foreignPost, label] of [[editorA, a, publishedA, pubPostA, pageA, publishedB, pubPostB, 'A'], [editorB, b, publishedB, pubPostB, pageB, publishedA, pubPostA, 'B']]) {
    const data = { tenant: tenant.id, headerItems: [navLink('pages', ownPage, 'Home ' + label), navLink('pages', draftPage, 'Private')], footerItems: [navLink('posts', ownPost, 'Article ' + label), custom('/contact', 'Contact ' + label)] }
    const nav = await payload.create({ ...navScope(editor), data })
    navs.push(nav)
    await assert.rejects(payload.create({ ...navScope(editor), data }))
    for (const caller of [editor, dual, admin]) {
      for (const [field, ref] of [['headerItems', navLink('pages', foreignPage, 'Cross tenant')], ['footerItems', navLink('posts', foreignPost, 'Cross tenant')]]) {
        await assert.rejects(payload.update({ ...navScope(caller), id: nav.id, data: { [field]: [ref] } }), e => e?.status === 400 && String(e.message).includes('same tenant'))
      }
      await assert.rejects(payload.update({ ...navScope(caller), id: nav.id, data: { tenant: tenant.id === a.id ? b.id : a.id } }), e => e?.status === 400)
    }
    for (const url of ['//evil.invalid', 'javascript:alert(1)', '/%2f/evil', '/a/../b', '/contact\n', '/contact\r']) {
      await assert.rejects(payload.update({ ...navScope(editor), id: nav.id, data: { headerItems: [custom(url, 'Unsafe')] } }), e => e?.status === 400)
    }
  }
  for (const [editor, own, foreign] of [[editorA, navs[0], navs[1]], [editorB, navs[1], navs[0]]]) {
    assert.deepEqual((await payload.find(navScope(editor))).docs.map(doc => doc.id), [own.id])
    await assert.rejects(payload.findByID({ ...navScope(editor), id: foreign.id }), denied)
    await assert.rejects(payload.update({ ...navScope(editor), id: foreign.id, data: { headerItems: [] } }), denied)
    await assert.rejects(payload.delete({ ...navScope(editor), id: foreign.id }), denied)
  }
  await assert.rejects(payload.find(navScope(unassigned)), denied)
  await assert.rejects(payload.find({ collection: 'tenant-navigation', overrideAccess: false }), denied)
  const { GET: getNavigation } = await import('../src/app/(frontend)/api/tenant-navigation/route.ts')
  const requestNav = host => getNavigation(new Request('http://127.0.0.1/api/tenant-navigation?tenant=spoof&draft=true', { headers: { host, 'x-forwarded-host': host.startsWith('a.') ? 'b.example.invalid' : 'a.example.invalid' } }))
  for (const [host, label] of [['a.example.invalid', 'A'], ['b.example.invalid', 'B']]) {
    const res = await requestNav(host)
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('cache-control'), 'private, no-store')
    assert.deepEqual(await res.json(), { header: [{ label: 'Home ' + label, href: '/shared' }], footer: [{ label: 'Article ' + label, href: '/posts/shared-article' }, { label: 'Contact ' + label, href: '/contact' }] })
  }
  assert.equal((await requestNav('unknown.example.invalid')).status, 404)
  console.log('PASS W09 native tenant navigation, symmetric access, reference and URL validation, published-only public projection')
  await payload.delete({ ...postScope(editorA), id: pubPostA.id })
  assert.equal((await payload.find(searchScope(editorA))).totalDocs, 0)
  assert.equal((await payload.find(searchScope(editorB))).totalDocs, 1)
  assert.equal((await requestPost('a.example.invalid', 'shared-article')).status, 404)
  assert.deepEqual((await (await requestNav('a.example.invalid')).json()).footer, [{ label: 'Contact A', href: '/contact' }])
  console.log('PASS W08 published Article route and tenant-specific source deletion/index cleanup')

  // W10: actual R2 adapter over isolated local workerd storage and native authenticated REST file endpoint.
  const mediaScope = user => ({ ...asUser(user), collection: 'media', context, depth: 0 })
  const file = value => ({ data: Buffer.from(value), name: 'shared.txt', mimetype: 'text/plain', size: Buffer.byteLength(value) })
  const upload = (user, tenant, value, extra = {}) => payload.create({ ...mediaScope(user), file: file(value), data: { tenant: tenant.id, alt: value, ...extra } })
  const objectKey = doc => doc.prefix + '/' + doc.filename
  const ma = await upload(editorA, a, 'Synthetic media A')
  const mb = await upload(editorB, b, 'Synthetic media B')
  assert.notEqual(ma.prefix, mb.prefix)
  assert.notEqual(ma.filename, mb.filename)
  assert.ok(ma.filename.endsWith('-shared.txt'))
  assert.ok(mb.filename.endsWith('-shared.txt'))
  assert.ok(ma.prefix.startsWith('tenant-media/' + a.id + '/'))
  assert.ok(mb.prefix.startsWith('tenant-media/' + b.id + '/'))
  assert.equal((await runtime.env.R2.list()).objects.length, 2)
  assert.equal(await (await runtime.env.R2.get(objectKey(ma))).text(), 'Synthetic media A')
  assert.equal(await (await runtime.env.R2.get(objectKey(mb))).text(), 'Synthetic media B')
  const tokens = new Map()
  for (const user of [editorA, editorB, unassigned, dual, admin]) {
    const result = await payload.login({ collection: 'users', data: { email: user.email, password: passwords.get(user.email) } })
    assert.ok(result.token)
    tokens.set(user.id, result.token)
  }
  const fileRequest = (user, doc, prefix = doc.prefix) => {
    const url = new URL('/api/media/file/' + encodeURIComponent(doc.filename), 'http://127.0.0.1:3000')
    if (prefix !== null) url.searchParams.set('prefix', prefix)
    return handleEndpoints({ config, request: new Request(url, { headers: user ? { Authorization: 'JWT ' + tokens.get(user.id) } : {} }) })
  }
  const rejectedResponse = res => assert.ok([403, 404].includes(res.status), 'Unexpected denied response status ' + res.status)
  for (const [editor, tenant, own, foreignTenant, foreign, bytes] of [[editorA, a, ma, b, mb, 'Synthetic media A'], [editorB, b, mb, a, ma, 'Synthetic media B']]) {
    assert.deepEqual((await payload.find(mediaScope(editor))).docs.map(doc => doc.id), [own.id])
    await assert.rejects(payload.findByID({ ...mediaScope(editor), id: foreign.id }), denied)
    await assert.rejects(payload.update({ ...mediaScope(editor), id: foreign.id, data: { alt: 'Forbidden' } }), denied)
    await assert.rejects(payload.delete({ ...mediaScope(editor), id: foreign.id }), denied)
    await assert.rejects(upload(editor, foreignTenant, 'Forbidden'))
    await assert.rejects(upload(editor, tenant, 'Forbidden', { prefix: foreign.prefix }), e => e?.status === 400)
    // Core strips generated identity. Deliberately submit conflicting coordinates to a metadata-only update.
    await payload.update({ ...mediaScope(editor), id: own.id, data: { alt: 'Updated', prefix: foreign.prefix, _objectKey: 'forged', filename: foreign.filename, url: foreign.url } })
    const after = await payload.findByID({ ...mediaScope(editor), id: own.id })
    assert.equal(after.prefix, own.prefix)
    assert.equal(after.filename, own.filename)
    assert.ok(!after._objectKey)
    assert.equal(after.alt, 'Updated')
    assert.equal(await (await runtime.env.R2.get(objectKey(own))).text(), bytes, 'Metadata update must not change stored bytes')
    await payload.update({ ...mediaScope(editor), id: own.id, context: { ...context, _payloadCloudStorage: { file: file('Stale synthetic file') } }, data: { alt: 'Updated again' } })
    assert.equal(await (await runtime.env.R2.get(objectKey(own))).text(), bytes, 'Inherited upload context must never overwrite stored bytes')
    for (const caller of [editor, dual, admin]) {
      await assert.rejects(payload.update({ ...mediaScope(caller), id: own.id, data: { tenant: foreignTenant.id } }), e => e?.status === 400)
      await assert.rejects(payload.update({ ...mediaScope(caller), id: own.id, file: file('Forbidden replacement'), data: { alt: 'Forbidden' } }), e => e?.status === 400)
    }
    for (const caller of [editor, dual, admin]) {
      const ownRes = await fileRequest(caller, own)
      assert.equal(ownRes.status, 200)
      assert.equal(ownRes.headers.get('cache-control'), 'private, no-store')
      assert.equal(await ownRes.text(), bytes)
    }
    rejectedResponse(await fileRequest(editor, foreign))
    rejectedResponse(await fileRequest(editor, own, foreign.prefix))
    rejectedResponse(await fileRequest(editor, own, null))
    rejectedResponse(await fileRequest(unassigned, own))
    rejectedResponse(await fileRequest(null, own))
    rejectedResponse(await fileRequest(admin, own, null))
  }
  await assert.rejects(payload.find(mediaScope(unassigned)), denied)
  await assert.rejects(payload.find({ collection: 'media', overrideAccess: false }), denied)
  await assert.rejects(payload.create({ ...mediaScope(editorA), data: { tenant: a.id, alt: 'No file' } }), e => e?.status === 400)
  await assert.rejects(payload.create({ ...mediaScope(editorA), duplicateFromID: ma.id, data: { tenant: a.id } }), e => e?.status === 400)
  assert.equal((await runtime.env.R2.list()).objects.length, 2)
  await payload.delete({ ...mediaScope(editorA), id: ma.id })
  assert.equal(await runtime.env.R2.get(objectKey(ma)), null)
  rejectedResponse(await fileRequest(editorA, ma))
  assert.equal(await (await fileRequest(editorB, mb)).text(), 'Synthetic media B')
  await payload.delete({ ...mediaScope(editorB), id: mb.id })
  assert.equal((await runtime.env.R2.list()).objects.length, 0)
  console.log('PASS W10 private media ownership, real local R2 byte delivery and lifecycle, authenticated native endpoint, cross-tenant negatives')

  // W11: real image processing and tenant-specific source relationship validation.
  const { default: sharp } = await import('sharp')
  const makePNG = color => sharp({ create: { width: 4, height: 3, channels: 3, background: color } }).png().toBuffer()
  const uploadPNG = async (editor, tenant, color) => {
    const data = await makePNG(color)
    return payload.create({ ...mediaScope(editor), file: { data, name: 'synthetic.png', mimetype: 'image/png', size: data.length }, data: { tenant: tenant.id, alt: 'Synthetic image' } })
  }
  const imageA = await uploadPNG(editorA, a, '#d02030')
  const imageB = await uploadPNG(editorB, b, '#2050d0')
  const attachmentA = await upload(editorA, a, 'Synthetic attachment A')
  const attachmentB = await upload(editorB, b, 'Synthetic attachment B')
  assert.notEqual(imageA.prefix, imageB.prefix)
  const invalidMedia = e => e?.status === 400 && String(e.message).includes('qualified image in the same tenant')
  const mediaLayout = id => [{ blockType: 'mediaBlock', media: id }]
  const lexicalBlock = (id, version = 2) => ({
    root: { ...richText.root, children: [...richText.root.children, { type: 'block', version, format: '', fields: version === 2 ? { id: '64c000000000000000000001', blockName: '', blockType: 'mediaBlock', media: id } : { data: { blockType: 'mediaBlock', media: id } } }] },
  })
  for (const [editor, tenant, foreignTenant, ownImg, foreignImg, attachment, category, color] of [
    [editorA, a, b, imageA, imageB, attachmentA, categoryA, [208, 32, 48]],
    [editorB, b, a, imageB, imageA, attachmentB, categoryB, [32, 80, 208]],
  ]) {
    assert.equal(ownImg.mimeType, 'image/png')
    assert.equal(ownImg.width, 4)
    assert.equal(ownImg.height, 3)
    const stored = Buffer.from(await (await runtime.env.R2.get(objectKey(ownImg))).arrayBuffer())
    const decoded = await sharp(stored).raw().toBuffer({ resolveWithObject: true })
    assert.deepEqual([...decoded.data.subarray(0, 3)], color)
    const imageResponse = await fileRequest(editor, ownImg)
    assert.equal(imageResponse.status, 200)
    assert.equal(imageResponse.headers.get('content-type'), 'image/png')
    assert.equal(imageResponse.headers.get('cache-control'), 'private, no-store')
    assert.deepEqual(Buffer.from(await imageResponse.arrayBuffer()), stored)
    rejectedResponse(await fileRequest(editor, foreignImg))
    rejectedResponse(await fileRequest(null, ownImg))
    const page = await createPage(editor, tenant, 'image-draft')
    const post = await createPost(editor, tenant, 'Image draft', 'image-draft', category)
    const pageData = { hero: { type: 'none', media: ownImg.id }, meta: { image: ownImg.id }, layout: mediaLayout(ownImg.id) }
    const postData = { heroImage: ownImg.id, meta: { image: ownImg.id }, content: lexicalBlock(ownImg.id) }
    await payload.update({ ...scope(editor), id: page.id, draft: true, data: pageData })
    await payload.update({ ...postScope(editor), id: post.id, draft: true, data: postData })
    for (const caller of [editor, dual, admin]) {
      for (const data of [{ hero: { media: foreignImg.id } }, { meta: { image: foreignImg.id } }, { layout: mediaLayout(foreignImg.id) }]) {
        await assert.rejects(payload.update({ ...scope(caller), id: page.id, draft: true, data }), invalidMedia)
      }
      for (const data of [{ heroImage: foreignImg.id }, { meta: { image: foreignImg.id } }, { content: lexicalBlock(foreignImg.id) }]) {
        await assert.rejects(payload.update({ ...postScope(caller), id: post.id, draft: true, data }), invalidMedia)
      }
      await assert.rejects(payload.update({ ...scope(caller), id: page.id, draft: true, data: { tenant: foreignTenant.id } }), e => e?.status === 400)
      await assert.rejects(payload.delete({ ...mediaScope(caller), id: ownImg.id }), e => e?.status === 400 && String(e.message).includes('historical reference'))
    }
    await assert.rejects(payload.update({ ...postScope(editor), id: post.id, draft: true, data: { content: lexicalBlock(foreignImg.id, 1) } }), e => e?.status === 400)
    await assert.rejects(payload.update({ ...scope(editor), id: page.id, draft: true, data: { hero: { richText: lexicalBlock(foreignImg.id) } } }), e => e?.status === 400)
    await assert.rejects(payload.update({ ...scope(editor), id: page.id, draft: true, data: { hero: { media: attachment.id } } }), invalidMedia)
    await assert.rejects(payload.update({ ...postScope(editor), id: post.id, draft: true, data: { heroImage: attachment.id } }), invalidMedia)
    await assert.rejects(payload.update({ ...mediaScope(editor), id: ownImg.id, data: { mimeType: 'text/plain' } }), e => e?.status === 400)
    const p = await payload.findByID({ ...scope(editor), id: page.id, draft: true })
    const article = await payload.findByID({ ...postScope(editor), id: post.id, draft: true })
    assert.equal(p.hero.media, ownImg.id)
    assert.equal(p.meta.image, ownImg.id)
    assert.equal(p.layout[0].media, ownImg.id)
    assert.equal(article.heroImage, ownImg.id)
    assert.equal(article.meta.image, ownImg.id)
    assert.equal(article.content.root.children.at(-1).fields.media, ownImg.id)
    // Published source validation and generated index ownership are independent gates.
    await assert.rejects(payload.create({ ...scope(editor), draft: false, data: { title: 'Forbidden', slug: 'forbidden-image-page', generateSlug: false, tenant: tenant.id, _status: 'published', ...pageData, meta: { image: foreignImg.id } } }), invalidMedia)
    await assert.rejects(payload.create({ ...postScope(editor), draft: false, data: { title: 'Forbidden', slug: 'forbidden-image-post', generateSlug: false, tenant: tenant.id, _status: 'published', ...postData, heroImage: foreignImg.id, categories: [category.id] } }), invalidMedia)
    await payload.create({ ...scope(editor), draft: false, data: { title: 'Image page', slug: 'image-page', generateSlug: false, tenant: tenant.id, _status: 'published', ...pageData } })
    const pageResponse = await request(tenant.id === a.id ? 'a.example.invalid' : 'b.example.invalid', 'image-page')
    assert.equal(pageResponse.status, 200)
    assert.deepEqual(await pageResponse.json(), { title: 'Image page', slug: 'image-page' })
    const pub = await payload.create({ ...postScope(editor), draft: false, data: { title: 'Image article', slug: 'image-article', generateSlug: false, tenant: tenant.id, _status: 'published', ...postData, categories: [category.id] } })
    const indexed = await payload.find({ ...searchScope(editor), where: { 'doc.value': { equals: pub.id } } })
    assert.equal(indexed.docs.length, 1)
    assert.equal(indexed.docs[0].tenant, tenant.id)
    assert.equal(indexed.docs[0].meta.image, ownImg.id)
    const publicResponse = await requestPost(tenant.id === a.id ? 'a.example.invalid' : 'b.example.invalid', 'image-article')
    assert.equal(publicResponse.status, 200)
    assert.deepEqual(await publicResponse.json(), { title: 'Image article', slug: 'image-article' })
    assert.deepEqual(Buffer.from(await (await runtime.env.R2.get(objectKey(ownImg))).arrayBuffer()), stored)
    await payload.delete({ ...mediaScope(editor), id: attachment.id })
  }
  assert.equal((await runtime.env.R2.list()).objects.length, 2)
  console.log('PASS W11 real PNG handling, scoped Page hero/SEO/block and Post hero/SEO/Lexical image references, search ownership, historical deletion protection')

  // W12: qualify stored Website content references and native version restoration.
  const targetA = await createPost(editorA, a, 'Reference target A', 'reference-target', categoryA, false)
  const targetB = await createPost(editorB, b, 'Reference target B', 'reference-target', categoryB, false)
  const ref = (relationTo, target) => ({ relationTo, value: target.id })
  const linkField = (relationTo, target) => ({ type: 'reference', label: 'Related content', reference: ref(relationTo, target) })
  const lexicalLink = (fields, type = 'link') => ({
    root: { ...richText.root, children: [{
      ...richText.root.children[0], children: [{
        type, version: 3, id: '64c000000000000000000002', direction: null, format: '', indent: 0,
        fields, children: richText.root.children[0].children,
      }],
    }] },
  })
  const internalLink = (relationTo, target) => lexicalLink({ linkType: 'internal', newTab: false, doc: ref(relationTo, target) })
  const cta = field => ({ blockType: 'cta', links: [{ link: field }], richText })
  const column = field => ({ blockType: 'content', columns: [{ size: 'full', enableLink: true, link: field, richText }] })
  const archive = (post, category) => ({ blockType: 'archive', populateBy: 'selection', relationTo: 'posts', selectedDocs: [ref('posts', post)], categories: [category.id], introContent: richText })
  const unsafeURL = e => e?.status === 400 && String(e.message).includes('same-site path')
  for (const [editor, tenant, other, ownPage, foreignPage, ownPost, foreignPost, ownCat, foreignCat] of [
    [editorA, a, editorB, publishedA, publishedB, targetA, targetB, categoryA, categoryB],
    [editorB, b, editorA, publishedB, publishedA, targetB, targetA, categoryB, categoryA],
  ]) {
    const pageData = {
      title: 'Reference snapshot', slug: 'reference-page', generateSlug: false, tenant: tenant.id, _status: 'published',
      hero: { type: 'none', links: [{ link: linkField('posts', ownPost) }], richText: internalLink('pages', ownPage) },
      layout: [cta(linkField('pages', ownPage)), column(linkField('posts', ownPost)), archive(ownPost, ownCat)],
    }
    const postData = {
      title: 'Reference snapshot', slug: 'reference-post', generateSlug: false, tenant: tenant.id, _status: 'published',
      content: internalLink('pages', ownPage), categories: [ownCat.id],
    }
    const page = await payload.create({ ...scope(editor), data: pageData, draft: false })
    const post = await payload.create({ ...postScope(editor), data: postData, draft: false })
    assert.equal(page.hero.links[0].link.reference.value, ownPost.id)
    assert.equal(page.layout[0].links[0].link.reference.value, ownPage.id)
    assert.equal(page.layout[1].columns[0].link.reference.value, ownPost.id)
    assert.equal(page.layout[2].selectedDocs[0].value, ownPost.id)
    assert.equal(post.content.root.children[0].children[0].fields.doc.value, ownPage.id)
    const pageNegatives = [
      { hero: { links: [{ link: linkField('posts', foreignPost) }] } },
      { hero: { richText: internalLink('pages', foreignPage) } },
      { layout: [cta(linkField('pages', foreignPage))] },
      { layout: [column(linkField('posts', foreignPost))] },
      { layout: [{ ...column(linkField('pages', foreignPage)), columns: [{ size: 'full', enableLink: false, link: linkField('pages', foreignPage) }] }] },
      { layout: [archive(foreignPost, ownCat)] },
      { layout: [archive(ownPost, foreignCat)] },
      { layout: [{ ...cta(linkField('pages', ownPage)), richText: internalLink('posts', foreignPost) }] },
    ]
    for (const caller of [editor, dual, admin]) {
      for (const data of pageNegatives) await assert.rejects(payload.update({ ...scope(caller), id: page.id, draft: true, data }), invalidLink)
      await assert.rejects(payload.update({ ...postScope(caller), id: post.id, draft: true, data: { content: internalLink('posts', foreignPost) } }), invalidLink)
      await assert.rejects(payload.update({ ...scope(caller), id: page.id, draft: true, data: { layout: [{ blockType: 'formBlock' }] } }), e => e?.status === 400 && String(e.message).includes('Form blocks are not tenant-qualified'))
    }
    await assert.rejects(payload.update({ ...scope(editor), id: page.id, draft: true, data: { layout: [cta({ type: 'custom', url: '//other.example.invalid', label: 'Unsafe' })] } }), unsafeURL)
    await assert.rejects(payload.update({ ...postScope(editor), id: post.id, draft: true, data: { content: lexicalLink({ linkType: 'custom', newTab: false, url: 'https://other.example.invalid' }) } }), unsafeURL)
    await assert.rejects(payload.create({ ...scope(editor), draft: false, data: { ...pageData, slug: 'forbidden-reference', layout: [archive(foreignPost, ownCat)] } }), invalidLink)
    await assert.rejects(payload.create({ ...postScope(editor), draft: false, data: { ...postData, slug: 'forbidden-reference', content: internalLink('pages', foreignPage) } }), invalidLink)
    // Local restoreVersion in Payload 3.97 restores the selected published snapshot.
    for (const [collection, doc, callerScope] of [['pages', page, scope], ['posts', post, postScope]]) {
      const versions = await payload.findVersions({ ...callerScope(editor), where: { parent: { equals: doc.id } } })
      const version = versions.docs.find(v => v.version.title === 'Reference snapshot' && v.version._status === 'published')
      assert.ok(version, collection + ' published restore snapshot missing')
      await payload.update({ ...callerScope(editor), id: doc.id, draft: false, data: { title: 'Changed snapshot' } })
      await assert.rejects(payload.restoreVersion({ ...callerScope(other), id: version.id, context: { disableRevalidate: true } }), denied)
      const restored = await payload.restoreVersion({ ...callerScope(editor), id: version.id, context: { disableRevalidate: true } })
      assert.equal(restored.title, 'Reference snapshot')
      assert.equal(restored.tenant, tenant.id)
      const persisted = await payload.findByID({ ...callerScope(editor), id: doc.id, draft: false })
      assert.equal(persisted.title, 'Reference snapshot')
      if (collection === 'pages') assert.equal(persisted.hero.links[0].link.reference.value, ownPost.id)
      else assert.equal(persisted.content.root.children[0].children[0].fields.doc.value, ownPage.id)
    }
  }
  console.log('PASS W12 scoped hero/CTA/column/Lexical/Archive references, form and custom URL rejection, published version restore isolation')

  // W13: the native redirect collection has tenant-specific source uniqueness and a host-scoped resolver.
  const redirectScope = user => ({ ...asUser(user), collection: 'redirects', context, depth: 0 })
  const redirectRef = (relationTo, target) => ({ type: 'reference', reference: { relationTo, value: target.id } })
  const makeRedirect = (user, tenant, from, to) => payload.create({ ...redirectScope(user), data: { tenant: tenant.id, from, to } })
  const targetRedirectB = await createPost(editorB, b, 'Redirect target', 'redirect-target', categoryB, false)
  const ra = await makeRedirect(editorA, a, '/old', redirectRef('pages', publishedA))
  const rb = await makeRedirect(editorB, b, '/old', redirectRef('posts', targetRedirectB))
  assert.equal(ra.from, rb.from)
  const badTarget = e => e?.status === 400 && String(e.message).includes('published in the same tenant')
  for (const [editor, tenant, own, otherTenant, foreign, ownTarget, foreignTarget, ownCollection, foreignCollection, draft] of [
    [editorA, a, ra, b, rb, publishedA, targetRedirectB, 'pages', 'posts', pageA],
    [editorB, b, rb, a, ra, targetRedirectB, publishedA, 'posts', 'pages', pageB],
  ]) {
    assert.deepEqual((await payload.find(redirectScope(editor))).docs.map(doc => doc.id), [own.id])
    await assert.rejects(payload.findByID({ ...redirectScope(editor), id: foreign.id }), denied)
    await assert.rejects(payload.update({ ...redirectScope(editor), id: foreign.id, data: { from: '/forbidden' } }), denied)
    await assert.rejects(payload.delete({ ...redirectScope(editor), id: foreign.id }), denied)
    await assert.rejects(makeRedirect(editor, otherTenant, '/forbidden', redirectRef(foreignCollection, foreignTarget)))
    await assert.rejects(makeRedirect(editor, tenant, '/old', redirectRef(ownCollection, ownTarget)))
    await assert.rejects(makeRedirect(editor, tenant, '/draft', redirectRef('pages', draft)), badTarget)
    for (const caller of [editor, dual, admin]) {
      await assert.rejects(makeRedirect(caller, tenant, '/foreign', redirectRef(foreignCollection, foreignTarget)), badTarget)
      await assert.rejects(payload.update({ ...redirectScope(caller), id: own.id, data: { to: redirectRef(foreignCollection, foreignTarget) } }), badTarget)
      await assert.rejects(payload.update({ ...redirectScope(caller), id: own.id, data: { tenant: otherTenant.id } }), e => e?.status === 400)
      for (const from of ['//example.invalid', '/admin', '/api', '/_next', '/posts', '/bad?query=1', '/%2fother']) {
        await assert.rejects(makeRedirect(caller, tenant, from, redirectRef(ownCollection, ownTarget)), e => e?.status === 400)
      }
      await assert.rejects(makeRedirect(caller, tenant, '/custom', { type: 'custom', url: '//other.example.invalid' }), e => e?.status === 400)
      await assert.rejects(makeRedirect(caller, tenant, ownCollection === 'pages' ? '/shared' : '/posts/redirect-target', redirectRef(ownCollection, ownTarget)), e => e?.status === 400)
    }
    assert.equal((await payload.findByID({ ...redirectScope(editor), id: own.id })).to.reference.value, ownTarget.id)
  }
  await assert.rejects(payload.find(redirectScope(unassigned)), denied)
  await assert.rejects(payload.find({ collection: 'redirects', overrideAccess: false }), denied)
  assert.equal((await payload.find(redirectScope(admin))).totalDocs, 2)
  const { GET: resolveRedirect } = await import('../src/app/(frontend)/api/tenant-redirect/route.ts')
  const redirectRequest = (host, from, forged = 'b.example.invalid') => {
    const url = new URL('http://127.0.0.1/api/tenant-redirect')
    url.searchParams.set('from', from)
    url.searchParams.set('tenant', String(b.id))
    return resolveRedirect(new Request(url, { headers: { ...(host ? { host } : {}), 'x-forwarded-host': forged } }))
  }
  for (const [host, expected, forged] of [['a.example.invalid', '/shared', 'b.example.invalid'], ['b.example.invalid', '/posts/redirect-target', 'a.example.invalid']]) {
    const result = await redirectRequest(host, '/old', forged)
    assert.equal(result.status, 307)
    assert.equal(result.headers.get('location'), expected)
    assert.equal(result.headers.get('cache-control'), 'private, no-store')
  }
  for (const [host, from] of [[null, '/old'], ['unknown.example.invalid', '/old'], ['a.example.invalid', '/missing'], ['a.example.invalid', '//evil.invalid']]) {
    const result = await redirectRequest(host, from)
    assert.equal(result.status, 404)
    assert.equal(result.headers.get('location'), null)
    assert.equal(result.headers.get('cache-control'), 'private, no-store')
  }
  await payload.delete({ ...postScope(editorB), id: targetRedirectB.id })
  assert.equal((await redirectRequest('b.example.invalid', '/old')).status, 404)
  assert.equal((await redirectRequest('a.example.invalid', '/old')).headers.get('location'), '/shared')
  await payload.delete({ ...redirectScope(editorA), id: ra.id })
  assert.equal((await redirectRequest('a.example.invalid', '/old')).status, 404)
  // Form Builder defaults to anonymous submission creation and email hooks. Keep the
  // surface inaccessible to tenants/public until a separate product/security gate.
  for (const user of [null, editorA, editorB, dual, unassigned]) {
    for (const collection of ['forms', 'form-submissions']) {
      const headers = { 'Content-Type': 'application/json', ...(user ? { Authorization: 'JWT ' + tokens.get(user.id) } : {}) }
      const url = 'http://127.0.0.1:3000/api/' + collection
      const read = await handleEndpoints({ config, request: new Request(url, { headers }) })
      rejectedResponse(read)
      const write = await handleEndpoints({ config, request: new Request(url, { method: 'POST', headers, body: JSON.stringify(collection === 'forms' ? { title: 'Forbidden' } : { form: 1, submissionData: [{ field: 'message', value: 'Synthetic rejection' }] }) }) })
      rejectedResponse(write)
    }
  }
  assert.equal((await payload.find({ collection: 'forms', ...asUser(admin) })).totalDocs, 0)
  assert.equal((await payload.find({ collection: 'form-submissions', ...asUser(admin) })).totalDocs, 0)
  console.log('PASS W13 tenant redirect CRUD, scoped source uniqueness, published host-bound 307, stale target denial, native public/editor form and submission denial')

  // Fixtures for the separate real Next HTTP process. Never emit synthetic passwords.
  if (process.env.TENANT_HTTP_FIXTURE) {
    const { writeFile } = await import('node:fs/promises')
    const bodyFor = label => ({ root: { ...richText.root, children: [{ ...richText.root.children[0], children: [{ ...richText.root.children[0].children[0], text: label }] }] } })
    const httpDocs = []
    for (const [editor, tenant, category, label] of [[editorA, a, categoryA, 'A'], [editorB, b, categoryB, 'B']]) {
      const page = await payload.create({ ...scope(editor), draft: false, data: {
        title: 'HTTP page ' + label, slug: 'http-shared', generateSlug: false, tenant: tenant.id, _status: 'published',
        hero: { type: 'none' }, layout: [{ blockType: 'content', columns: [{ size: 'full', richText: bodyFor('HTTP body ' + label) }] }],
      } })
      const article = await payload.create({ ...postScope(editor), draft: false, data: {
        title: 'HTTP article ' + label, slug: 'http-article', generateSlug: false, tenant: tenant.id, _status: 'published', content: bodyFor('HTTP article body ' + label), categories: [category.id],
      } })
      await payload.update({ ...scope(editor), id: page.id, draft: false, data: {
        _status: 'published',
        layout: [
          { blockType: 'content', columns: [{ size: 'full', richText: bodyFor('HTTP body ' + label), enableLink: true, link: { type: 'reference', label: 'Article link ' + label, reference: { relationTo: 'posts', value: article.id } } }] },
          { blockType: 'cta', richText: bodyFor('CTA body ' + label), links: [{ link: { type: 'reference', label: 'CTA article ' + label, reference: { relationTo: 'posts', value: article.id } } }] },
        ],
      } })
      const storedWebsite = await payload.findByID({ collection: 'pages', id: page.id, depth: 0, overrideAccess: true })
      assert.deepEqual(storedWebsite.layout.map(block => block.blockType), ['content', 'cta'])
      assert.equal(storedWebsite.layout[1].links?.length, 1)
      assert.equal(storedWebsite.layout[1].richText?.root?.children?.[0]?.children?.[0]?.text, 'CTA body ' + label)
      const publicWebsite = await payload.findByID({ collection: 'pages', id: page.id, depth: 0, draft: false, overrideAccess: true })
      assert.equal(publicWebsite.layout[1]?.richText?.root?.children?.[0]?.children?.[0]?.text, 'CTA body ' + label)
      const obsolete = await payload.create({ ...postScope(editor), draft: false, data: {
        title: 'Obsolete target ' + label, slug: 'http-obsolete', generateSlug: false, tenant: tenant.id, _status: 'published', content: bodyFor('Obsolete body ' + label), categories: [category.id],
      } })
      await payload.create({ ...scope(editor), draft: false, data: {
        title: 'Stale link page ' + label, slug: 'http-stale-link', generateSlug: false, tenant: tenant.id, _status: 'published',
        hero: { type: 'none' }, layout: [
          { blockType: 'content', columns: [{ size: 'full', richText: bodyFor('Retained content ' + label), enableLink: true, link: { type: 'reference', label: 'Obsolete link ' + label, reference: { relationTo: 'posts', value: obsolete.id } } }] },
          { blockType: 'cta', richText: bodyFor('Retained CTA ' + label), links: [{ link: { type: 'reference', label: 'Obsolete CTA ' + label, reference: { relationTo: 'posts', value: obsolete.id } } }] },
        ],
      } })
      await payload.delete({ ...postScope(editor), id: obsolete.id })
      const unpublished = await payload.create({ ...postScope(editor), draft: false, data: {
        title: 'Unpublished target ' + label, slug: 'http-unpublished', generateSlug: false, tenant: tenant.id, _status: 'published', content: bodyFor('Unpublished body ' + label), categories: [category.id],
      } })
      await payload.create({ ...scope(editor), draft: false, data: {
        title: 'Unpublished link page ' + label, slug: 'http-unpublished-link', generateSlug: false, tenant: tenant.id, _status: 'published',
        hero: { type: 'none' }, layout: [
          { blockType: 'content', columns: [{ size: 'full', richText: bodyFor('Retained unpublished content ' + label), enableLink: true, link: { type: 'reference', label: 'Unpublished link ' + label, reference: { relationTo: 'posts', value: unpublished.id } } }] },
          { blockType: 'cta', richText: bodyFor('Retained unpublished CTA ' + label), links: [{ link: { type: 'reference', label: 'Unpublished CTA ' + label, reference: { relationTo: 'posts', value: unpublished.id } } }] },
        ],
      } })
      await payload.update({ ...postScope(editor), id: unpublished.id, draft: false, data: { _status: 'draft' } })
      const unpublishedReadback = await payload.findByID({ ...postScope(editor), id: unpublished.id, draft: false })
      assert.equal(unpublishedReadback._status, 'draft')
      await createPage(editor, tenant, 'http-draft-' + label.toLowerCase())
      await makeRedirect(editor, tenant, '/http-old', redirectRef(label === 'A' ? 'pages' : 'posts', label === 'A' ? page : article))
      httpDocs.push({ label, email: editor.email, password: passwords.get(editor.email), page: page.id, article: article.id })
    }
    await writeFile(process.env.TENANT_HTTP_FIXTURE, JSON.stringify(httpDocs), { flag: 'wx', mode: 0o600 })
  }
} finally {
  try { await payload.destroy() } finally { await runtime.dispose() }
}
