import { readFile } from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { readSeedImage, type SeedImage } from '@/endpoints/seed'

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const seedSourcePath = path.join(repositoryRoot, 'src/endpoints/seed/index.ts')

const seedImages = ['image-post1.webp', 'image-post2.webp', 'image-post3.webp', 'image-hero1.webp']

const isWebp = (data: Buffer): boolean =>
  data.subarray(0, 4).toString('ascii') === 'RIFF' &&
  data.subarray(8, 12).toString('ascii') === 'WEBP'

describe('seed images', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each(seedImages)('ships the committed asset %s', async (fileName) => {
    const data = await readFile(path.join(repositoryRoot, 'src/endpoints/seed', fileName))

    expect(data.byteLength).toBeGreaterThan(0)
    expect(isWebp(data)).toBe(true)
  })

  it('builds a Payload file from the local asset without network access', async () => {
    vi.stubGlobal('fetch', () => {
      throw new Error('seeding must not use the network')
    })

    const file = await readSeedImage('image-post1.webp')
    expect(file.name).toBe('image-post1.webp')
    expect(file.mimetype).toBe('image/webp')
    expect(Buffer.isBuffer(file.data)).toBe(true)
    expect(file.size).toBe(file.data.byteLength)
    expect(isWebp(file.data)).toBe(true)
  })

  it('does not reference the remote template media', async () => {
    const source = await readFile(seedSourcePath, 'utf8')
    expect(source).not.toContain('raw.githubusercontent.com')
    expect(source).not.toContain("credentials: 'include'")
  })

  it('rejects file names outside the seed allowlist', async () => {
    const read = (fileName: string) => readSeedImage(fileName as SeedImage)

    await expect(read('../../../package.json')).rejects.toThrow(/Unknown seed image/)
    await expect(read('image-post9.webp')).rejects.toThrow(/Unknown seed image/)
  })
})
