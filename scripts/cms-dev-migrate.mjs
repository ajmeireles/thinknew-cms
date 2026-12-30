import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const migration = '20261228_154501_initial_cloudflare'
const hashHost = (host) => createHash('sha256').update(host).digest('hex')
// Fingerprint of the dedicated Neon DEV compute hostname; no connection value or ID is stored.
const devHostFingerprint = '8e4c881fe1d65300ded9778ab001063ac131f4b3d94a8d833f2fcc7c0150ecd4'

function target(value, hosted, expected = devHostFingerprint) {
  let url
  try { url = new URL(value) } catch { throw new Error('Invalid database URL') }
  if (!['postgresql:', 'postgres:'].includes(url.protocol) || !url.password) {
    throw new Error('Invalid PostgreSQL connection')
  }
  if (!hosted) {
    if (url.hostname !== '127.0.0.1' || url.port !== '5432' ||
        url.pathname !== '/cms_ci' || url.username !== 'cms_ci') {
      throw new Error('Not the disposable CI database')
    }
    return { direct: url.toString(), database: 'cms_ci', role: 'cms_ci' }
  }
  if (url.username !== 'cms_owner' || url.pathname !== '/cms' ||
      (url.port && url.port !== '5432') ||
      !/^ep-[a-z0-9-]+-pooler\.[a-z0-9.-]+\.neon\.tech$/.test(url.hostname) ||
      url.searchParams.get('sslmode') !== 'require' ||
      url.searchParams.get('channel_binding') !== 'require' ||
      url.searchParams.size !== 2) {
    throw new Error('Not the expected TLS-protected pooled DEV connection')
  }
  url.hostname = url.hostname.replace(/-pooler(?=\.)/, '')
  if (hashHost(url.hostname) !== expected) throw new Error('Unexpected DEV compute')
  return { direct: url.toString(), database: 'cms', role: 'cms_owner' }
}

function assertClientTLS(stream) {
  if (stream?.encrypted !== true || stream?.authorized !== true) throw new Error('Client TLS not verified')
}

async function inspect(connectionString, expected, hosted, after = false) {
  const { default: pg } = await import('pg')
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10000, ...(hosted ? { enableChannelBinding: true } : {}) })
  try {
    await client.connect()
    const { rows: [state] } = await client.query(`
      SELECT current_database() AS database, current_user AS role,
        current_setting('server_version_num')::integer AS version,
        (SELECT count(*)::integer FROM pg_catalog.pg_class c
         JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
         WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','S','f')) AS relations,
        (SELECT count(*)::integer FROM pg_catalog.pg_type t
         JOIN pg_catalog.pg_namespace n ON n.oid=t.typnamespace
         WHERE n.nspname='public' AND t.typtype='e') AS enums
    `)
    if (state.database !== expected.database || state.role !== expected.role ||
        state.version < 170000 || state.version >= 180000) throw new Error('Unexpected database identity')
    if (hosted) {
      // Neon terminates TLS at its proxy; pg_stat_ssl describes the backend hop.
      assertClientTLS(client.connection.stream)
      console.log('Client TLS encryption and certificate authorization PASS')
    }
    if (!after) {
      if (state.relations !== 0 || state.enums !== 0) throw new Error('Database is not an empty DEV schema')
      console.log('Database identity, PostgreSQL 17 and empty public schema PASS')
      return
    }
    const { rows: [tables] } = await client.query("SELECT count(*)::integer AS total FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'")
    const { rows } = await client.query('SELECT name, batch FROM public.payload_migrations ORDER BY id')
    if (tables.total !== 66 || rows.length !== 1 || rows[0].name !== migration || Number(rows[0].batch) !== 1) {
      throw new Error('Migration schema or history differs from the qualified initial migration')
    }
    console.log('Initial migration and history PASS: 66 tables, one migration in batch 1')
  } finally { await client.end() }
}

function selfTest() {
  const host = 'ep-synthetic.us-east-2.aws.neon.tech'
  const sample = 'postgresql://cms_owner:disposable@ep-synthetic-pooler.us-east-2.aws.neon.tech/cms?sslmode=require&channel_binding=require'
  const expected = hashHost(host)
  assert.equal(new URL(target(sample, true, expected).direct).hostname, host)
  assert.throws(() => target(sample.replace('/cms?', '/production?'), true, expected))
  assert.throws(() => target(sample.replace('sslmode=require', 'sslmode=disable'), true, expected))
  assert.throws(() => target(sample.replace('ep-synthetic-', 'ep-other-'), true, expected))
  assert.throws(() => target(sample.replace('channel_binding=require', 'channel_binding=disable'), true, expected))
  assert.throws(() => target(sample + '&options=unsafe', true, expected))
  assert.throws(() => target(sample, false))
  assert.equal(target('postgresql://cms_ci:disposable@127.0.0.1:5432/cms_ci', false).database, 'cms_ci')
  assertClientTLS({ encrypted: true, authorized: true })
  assert.throws(() => assertClientTLS({ encrypted: true, authorized: false }))
  assert.throws(() => assertClientTLS({ encrypted: false, authorized: true }))
  assert.throws(() => assertClientTLS(undefined))
  console.log('Migration target guard: positive and negative checks PASS')
}

async function main() {
  const mode = process.argv[2]
  if (mode === '--self-test') return selfTest()
  if (!['--disposable', '--hosted-dev'].includes(mode)) throw new Error('Explicit migration mode required')
  const hosted = mode === '--hosted-dev'
  if (hosted && (process.env.GITHUB_REPOSITORY !== 'ajmeireles/thinknew-cms' ||
      process.env.GITHUB_EVENT_NAME !== 'push' ||
      !process.env.GITHUB_REF?.startsWith('refs/tags/cms-dev-release-migration-'))) {
    throw new Error('Protected migration tag required')
  }
  const expected = target(process.env.DATABASE_URL, hosted)
  if (!process.env.PAYLOAD_SECRET || process.env.THINKNEW_ALLOW_DEMO_SEED !== 'false') {
    throw new Error('Migration environment not qualified')
  }
  // Confirm the deployed runtime's pooled connection too, before any schema mutation.
  if (hosted) await inspect(process.env.DATABASE_URL, expected, true)
  await inspect(expected.direct, expected, hosted)
  const before = new Date().toISOString()
  console.log('Pre-migration recovery timestamp (UTC):', before)
  for (const command of ['migrate', 'migrate:status']) {
    const result = spawnSync('pnpm', ['exec', 'payload', command], {
      env: { ...process.env, NODE_ENV: 'production', DATABASE_URL: expected.direct },
      stdio: hosted ? 'ignore' : 'inherit',
      timeout: 120000,
    })
    if (result.status !== 0) throw new Error('Payload migration command failed; inspect hosted state before retrying')
  }
  await inspect(expected.direct, expected, hosted, true)
}

main().catch(() => {
  // Never emit provider URLs, credentials or raw driver/CLI errors to public CI logs.
  console.error('Migration gate failed; inspect target, empty-schema preflight or migration history privately before any retry.')
  process.exitCode = 1
})
