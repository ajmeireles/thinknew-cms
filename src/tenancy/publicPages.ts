import type { Access, Payload, Where } from 'payload'
import { safeNavigationPath } from './navigationPath'
import { safeRedirectPath } from './redirectIsolation'
import { isPlainRichText } from './plainRichText'

// Server-owned capability shared across Next.js route bundles in the same process.
// Serialized request parameters cannot manufacture a symbol, including this registry symbol.
const publicRead = Symbol.for('thinknew.cms.disposable.public-page-read.v1')
const hosts = new Map([
  ['a.example.invalid', 'Synthetic A'],
  ['b.example.invalid', 'Synthetic B'],
])

export const readTenantPage: Access = ({ req }) => {
  if (req.user?.collection === 'users') return true
  const tenant = req.context?.publicPageTenant
  if (req.context?.publicPageCapability !== publicRead || typeof tenant !== 'number') return false
  const constraint: Where = { and: [{ tenant: { equals: tenant } }, { _status: { equals: 'published' } }] }
  return constraint
}

async function resolveSyntheticTenant(payload: Payload, host: string | null) {
  // Synthetic host allowlist only. Real ingress/host ownership is a separate gate.
  const name = host ? hosts.get(host.toLowerCase()) : undefined
  if (!name) return null

  // Narrow, server-owned lookup. Do not expose tenant records or caller-supplied tenant IDs.
  const tenants = await payload.find({
    collection: 'tenants',
    overrideAccess: true,
    where: { name: { equals: name } },
    limit: 2,
    depth: 0,
    select: { name: true },
  })
  if (tenants.docs.length !== 1) return null
  return tenants.docs[0].id
}

export const readTenantNavigation: Access = ({ req }) => {
  if (req.user?.collection === 'users') return true
  const tenant = req.context?.publicPageTenant
  if (req.context?.publicPageCapability !== publicRead || typeof tenant !== 'number') return false
  return { tenant: { equals: tenant } }
}

export async function publishedContentForHost(payload: Payload, host: string | null, slug: string, collection: 'pages' | 'posts') {
  if (!slug || slug.length > 200) return null
  const tenant = await resolveSyntheticTenant(payload, host)
  if (tenant === null) return null
  const result = await payload.find({
    collection,
    overrideAccess: false,
    context: { publicPageCapability: publicRead, publicPageTenant: tenant },
    draft: false,
    depth: 0,
    limit: 2,
    select: { title: true, slug: true },
    where: {
      and: [{ tenant: { equals: tenant } }, { slug: { equals: slug } }, { _status: { equals: 'published' } }],
    },
  })
  if (result.docs.length !== 1) return null
  const page = result.docs[0]
  return { title: page.title, slug: page.slug }
}

export const publishedPageForHost = (payload: Payload, host: string | null, slug: string) =>
  publishedContentForHost(payload, host, slug, 'pages')

export async function navigationForHost(payload: Payload, host: string | null) {
  const tenant = await resolveSyntheticTenant(payload, host)
  if (tenant === null) return null
  const context = { publicPageCapability: publicRead, publicPageTenant: tenant }
  const result = await payload.find({
    collection: 'tenant-navigation',
    overrideAccess: false,
    context,
    depth: 0,
    limit: 2,
    where: { tenant: { equals: tenant } },
  })
  if (result.docs.length !== 1) return null
  const nav = result.docs[0]
  const project = async (rows: typeof nav.headerItems) => {
    const links: { label: string; href: string }[] = []
    for (const { link } of rows ?? []) {
      if (!link.label) continue
      if (link.type === 'custom') {
        if (safeNavigationPath(link.url)) links.push({ label: link.label, href: link.url })
        continue
      }
      const ref = link.reference
      if (!ref || typeof ref.value !== 'number') continue
      const content = await payload.find({
        collection: ref.relationTo,
        overrideAccess: false,
        context,
        draft: false,
        depth: 0,
        limit: 2,
        select: { slug: true },
        where: { and: [{ tenant: { equals: tenant } }, { id: { equals: ref.value } }, { _status: { equals: 'published' } }] },
      })
      const slug = content.docs.length === 1 ? content.docs[0].slug : null
      if (!slug) continue
      const href = ref.relationTo === 'posts' ? '/posts/' + encodeURIComponent(slug) : '/' + encodeURIComponent(slug)
      links.push({ label: link.label, href })
    }
    return links
  }
  return { header: await project(nav.headerItems), footer: await project(nav.footerItems) }
}

export async function redirectForHost(payload: Payload, host: string | null, from: string | null) {
  if (!safeRedirectPath(from)) return null
  const tenant = await resolveSyntheticTenant(payload, host)
  if (tenant === null) return null
  const context = { publicPageCapability: publicRead, publicPageTenant: tenant }
  const matches = await payload.find({
    collection: 'redirects',
    overrideAccess: false,
    context,
    depth: 0,
    limit: 2,
    where: { and: [{ tenant: { equals: tenant } }, { from: { equals: from } }] },
  })
  if (matches.docs.length !== 1) return null
  const to = matches.docs[0].to
  const ref = to?.reference
  if (to?.type !== 'reference' || to.url || !ref || typeof ref.value !== 'number' ||
      (ref.relationTo !== 'pages' && ref.relationTo !== 'posts')) return null
  const result = await payload.find({
    collection: ref.relationTo,
    overrideAccess: false,
    context,
    draft: false,
    depth: 0,
    limit: 2,
    select: { slug: true },
    where: { and: [{ tenant: { equals: tenant } }, { id: { equals: ref.value } }, { _status: { equals: 'published' } }] },
  })
  const slug = result.docs.length === 1 ? result.docs[0].slug : null
  if (!slug) return null
  const target = ref.relationTo === 'posts' ? '/posts/' + slug : '/' + slug
  return safeRedirectPath(target) && target !== from ? target : null
}

/** Server-only, tightly projected Website body. Never use global cache or draft cookies. */
export async function publishedWebsiteForHost(payload: Payload, host: string | null, slug: string, collection: 'pages' | 'posts') {
  if (!slug || slug.length > 200) return null
  const tenant = await resolveSyntheticTenant(payload, host)
  if (tenant === null) return null
  const context = { publicPageCapability: publicRead, publicPageTenant: tenant }
  const where: Where = { and: [{ tenant: { equals: tenant } }, { slug: { equals: slug } }, { _status: { equals: 'published' } }] }
  if (collection === 'pages') {
    const result = await payload.find({ collection, overrideAccess: false, context, draft: false, depth: 0, limit: 2, where, select: { title: true, slug: true, hero: true, layout: true } })
    if (result.docs.length !== 1) return null
    const page = result.docs[0]
    const body = [page.hero?.richText, ...(page.layout ?? []).flatMap(block =>
      block.blockType === 'content' ? (block.columns ?? []).map(column => column.richText) : [])]
    return { title: page.title, body: body.filter(isPlainRichText) }
  }
  const result = await payload.find({ collection, overrideAccess: false, context, draft: false, depth: 0, limit: 2, where, select: { title: true, slug: true, content: true } })
  if (result.docs.length !== 1) return null
  const post = result.docs[0]
  return { title: post.title, body: [post.content].filter(isPlainRichText) }
}
