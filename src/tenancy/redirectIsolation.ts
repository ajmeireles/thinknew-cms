import { APIError, type CollectionBeforeValidateHook } from 'payload'
import { safeNavigationPath } from './navigationPath'

const idOf = (value: unknown) =>
  typeof value === 'number' ? value :
    value && typeof value === 'object' && 'id' in value && typeof value.id === 'number'
      ? value.id : undefined

// Minimal Website route space: one Page slug or one Post slug; no infrastructure routes.
export const safeRedirectPath = (value: unknown): value is string =>
  safeNavigationPath(value) && /^\/(?:posts\/)?[A-Za-z0-9_-]+$/.test(value) &&
    !/^\/(?:admin|api|_next|posts)$/i.test(value)

export const enforceTenantRedirect: CollectionBeforeValidateHook = async ({ data, originalDoc, req }) => {
  const previous = idOf(originalDoc?.tenant)
  const tenant = data?.tenant === undefined ? previous : idOf(data.tenant)
  if (!tenant || (previous && tenant !== previous)) throw new APIError('Redirect tenant must remain unchanged', 400)
  const from = data?.from === undefined ? originalDoc?.from : data.from
  if (!safeRedirectPath(from)) throw new APIError('Redirect source must be a safe Website path', 400)
  const to = { ...originalDoc?.to, ...data?.to }
  const ref = to.reference
  const id = idOf(ref?.value)
  if (to.type !== 'reference' || to.url || !id || (ref?.relationTo !== 'pages' && ref?.relationTo !== 'posts')) {
    throw new APIError('Only internal document redirects are qualified', 400)
  }
  const match = await req.payload.find({
    collection: ref.relationTo,
    req,
    overrideAccess: false,
    draft: false,
    depth: 0,
    limit: 1,
    select: { slug: true },
    where: { and: [{ id: { equals: id } }, { tenant: { equals: tenant } }, { _status: { equals: 'published' } }] },
  })
  const slug = match.docs[0]?.slug
  if (!slug) throw new APIError('Redirect target must be published in the same tenant', 400)
  const target = ref.relationTo === 'posts' ? '/posts/' + slug : '/' + slug
  if (!safeRedirectPath(target) || from === target) throw new APIError('Redirect target must be a different safe Website path', 400)
  return data
}
