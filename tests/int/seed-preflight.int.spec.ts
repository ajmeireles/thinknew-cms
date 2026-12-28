import type { Payload, PayloadRequest } from 'payload'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { readFile } = vi.hoisted(() => ({ readFile: vi.fn() }))
vi.mock('fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('fs/promises')>()
  return { ...actual, default: { ...actual, readFile }, readFile }
})

import { seed } from '@/endpoints/seed'

describe('seed asset preflight', () => {
  const updateGlobal = vi.fn()
  const deleteMany = vi.fn()
  const deleteVersions = vi.fn()
  const remove = vi.fn()
  const create = vi.fn()
  const payload = {
    logger: { info: vi.fn() },
    updateGlobal,
    db: { deleteMany, deleteVersions },
    delete: remove,
    create,
  } as unknown as Payload
  const req = {} as PayloadRequest

  beforeEach(() => {
    vi.resetAllMocks()
  })

  const expectNoMutation = () => {
    for (const operation of [updateGlobal, deleteMany, deleteVersions, remove, create]) {
      expect(operation).not.toHaveBeenCalled()
    }
  }

  it('does not mutate the database when a seed asset cannot be read', async () => {
    // The other reads return a structurally valid synthetic RIFF header.
    // Actual committed WebP bytes are exercised by seed-assets.int.spec.ts.
    const container = Buffer.alloc(12)
    container.write('RIFF', 0)
    container.writeUInt32LE(4, 4)
    container.write('WEBP', 8)
    readFile.mockImplementation((fileName: string) =>
      fileName.endsWith('image-hero1.webp')
        ? Promise.reject(new Error('missing fixture'))
        : Promise.resolve(container),
    )
    await expect(seed({ payload, req })).rejects.toThrow('missing fixture')
    expectNoMutation()
  })

  it('does not mutate the database when a seed asset is not a WebP', async () => {
    readFile.mockResolvedValue(Buffer.from('invalid image'))
    await expect(seed({ payload, req })).rejects.toThrow(/Invalid WebP seed image/)
    expectNoMutation()
  })

  it('does not mutate the database when the WebP container is truncated', async () => {
    const truncated = Buffer.alloc(12)
    truncated.write('RIFF', 0)
    truncated.writeUInt32LE(100, 4)
    truncated.write('WEBP', 8)
    readFile.mockResolvedValue(truncated)
    await expect(seed({ payload, req })).rejects.toThrow(/Invalid WebP seed image/)
    expectNoMutation()
  })
})
