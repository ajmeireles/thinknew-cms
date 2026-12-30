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
  for (const collection of ['media', 'redirects', 'forms', 'form-submissions']) {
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
} finally {
  await payload.destroy()
}
