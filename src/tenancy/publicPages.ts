import type { Access, Payload, Where } from 'payload'

// Server-owned capability; request parameters cannot manufacture this symbol.
const publicRead = Symbol('trusted published page delivery')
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

export async function publishedContentForHost(payload: Payload, host: string | null, slug: string, collection: 'pages' | 'posts') {
  // Synthetic host allowlist only. Real ingress/host ownership is a separate gate.
  const name = host ? hosts.get(host.toLowerCase()) : undefined
  if (!name || !slug || slug.length > 200) return null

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
  const tenant = tenants.docs[0].id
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
