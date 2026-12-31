import { APIError, type Access, type CollectionBeforeValidateHook, type CollectionConfig } from 'payload'
import { link } from '@/fields/link'
import { readTenantNavigation } from './publicPages'
import { safeNavigationPath } from './navigationPath'

const idOf = (value: unknown) =>
  typeof value === 'number' ? value :
    value && typeof value === 'object' && 'id' in value && typeof value.id === 'number'
      ? value.id : undefined

const enforceNavigation: CollectionBeforeValidateHook = async ({ data, originalDoc, req }) => {
  const previous = idOf(originalDoc?.tenant)
  const tenant = data?.tenant === undefined ? previous : idOf(data.tenant)
  if (!tenant || (previous && tenant !== previous)) throw new APIError('Navigation tenant must remain unchanged', 400)
  for (const field of ['headerItems', 'footerItems'] as const) {
    const rows = data?.[field] === undefined ? originalDoc?.[field] : data[field]
    if (rows == null) continue
    if (!Array.isArray(rows)) throw new APIError('Invalid navigation array', 400)
    for (const row of rows) {
      const item = row?.link
      if (item?.type === 'custom') {
        if (!safeNavigationPath(item.url)) throw new APIError('Navigation URL must be a safe site-relative path', 400)
        continue
      }
      const ref = item?.reference
      const id = idOf(ref?.value)
      if (!id || (ref?.relationTo !== 'pages' && ref?.relationTo !== 'posts')) {
        throw new APIError('Invalid navigation reference', 400)
      }
      const match = await req.payload.find({
        collection: ref.relationTo,
        req,
        overrideAccess: false,
        draft: true,
        depth: 0,
        limit: 1,
        select: { title: true },
        where: { and: [{ id: { equals: id } }, { tenant: { equals: tenant } }] },
      })
      if (match.docs.length !== 1) throw new APIError('Navigation reference must belong to the same tenant', 400)
    }
  }
  return data
}

export const tenantNavigation = (signedIn: Access): CollectionConfig => ({
  slug: 'tenant-navigation',
  access: { create: signedIn, read: readTenantNavigation, update: signedIn, delete: signedIn },
  fields: [
    { name: 'headerItems', type: 'array', fields: [link({ appearances: false })], maxRows: 6 },
    { name: 'footerItems', type: 'array', fields: [link({ appearances: false })], maxRows: 6 },
  ],
  hooks: { beforeValidate: [enforceNavigation] },
})
