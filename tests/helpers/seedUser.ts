import { randomBytes, randomUUID } from 'node:crypto'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'

export const testUser = {
  email: `e2e-${randomUUID()}@example.com`,
  password: randomBytes(32).toString('hex'),
}

let createdUserID: number | undefined

/** Seeds an isolated test user for disposable E2E databases only. */
export async function seedTestUser(): Promise<void> {
  const payload = await getPayload({ config })
  const user = await payload.create({
    collection: 'users',
    data: { ...testUser, role: 'editor' },
    overrideAccess: true,
  })
  createdUserID = user.id
}

/** Cleans up only the user created by this test worker. */
export async function cleanupTestUser(): Promise<void> {
  if (createdUserID === undefined) return
  const payload = await getPayload({ config })
  await payload.delete({
    collection: 'users',
    id: createdUserID,
    overrideAccess: true,
  })
  createdUserID = undefined
}
