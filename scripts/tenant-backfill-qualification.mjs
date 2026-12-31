import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import pg from 'pg'

const mode = process.argv[2]
if (!['--disposable', '--hosted-dev'].includes(mode)) throw new Error('Explicit backfill mode required')
if (mode === '--hosted-dev' && process.env.CMS_DEV_TENANT_BACKFILL_APPROVED !== 'true') {
  throw new Error('Explicit hosted tenant backfill approval required')
}
const name = process.env.TENANT_BACKFILL_NAME
const adminEmail = process.env.TENANT_BACKFILL_ADMIN_EMAIL
if (!name || !adminEmail) throw new Error('Tenant name and administrator email are required')

const url = new URL(process.env.DATABASE_URL || '')
if (mode === '--disposable' && (url.hostname !== '127.0.0.1' || url.pathname !== '/tenant_ci')) {
  throw new Error('Not the disposable tenant CI database')
}
if (mode === '--hosted-dev' && !url.hostname.endsWith('.neon.tech')) {
  throw new Error('Not the approved DEV PostgreSQL target')
}

const stableObjectId = (id) => {
  const h = createHash('sha256').update(String(id)).digest('hex')
  return h.slice(0, 8) + '-0000-4000-8000-' + h.slice(8, 20)
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 })
await client.connect()
try {
  await client.query('BEGIN')
  const existing = await client.query('SELECT id FROM tenants WHERE name = $1 FOR UPDATE', [name])
  if (existing.rowCount > 1) throw new Error('Ambiguous tenant name')
  const tenantId = existing.rowCount ? existing.rows[0].id : (await client.query('INSERT INTO tenants (name) VALUES ($1) RETURNING id', [name])).rows[0].id

  const admin = await client.query('SELECT id, role FROM users WHERE email = $1 FOR UPDATE', [adminEmail])
  if (admin.rowCount !== 1) throw new Error('Administrator identity must resolve to exactly one user')
  const adminId = admin.rows[0].id

  const collections = ['pages', 'posts', 'categories', 'redirects', 'search']
  for (const table of collections) {
    const conflict = await client.query(`SELECT count(*)::int AS count FROM "${table}" WHERE tenant_id IS NOT NULL AND tenant_id <> $1`, [tenantId])
    if (conflict.rows[0].count) throw new Error('Existing ownership conflict in ' + table)
  }
  for (const table of collections) await client.query(`UPDATE "${table}" SET tenant_id = $1 WHERE tenant_id IS NULL`, [tenantId])
  await client.query('UPDATE "_pages_v" v SET version_tenant_id = p.tenant_id FROM pages p WHERE v.parent_id = p.id AND v.version_tenant_id IS NULL')
  await client.query('UPDATE "_posts_v" v SET version_tenant_id = p.tenant_id FROM posts p WHERE v.parent_id = p.id AND v.version_tenant_id IS NULL')

  const media = await client.query('SELECT id, tenant_id, prefix FROM media FOR UPDATE')
  for (const row of media.rows) {
    if (row.tenant_id !== null && row.tenant_id !== tenantId) throw new Error('Existing media ownership conflict')
    const prefix = 'tenant-media/' + tenantId + '/' + stableObjectId(row.id)
    if (row.prefix && !row.prefix.startsWith('tenant-media/' + tenantId + '/')) throw new Error('Existing media prefix conflict for ' + row.id)
    await client.query('UPDATE media SET tenant_id = $1, prefix = $2 WHERE id = $3', [tenantId, row.prefix || prefix, row.id])
  }

  await client.query("UPDATE users SET role = 'platform' WHERE id = $1", [adminId])
  const membership = await client.query('SELECT 1 FROM users_tenants WHERE _parent_id = $1 AND tenant_id = $2', [adminId, tenantId])
  if (!membership.rowCount) {
    await client.query('INSERT INTO users_tenants (_order, _parent_id, id, tenant_id) VALUES (0, $1, $2, $3)', [adminId, stableObjectId('membership-' + adminId + '-' + tenantId), tenantId])
  }
  await client.query('COMMIT')
  console.log('PASS tenant backfill idempotency and ownership checks')
} catch (error) {
  await client.query('ROLLBACK')
  throw error
} finally {
  await client.end()
}
