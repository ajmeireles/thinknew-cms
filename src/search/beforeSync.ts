import { BeforeSync, DocToSync } from '@payloadcms/plugin-search/types'
import { APIError } from 'payload'

export const beforeSyncWithSearch: BeforeSync = async ({ req, originalDoc, searchDoc }) => {
  const {
    doc: { relationTo: collection },
  } = searchDoc

  const { slug, id, categories, title, meta, tenant } = originalDoc
  const tenantID = typeof tenant === 'object' ? tenant?.id : tenant
  if (typeof tenantID !== 'number') throw new APIError('Search source tenant required', 400)

  const modifiedDoc: DocToSync = {
    ...searchDoc,
    tenant: tenantID,
    slug,
    meta: {
      ...meta,
      title: meta?.title || title,
      image: meta?.image?.id || meta?.image,
      description: meta?.description,
    },
    categories: [],
  }

  if (categories && Array.isArray(categories) && categories.length > 0) {
    const populatedCategories: { id: string | number; title: string }[] = []
    for (const category of categories) {
      if (!category) {
        continue
      }

      const categoryID = typeof category === 'object' ? category.id : category
      const { docs: [doc] } = await req.payload.find({
        collection: 'categories',
        overrideAccess: false,
        where: { and: [{ id: { equals: categoryID } }, { tenant: { equals: tenantID } }] },
        depth: 0,
        limit: 1,
        select: { title: true },
        req,
      })

      if (doc) {
        populatedCategories.push(doc)
      } else {
        console.error(
          `Failed. Category not found when syncing collection '${collection}' with id: '${id}' to search.`,
        )
      }
    }

    modifiedDoc.categories = populatedCategories.map((each) => ({
      relationTo: 'categories',
      categoryID: String(each.id),
      title: each.title,
    }))
  }

  return modifiedDoc
}
