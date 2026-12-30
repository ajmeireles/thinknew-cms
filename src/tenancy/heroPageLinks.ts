import { APIError, type CollectionBeforeValidateHook } from 'payload'

const idOf = (value: unknown) =>
  typeof value === 'number' ? value :
    value && typeof value === 'object' && 'id' in value && typeof value.id === 'number'
      ? value.id : undefined

// Native relationship filtering is not sufficient during draft validation. Qualify
// the actual Website hero link field first; other reference surfaces remain deferred.
export const enforceHeroPageLinks: CollectionBeforeValidateHook = async ({ data, originalDoc, req }) => {
  const links = data?.hero?.links === undefined ? originalDoc?.hero?.links : data.hero.links
  if (!Array.isArray(links)) return data
  const tenant = idOf(data?.tenant ?? originalDoc?.tenant)
  for (const row of links) {
    const reference = row?.link?.reference
    if (!reference?.value) continue
    const id = idOf(reference.value)
    if (!tenant || !id || reference.relationTo !== 'pages') {
      throw new APIError('Hero reference must target a page in the same tenant', 400)
    }
    const match = await req.payload.find({
      collection: 'pages',
      req,
      overrideAccess: false,
      draft: true,
      depth: 0,
      limit: 1,
      where: { and: [{ id: { equals: id } }, { tenant: { equals: tenant } }] },
      select: { title: true },
    })
    if (!match.docs.length) throw new APIError('Hero reference must target a page in the same tenant', 400)
  }
  return data
}
