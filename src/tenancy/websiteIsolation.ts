import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant'
import type { AccessArgs, CollectionConfig, Plugin } from 'payload'
import { tenantNavigation } from './navigation'
import { readTenantPage } from './publicPages'
import { enforceHeroPageLinks } from './heroPageLinks'
import { enforceCategoryRelations, enforcePostRelations } from './contentReferences'

// Disposable integration candidate only. No hosted database or deployment.
export const assertDisposableTenantDatabase = () => {
  if (
    process.env.CI !== 'true' ||
    process.env.DATABASE_URL !==
      'postgresql://tenant_ci:tenant_ci_disposable@127.0.0.1:5432/tenant_ci'
  ) {
    throw new Error('Disposable tenant Website CI database required')
  }
}

const isPlatform = (user: unknown): boolean =>
  Boolean(user && typeof user === 'object' && 'role' in user && user.role === 'platform')
const platform = ({ req }: AccessArgs) => isPlatform(req.user)
const signedIn = ({ req }: AccessArgs) => Boolean(req.user?.collection === 'users')
const restricted = { create: platform, read: platform, update: platform, delete: platform, readVersions: platform, unlock: platform }

const tenants: CollectionConfig = {
  slug: 'tenants',
  admin: { useAsTitle: 'name' },
  access: { ...restricted, read: signedIn },
  fields: [{ name: 'name', type: 'text', required: true }],
}

export const tenantWebsiteIsolation: Plugin = (config) => {
  assertDisposableTenantDatabase()
  config.collections = [
    ...(config.collections ?? []).map((collection): CollectionConfig => {
      if (collection.slug === 'users') {
        return {
          ...collection,
          access: { ...collection.access, ...restricted, admin: signedIn },
          fields: [
            ...collection.fields,
            {
              name: 'role',
              type: 'select' as const,
              options: ['platform', 'editor'],
              defaultValue: 'editor',
              required: true,
              saveToJWT: true,
              access: { create: ({ req }) => isPlatform(req.user), update: ({ req }) => isPlatform(req.user) },
            },
          ],
        }
      }
      if (collection.slug === 'pages') {
        return {
          ...collection,
          access: { ...collection.access, create: signedIn, read: readTenantPage, update: signedIn, delete: signedIn, readVersions: signedIn, unlock: signedIn },
          hooks: { ...collection.hooks, beforeValidate: [...(collection.hooks?.beforeValidate ?? []), enforceHeroPageLinks] },
        }
      }
      if (collection.slug === 'posts') {
        return {
          ...collection,
          access: { ...collection.access, create: signedIn, read: readTenantPage, update: signedIn, delete: signedIn, readVersions: signedIn, unlock: signedIn },
          hooks: { ...collection.hooks, beforeValidate: [...(collection.hooks?.beforeValidate ?? []), enforcePostRelations] },
        }
      }
      if (collection.slug === 'categories') {
        return {
          ...collection,
          access: { ...collection.access, create: signedIn, read: signedIn, update: signedIn, delete: signedIn },
          hooks: { ...collection.hooks, beforeValidate: [...(collection.hooks?.beforeValidate ?? []), enforceCategoryRelations] },
        }
      }
      if (collection.slug === 'search') {
        return {
          ...collection,
          access: { ...collection.access, ...restricted, read: signedIn },
          endpoints: Array.isArray(collection.endpoints) ? collection.endpoints.filter(endpoint => endpoint.path !== '/reindex') : collection.endpoints,
        }
      }
      // Defer all other Website/plugin collections until individually qualified.
      return { ...collection, access: { ...collection.access, ...restricted } }
    }),
    tenants,
    tenantNavigation(signedIn),
  ]
  config.globals = config.globals?.map((global) => ({
    ...global,
    access: { ...global.access, read: platform, update: platform, readVersions: platform },
  }))
  if (config.jobs) {
    config.jobs = { ...config.jobs, access: { ...config.jobs.access, run: platform } }
  }
  return multiTenantPlugin({
    collections: { pages: {}, posts: {}, categories: {}, search: {}, 'tenant-navigation': { isGlobal: true } },
    cleanupAfterTenantDelete: false,
    userHasAccessToAllTenants: isPlatform,
  })(config)
}
