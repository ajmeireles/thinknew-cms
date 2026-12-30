import { postgresAdapter } from '@payloadcms/db-postgres'
import pg from 'pg'
import { r2Storage } from '@payloadcms/storage-r2'
import { getCloudflareContext } from '@opennextjs/cloudflare'
import path from 'path'
import { buildConfig, PayloadRequest } from 'payload'
import { fileURLToPath } from 'url'

import { Categories } from './collections/Categories'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Posts } from './collections/Posts'
import { Users } from './collections/Users'
import { Footer } from './Footer/config'
import { Header } from './Header/config'
import { plugins } from './plugins'
import { tenantWebsiteIsolation } from './tenancy/websiteIsolation'
import { defaultLexical } from '@/fields/defaultLexical'
import { getServerSideURL } from './utilities/getURL'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// Payload 3.97 supports 100k PBKDF2 iterations for Cloudflare Workers.
// This explicit opt-in is set only by the protected DEV and disposable CI Worker configs.
const hashIterations = process.env.THINKNEW_AUTH_PASSWORD_HASH_ITERATIONS
if (hashIterations !== undefined && hashIterations !== '100000' && hashIterations !== '600000') {
  throw new Error('Unsupported THINKNEW_AUTH_PASSWORD_HASH_ITERATIONS')
}

export default buildConfig({
  auth: {
    passwordHashIterations: hashIterations === '100000' ? 100000 : 600000,
  },
  admin: {
    components: {
      // The `BeforeLogin` component renders a message that you see while logging into your admin panel.
      // Feel free to delete this at any time. Simply remove the line below.
      beforeLogin: ['@/components/BeforeLogin'],
      // The `BeforeDashboard` component renders the 'welcome' block that you see after logging into your admin panel.
      // Feel free to delete this at any time. Simply remove the line below.
      beforeDashboard: ['@/components/BeforeDashboard'],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
    user: Users.slug,
    livePreview: {
      breakpoints: [
        {
          label: 'Mobile',
          name: 'mobile',
          width: 375,
          height: 667,
        },
        {
          label: 'Tablet',
          name: 'tablet',
          width: 768,
          height: 1024,
        },
        {
          label: 'Desktop',
          name: 'desktop',
          width: 1440,
          height: 900,
        },
      ],
    },
  },
  // This config helps us configure global or default features that the other editors can inherit
  editor: defaultLexical,
  db: postgresAdapter({
    pg,
    pool: {
      maxUses: 1,
      connectionString: process.env.DATABASE_URL || '',
    },
  }),
  collections: [Pages, Posts, Media, Categories, Users],
  cors: [getServerSideURL()].filter(Boolean),
  globals: [Header, Footer],
  plugins: [
    ...plugins,
    r2Storage({
      // Resolve the request's R2 binding lazily, not at module initialization.
      bucket: new Proxy({} as Parameters<typeof r2Storage>[0]['bucket'], {
        get(_target, key) {
          return async (...args: unknown[]) => {
            const { env } = await getCloudflareContext({ async: true })
            const bucket = (env as unknown as {
              R2: Record<PropertyKey, (...args: unknown[]) => unknown>
            }).R2
            return bucket[key](...args)
          }
        },
      }),
      collections: { media: true },
    }),
    tenantWebsiteIsolation,
  ],
  secret: process.env.PAYLOAD_SECRET,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  jobs: {
    access: {
      run: ({ req }: { req: PayloadRequest }): boolean => {
        // Allow logged in users to execute this endpoint (default)
        if (req.user) return true

        const secret = process.env.CRON_SECRET
        if (!secret) return false

        // If there is no logged in user, then check
        // for the Vercel Cron secret to be present as an
        // Authorization header:
        const authHeader = req.headers.get('authorization')
        return authHeader === `Bearer ${secret}`
      },
    },
    tasks: [],
  },
})
