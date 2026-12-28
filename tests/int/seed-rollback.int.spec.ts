import { createLocalReq, getPayload } from 'payload'
import config from '@/payload.config'
import { seed } from '@/endpoints/seed'
import { describe, expect, it, vi } from 'vitest'

describe('seed database rollback', () => {
  it('preserves existing header navigation when collection cleanup fails', async () => {
    const payload = await getPayload({ config })
    const original = await payload.findGlobal({ slug: 'header', depth: 0 })
    const sentinel = [{ link: { type: 'custom' as const, label: 'Rollback fixture', url: '/rollback-fixture' } }]
    const stop = new Error('injected collection cleanup failure')

    await payload.updateGlobal({
      slug: 'header',
      data: { navItems: sentinel },
      context: { disableRevalidate: true },
    })

    const before = await payload.findGlobal({ slug: 'header', depth: 0 })
    expect(before.navItems?.map((item) => item.link.label)).toEqual(['Rollback fixture'])

    const failure = vi.spyOn(payload.db, 'deleteMany').mockRejectedValue(stop)
    try {
      const req = await createLocalReq({}, payload)
      await expect(seed({ payload, req })).rejects.toThrow(stop.message)
      expect(failure).toHaveBeenCalled()
      const header = await payload.findGlobal({ slug: 'header', depth: 0 })
      expect(header.navItems?.map((item) => item.link.label)).toEqual(['Rollback fixture'])
    } finally {
      failure.mockRestore()
      await payload.updateGlobal({
        slug: 'header',
        data: { navItems: original.navItems },
        context: { disableRevalidate: true },
      })
    }
  })
})
