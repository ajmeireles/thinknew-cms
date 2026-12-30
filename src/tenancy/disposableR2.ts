import type { r2Storage } from '@payloadcms/storage-r2'
import { assertDisposableTenantDatabase } from './websiteIsolation'

type Bucket = Parameters<typeof r2Storage>[0]['bucket']
let localBucket: Bucket | undefined

// Only this non-deployable candidate can install a disposable local R2 binding.
export function setDisposableR2Bucket(bucket: Bucket) {
  assertDisposableTenantDatabase()
  localBucket = bucket
}

export const disposableR2Bucket = new Proxy({} as Bucket, {
  get(_target, key) {
    return async (...args: unknown[]) => {
      assertDisposableTenantDatabase()
      if (!localBucket) throw new Error('Disposable R2 binding was not installed')
      const bucket = localBucket as unknown as Record<PropertyKey, (...args: unknown[]) => unknown>
      return bucket[key](...args)
    }
  },
})
