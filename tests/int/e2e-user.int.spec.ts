import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  delete: vi.fn(),
  getPayload: vi.fn(),
}))

vi.mock('payload', () => ({ getPayload: mocks.getPayload }))
vi.mock('../../src/payload.config.js', () => ({ default: {} }))

import { cleanupTestUser, seedTestUser, testUser } from '../helpers/seedUser'

describe('E2E test identity', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.getPayload.mockResolvedValue(mocks)
    mocks.create.mockResolvedValue({ id: 42 })
  })

  it('creates an isolated identity without deleting existing users first', async () => {
    await seedTestUser()
    expect(testUser.email).not.toBe('dev@payloadcms.com')
    expect(testUser.password.length).toBeGreaterThanOrEqual(24)
    expect(mocks.delete).not.toHaveBeenCalled()
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
      collection: 'users',
      data: testUser,
    }))
    await cleanupTestUser()
    expect(mocks.delete).toHaveBeenCalledWith(expect.objectContaining({
      collection: 'users',
      id: 42,
    }))
  })
})
