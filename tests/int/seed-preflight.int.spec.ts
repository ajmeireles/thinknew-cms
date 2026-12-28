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

describe('seed category creation barrier', () => {
  it('does not start posts until every category creation has completed', async () => {
    const container = Buffer.alloc(12)
    container.write('RIFF', 0)
    container.writeUInt32LE(4, 4)
    container.write('WEBP', 8)
    readFile.mockResolvedValue(container)

    let releaseCategories!: () => void
    const barrier = new Promise<void>((resolve) => { releaseCategories = resolve })
    let completed = 0
    const stop = new Error('stop at first post')
    const create = vi.fn(async ({ collection }: { collection: string }) => {
      if (collection === 'categories') {
        await barrier
        completed++
      }
      if (collection === 'posts') {
        expect(completed).toBe(6)
        throw stop
      }
      return { id: 1 }
    })
    const payload = {
      logger: { info: vi.fn() },
      updateGlobal: vi.fn(),
      db: { deleteMany: vi.fn(), deleteVersions: vi.fn() },
      collections: Object.fromEntries(
        ['categories', 'media', 'pages', 'posts', 'forms', 'form-submissions', 'search'].map(
          (name) => [name, { config: {} }],
        ),
      ),
      delete: vi.fn(),
      create,
    } as unknown as Payload

    const result = seed({ payload, req: {} as PayloadRequest }).catch((error: unknown) => error)
    try {
      await vi.waitFor(() => {
        expect(create.mock.calls.filter(([arg]) => arg.collection === 'categories')).toHaveLength(6)
      })
      expect(create.mock.calls.some(([arg]) => arg.collection === 'posts')).toBe(false)
    } finally {
      releaseCategories()
      await result
    }
    expect(await result).toBe(stop)
  })
})

describe('seed collection deletion barrier', () => {
  it('does not overlap destructive collection deletions', async () => {
    const container = Buffer.alloc(12)
    container.write('RIFF', 0)
    container.writeUInt32LE(4, 4)
    container.write('WEBP', 8)
    readFile.mockResolvedValue(container)
    let active = 0
    let peak = 0
    const stop = new Error('stop after collection cleanup')
    const deleteMany = vi.fn(async () => {
      active++
      peak = Math.max(peak, active)
      await Promise.resolve()
      active--
    })
    const payload = {
      logger: { info: vi.fn() },
      updateGlobal: vi.fn(),
      db: { deleteMany, deleteVersions: vi.fn() },
      collections: Object.fromEntries(
        ['categories', 'media', 'pages', 'posts', 'forms', 'form-submissions', 'search'].map(
          (name) => [name, { config: {} }],
        ),
      ),
      delete: vi.fn().mockRejectedValue(stop),
    } as unknown as Payload
    await expect(seed({ payload, req: {} as PayloadRequest })).rejects.toBe(stop)
    expect(deleteMany).toHaveBeenCalledTimes(7)
    expect(peak).toBe(1)
  })
})
