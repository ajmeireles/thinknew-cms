import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  getPayload: vi.fn(),
  createLocalReq: vi.fn(),
  headers: vi.fn(),
  seed: vi.fn(),
  error: vi.fn(),
}))

vi.mock('payload', () => ({
  getPayload: mocks.getPayload,
  createLocalReq: mocks.createLocalReq,
}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('next/headers', () => ({ headers: mocks.headers }))
vi.mock('@/endpoints/seed', () => ({ seed: mocks.seed }))

import { POST } from '@/app/(frontend)/next/seed/route'

describe('demo seed route', () => {
  const user = { id: 1 }
  const req = { user }
  const payload = { auth: mocks.auth, logger: { error: mocks.error } }

  beforeEach(() => {
    vi.resetAllMocks()
    mocks.getPayload.mockResolvedValue(payload)
    mocks.auth.mockResolvedValue({ user })
    mocks.headers.mockResolvedValue(new Headers())
    mocks.createLocalReq.mockResolvedValue(req)
    mocks.seed.mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each([undefined, 'false', 'TRUE', '1'])('denies non-opt-in flag %s before touching Payload', async (flag) => {
    vi.stubEnv('THINKNEW_ALLOW_DEMO_SEED', flag)
    expect((await POST()).status).toBe(403)
    expect(mocks.getPayload).not.toHaveBeenCalled()
    expect(mocks.seed).not.toHaveBeenCalled()
  })

  it('denies unauthenticated callers even when opt-in is enabled', async () => {
    vi.stubEnv('THINKNEW_ALLOW_DEMO_SEED', 'true')
    mocks.auth.mockResolvedValue({ user: null })
    expect((await POST()).status).toBe(403)
    expect(mocks.createLocalReq).not.toHaveBeenCalled()
    expect(mocks.seed).not.toHaveBeenCalled()
  })

  it('allows authenticated callers only when explicitly enabled', async () => {
    vi.stubEnv('THINKNEW_ALLOW_DEMO_SEED', 'true')
    const response = await POST()
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ success: true })
    expect(mocks.createLocalReq).toHaveBeenCalledWith({ user }, payload)
    expect(mocks.seed).toHaveBeenCalledWith({ payload, req })
  })
})
