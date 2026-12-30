import { randomUUID } from 'node:crypto'
import { APIError, type Access, type CollectionBeforeOperationHook, type CollectionBeforeValidateHook } from 'payload'

const idOf = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value :
    value && typeof value === 'object' && 'id' in value && typeof value.id === 'number' && Number.isSafeInteger(value.id) && value.id > 0
      ? value.id : undefined

const validPrefix = (value: unknown): value is string =>
  typeof value === 'string' && /^tenant-media\/[1-9][0-9]*\/[a-f0-9-]{36}$/.test(value) && !/[\r\n]/.test(value)

// Static delivery must resolve an exact stored path, including for platform users.
// The multi-tenant plugin also applies authenticated users' membership constraints.
export const readTenantMedia: Access = ({ req, isReadingStaticFile }) => {
  if (req.user?.collection !== 'users') return false
  if (!isReadingStaticFile) return true
  const prefixes = req.searchParams?.getAll('prefix') ?? []
  if (prefixes.length !== 1 || !validPrefix(prefixes[0])) return false
  return { prefix: { equals: prefixes[0] } }
}

export const restrictMediaOperation: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  if (operation === 'create' || operation === 'update') {
    // Native cloud-storage preserves an upload in request context if req.file is cleared.
    // Local callers can reuse the same context object between operations, so never inherit
    // old file bytes or mutate the caller's context with the current upload.
    req.context = { ...req.context }
    delete req.context._payloadCloudStorage
    delete req.context.skipCloudStorage
  }
  if (operation === 'create') {
    if (!req.file || req.file.clientUploadContext || args.duplicateFromID != null) {
      throw new APIError('A direct server upload is required', 400)
    }
    const data = args.data as Record<string, unknown>
    const tenant = idOf(data.tenant)
    if (!tenant) throw new APIError('Explicit media tenant required', 400)
    // Never use caller-supplied storage coordinates; each new object has its own folder.
    if (data.prefix != null) throw new APIError('Caller storage prefix is not allowed', 400)
    const objectID = randomUUID()
    // Payload's native filename column is globally unique even when filename lookup uses prefix.
    // Keep that constraint; qualify equal submitted names without changing core schema.
    req.file = { ...req.file, name: objectID + '-' + req.file.name }
    return { ...args, overwriteExistingFiles: false, data: { ...args.data, prefix: 'tenant-media/' + tenant + '/' + objectID, _objectKey: null } }
  }
  if (operation === 'update') {
    // Defer replacement, crop, duplicate and bulk mutations until separately qualified.
    if (req.file || req.query?.uploadEdits || args.overwriteExistingFiles) {
      throw new APIError('Media replacement and upload edits are not qualified', 400)
    }
    const data = args.data as Record<string, unknown>
    if (data.prefix != null || data._objectKey != null) throw new APIError('Caller storage coordinates are not allowed', 400)
  }
  return args
}

export const enforceMediaOwnership: CollectionBeforeValidateHook = ({ data, originalDoc, operation }) => {
  const previous = idOf(originalDoc?.tenant)
  const tenant = data?.tenant === undefined ? previous : idOf(data.tenant)
  if (!tenant || (previous && tenant !== previous)) throw new APIError('Media tenant is immutable', 400)
  const prefix = operation === 'create' ? data?.prefix : originalDoc?.prefix
  if (!validPrefix(prefix) || !prefix.startsWith('tenant-media/' + tenant + '/')) {
    throw new APIError('Invalid media storage ownership', 400)
  }
  if (data?.folder != null || data?.caption != null) throw new APIError('Media folders and rich captions are not qualified', 400)
  if (data) {
    data.prefix = prefix
    data._objectKey = null
  }
  return data
}
