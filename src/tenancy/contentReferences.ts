import { APIError, type CollectionBeforeValidateHook, type PayloadRequest } from 'payload'
import { qualifiedImageMime } from './mediaIsolation'
import { safeNavigationPath } from './navigationPath'

const idOf = (value: unknown) =>
  typeof value === 'number' ? value :
    value && typeof value === 'object' && 'id' in value && typeof value.id === 'number'
      ? value.id : undefined

const sameTenant = async (req: PayloadRequest, tenant: number | undefined, target: unknown, collection: 'pages' | 'posts' | 'categories') => {
  const id = idOf(target)
  if (!id || !tenant) return false
  const match = await req.payload.find({
    collection,
    req,
    overrideAccess: false,
    ...(collection !== 'categories' ? { draft: true } : {}),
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
  if (Array.isArray(authors) && authors.length) {
    throw new APIError('Post authors are not tenant-qualified', 400)
  }
  const targets = new Set<number>()
  addImage(targets, data?.heroImage === undefined ? originalDoc?.heroImage : data.heroImage)
  addImage(targets, data?.meta?.image === undefined ? originalDoc?.meta?.image : data.meta.image)
  const links: ContentTargets = new Map()
  collectLexicalImages(data?.content === undefined ? originalDoc?.content : data.content, targets, true, links)
  await validateContentTargets(req, tenant, links)
  await validateImages(req, tenant, targets)
  return data
}


const record = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined


type ContentCollection = 'pages' | 'posts' | 'categories'
type ContentTargets = Map<string, { collection: ContentCollection; id: number }>

const invalidContentReference = () => new APIError('Content reference must target a document in the same tenant', 400)
const addContentTarget = (targets: ContentTargets, collection: unknown, value: unknown) => {
  const id = idOf(value)
  if ((collection !== 'pages' && collection !== 'posts' && collection !== 'categories') ||
      !id || !Number.isSafeInteger(id) || id < 1) throw invalidContentReference()
  targets.set(collection + ':' + id, { collection, id })
  if (targets.size > 100) throw new APIError('Content reference limit exceeded', 400)
}
const addLinkTarget = (targets: ContentTargets, value: unknown) => {
  const ref = record(value)
  if (!ref || (ref.relationTo !== 'pages' && ref.relationTo !== 'posts')) throw invalidContentReference()
  addContentTarget(targets, ref.relationTo, ref.value)
}
const addLink = (targets: ContentTargets, value: unknown) => {
  const link = record(value)
  if (!link) return
  // Check retained references even when the editor switches the active link type.
  if (link.reference != null) addLinkTarget(targets, link.reference)
  if (link.url != null && link.url !== '' && !safeNavigationPath(link.url)) {
    throw new APIError('Custom content link must be a same-site path', 400)
  }
}
const addLinkRows = (targets: ContentTargets, rows: unknown) => {
  if (Array.isArray(rows)) for (const row of rows) addLink(targets, record(row)?.link)
}
const validateContentTargets = async (req: PayloadRequest, tenant: number | undefined, targets: ContentTargets) => {
  for (const { collection, id } of targets.values()) {
    if (!(await sameTenant(req, tenant, id, collection))) throw invalidContentReference()
  }
}

const addImage = (targets: Set<number>, value: unknown) => {
  if (value == null) return
  const id = idOf(value)
  if (!id || !Number.isSafeInteger(id) || id < 1) throw new APIError('Invalid media reference', 400)
  targets.add(id)
}

// Payload 3.97 serializes block nodes with version 2 and fields.blockType.
// Legacy wrapped fields and unsupported upload/relationship nodes fail closed.
const collectLexicalImages = (value: unknown, targets: Set<number>, allowMediaBlock: boolean, links: ContentTargets) => {
  const root = record(record(value)?.root)
  if (!root) return
  const todo: { value: unknown; allow: boolean }[] = [{ value: root, allow: allowMediaBlock }]
  let visited = 0
  while (todo.length) {
    if (++visited > 5000) throw new APIError('Rich text media reference limit exceeded', 400)
    const entry = todo.pop()!
    const node = record(entry.value)
    if (!node) continue
    if (node.type === 'upload' || node.type === 'relationship') throw new APIError('Embedded upload or relationship node is not qualified', 400)
    if (node.type === 'link' || node.type === 'autolink') {
      const fields = record(node.fields)
      if (!fields || (fields.linkType !== 'internal' && fields.linkType !== 'custom')) throw invalidContentReference()
      if (fields.doc != null) addLinkTarget(links, fields.doc)
      if (fields.linkType === 'internal' && fields.doc == null) throw invalidContentReference()
      if (fields.url != null && fields.url !== '' && !safeNavigationPath(fields.url)) {
        throw new APIError('Custom content link must be a same-site path', 400)
      }
    }
    if (node.type === 'block' || node.type === 'inlineBlock') {
      const fields = record(node.fields)
      if (node.version !== 2 || !fields) throw new APIError('Legacy or invalid rich text block is not qualified', 400)
      if (fields.blockType === 'mediaBlock') {
        if (!entry.allow || node.type !== 'block') throw new APIError('Media block is not qualified in this field', 400)
        addImage(targets, fields.media)
      }
      if (fields.blockType === 'banner') todo.push({ value: record(fields.content)?.root, allow: false })
    }
    if (Array.isArray(node.children)) for (const child of node.children) todo.push({ value: child, allow: entry.allow })
  }
}

const validateImages = async (req: PayloadRequest, tenant: number | undefined, targets: Set<number>) => {
  if (!targets.size) return
  if (!tenant || targets.size > 100) throw new APIError('Invalid media reference scope', 400)
  const match = await req.payload.find({
    collection: 'media',
    req,
    overrideAccess: false,
    depth: 0,
    limit: targets.size,
    select: { mimeType: true },
    where: { and: [{ id: { in: [...targets] } }, { tenant: { equals: tenant } }] },
  })
  if (match.docs.length !== targets.size || match.docs.some(doc => !qualifiedImageMime(doc.mimeType))) {
    throw new APIError('Media reference must target a qualified image in the same tenant', 400)
  }
}

export const enforcePageMedia: CollectionBeforeValidateHook = async ({ data, originalDoc, req }) => {
  const tenant = immutableTenant(data, originalDoc)
  const targets = new Set<number>()
  const links: ContentTargets = new Map()
  addLinkRows(links, data?.hero?.links === undefined ? originalDoc?.hero?.links : data.hero.links)
  addImage(targets, data?.hero?.media === undefined ? originalDoc?.hero?.media : data.hero.media)
  addImage(targets, data?.meta?.image === undefined ? originalDoc?.meta?.image : data.meta.image)
  collectLexicalImages(data?.hero?.richText === undefined ? originalDoc?.hero?.richText : data.hero.richText, targets, false, links)
  const layout = data?.layout === undefined ? originalDoc?.layout : data.layout
  if (Array.isArray(layout)) {
    for (const value of layout) {
      const block = record(value)
      if (block?.blockType === 'mediaBlock') addImage(targets, block.media)
      if (block?.blockType === 'cta') {
        addLinkRows(links, block.links)
        collectLexicalImages(block.richText, targets, false, links)
      }
      if (block?.blockType === 'formBlock') throw new APIError('Form blocks are not tenant-qualified', 400)
      if (block?.blockType === 'archive') {
        if (block.relationTo != null && block.relationTo !== 'posts') throw invalidContentReference()
        if (Array.isArray(block.categories)) for (const category of block.categories) addContentTarget(links, 'categories', category)
        if (Array.isArray(block.selectedDocs)) for (const item of block.selectedDocs) {
          const ref = record(item)
          if (ref?.relationTo !== 'posts') throw invalidContentReference()
          addContentTarget(links, 'posts', ref.value)
        }
        collectLexicalImages(block.introContent, targets, false, links)
      }
      if (block?.blockType === 'content' && Array.isArray(block.columns)) {
        for (const column of block.columns) {
          const fields = record(column)
          addLink(links, fields?.link)
          collectLexicalImages(fields?.richText, targets, false, links)
        }
      }
    }
  }
  await validateContentTargets(req, tenant, links)
  await validateImages(req, tenant, targets)
  return data
}
