import { APIError, type CollectionBeforeValidateHook, type PayloadRequest } from 'payload'

const idOf = (value: unknown) =>
  typeof value === 'number' ? value :
    value && typeof value === 'object' && 'id' in value && typeof value.id === 'number'
      ? value.id : undefined

const sameTenant = async (req: PayloadRequest, tenant: number | undefined, target: unknown, collection: 'posts' | 'categories') => {
  const id = idOf(target)
  if (!id || !tenant) return false
  const match = await req.payload.find({
    collection,
    req,
    overrideAccess: false,
    ...(collection === 'posts' ? { draft: true } : {}),
    depth: 0,
    limit: 1,
    where: { and: [{ id: { equals: id } }, { tenant: { equals: tenant } }] },
    select: { title: true },
  })
  return match.docs.length === 1
}

const immutableTenant = (data: Record<string, unknown> | undefined, originalDoc: Record<string, unknown> | undefined) => {
  const previous = idOf(originalDoc?.tenant)
  const incoming = data?.tenant === undefined ? previous : idOf(data.tenant)
  if (previous && incoming !== previous) throw new APIError('Tenant reassignment is disabled', 400)
  return incoming
}

export const enforceCategoryRelations: CollectionBeforeValidateHook = async ({ data, originalDoc, req }) => {
  const tenant = immutableTenant(data, originalDoc)
  const parent = data?.parent === undefined ? originalDoc?.parent : data.parent
  if (parent != null && !(await sameTenant(req, tenant, parent, 'categories'))) {
    throw new APIError('Category parent must belong to the same tenant', 400)
  }
  return data
}

export const enforcePostRelations: CollectionBeforeValidateHook = async ({ data, originalDoc, req }) => {
  const tenant = immutableTenant(data, originalDoc)
  for (const [field, collection] of [['relatedPosts', 'posts'], ['categories', 'categories']] as const) {
    const values = data?.[field] === undefined ? originalDoc?.[field] : data[field]
    if (values == null) continue
    if (!Array.isArray(values)) throw new APIError('Invalid post relationship', 400)
    for (const target of values) {
      if (!(await sameTenant(req, tenant, target, collection))) {
        throw new APIError('Post relationship must belong to the same tenant', 400)
      }
    }
  }
  const authors = data?.authors === undefined ? originalDoc?.authors : data.authors
  const heroImage = data?.heroImage === undefined ? originalDoc?.heroImage : data.heroImage
  const metaImage = data?.meta?.image === undefined ? originalDoc?.meta?.image : data.meta.image
  if ((Array.isArray(authors) && authors.length) || heroImage || metaImage) {
    throw new APIError('Post authors and media are not tenant-qualified', 400)
  }
  return data
}
