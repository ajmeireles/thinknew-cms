import type { Access, Payload, Where } from 'payload'
import { safeNavigationPath } from './navigationPath'
import { safeRedirectPath } from './redirectIsolation'
import { isPlainRichText } from './plainRichText'

export type WebsiteBodyItem =
  | { kind: 'richText'; data: unknown }
  | { kind: 'cta'; data: unknown }
  | { kind: 'link'; data: { label: string; href: string; newTab?: boolean | null } }

// Payload block/link shapes are generated unions; this narrow projector intentionally inspects unknown runtime data.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const isRecord = (value: unknown): value is Record<string, any> => Boolean(value && typeof value === 'object')

async function publishedReference(payload: Payload, context: Record<string, unknown>, tenant: number, relationTo: unknown, value: unknown) {
  if ((relationTo !== 'pages' && relationTo !== 'posts') || (!isRecord(value) && typeof value !== 'number' && typeof value !== 'string')) return null
  const id = isRecord(value) ? value.id : value
  if (typeof id !== 'number' && typeof id !== 'string') return null
  const collection = relationTo as 'pages' | 'posts'
  const result = await payload.find({
    collection,
    overrideAccess: false,
    context,
    draft: false,
    depth: 0,
    limit: 2,
    select: { slug: true },
    where: { and: [{ tenant: { equals: tenant } }, { id: { equals: id } }, { _status: { equals: 'published' } }] },
  })
  const doc = result.docs.length === 1 ? result.docs[0] : null
  return doc?.slug ? { id: doc.id, slug: doc.slug } : null
}

async function projectWebsiteLink(payload: Payload, context: Record<string, unknown>, tenant: number, input: unknown) {
  if (!isRecord(input) || typeof input.label !== 'string' || input.label.length > 200) return null
  if (input.type === 'custom') {
    return typeof input.url === 'string' && safeNavigationPath(input.url)
      ? { label: input.label, href: input.url, newTab: input.newTab === true } : null
  }
  if (input.type !== 'reference' || !isRecord(input.reference)) return null
  const target = await publishedReference(payload, context, tenant, input.reference.relationTo, input.reference.value)
  if (!target) return null
  const href = input.reference.relationTo === 'posts' ? '/posts/' + encodeURIComponent(target.slug) : '/' + encodeURIComponent(target.slug)
  return { label: input.label, href, newTab: input.newTab === true }
}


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
    const body: WebsiteBodyItem[] = []
    if (isPlainRichText(page.hero?.richText)) body.push({ kind: 'richText', data: page.hero.richText })
    for (const block of page.layout ?? []) {
      if (block.blockType === 'content') {
        for (const column of block.columns ?? []) {
          if (isPlainRichText(column.richText)) body.push({ kind: 'richText', data: column.richText })
          if (column.enableLink && column.link) {
            const link = await projectWebsiteLink(payload, context, tenant, column.link)
            if (!link) return null
            body.push({ kind: 'link', data: link })
          }
        }
      } else if (block.blockType === 'cta') {
        const richText = isPlainRichText(block.richText) ? block.richText : null
        const links = []
        for (const row of block.links ?? []) {
          const link = await projectWebsiteLink(payload, context, tenant, row.link)
          if (!link) return null
          links.push({ link: { type: 'custom', label: link.label, url: link.href, newTab: link.newTab } })
        }
        if (richText) body.push({ kind: 'richText', data: richText })
        if (links.length) body.push({ kind: 'cta', data: { richText: null, links } })
      }
    }
    return { title: page.title, body }
  }
  const result = await payload.find({ collection, overrideAccess: false, context, draft: false, depth: 0, limit: 2, where, select: { title: true, slug: true, content: true } })
  if (result.docs.length !== 1) return null
  const post = result.docs[0]
  return { title: post.title, body: isPlainRichText(post.content) ? [{ kind: 'richText', data: post.content } satisfies WebsiteBodyItem] : [] }
}
