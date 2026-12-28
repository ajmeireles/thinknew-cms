import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { test, expect, Page } from '@playwright/test'
import { login } from '../helpers/login'
import { seedTestUser, cleanupTestUser, testUser } from '../helpers/seedUser'

test.describe('Admin Panel', () => {
  let page: Page

  test.beforeAll(async ({ browser }) => {
    await seedTestUser()

    const context = await browser.newContext()
    page = await context.newPage()

    await login({ page, user: testUser })
  })

  test.afterAll(async () => {
    await cleanupTestUser()
  })

  test('can navigate to dashboard', async () => {
    await page.goto('http://localhost:3000/admin')
    await expect(page).toHaveURL('http://localhost:3000/admin')
    const dashboardArtifact = page.locator('span[title="Dashboard"]').first()
    await expect(dashboardArtifact).toBeVisible()
  })

  test('can navigate to list view', async () => {
    await page.goto('http://localhost:3000/admin/collections/users')
    await expect(page).toHaveURL('http://localhost:3000/admin/collections/users')
    const listViewArtifact = page.locator('h1', { hasText: 'Users' }).first()
    await expect(listViewArtifact).toBeVisible()
  })

  test('can navigate to edit view', async () => {
    await page.goto('http://localhost:3000/admin/collections/pages/create')
    await expect(page).toHaveURL(/\/admin\/collections\/pages\/[a-zA-Z0-9-_]+/)
    const editViewArtifact = page.locator('input[name="title"]')
    await expect(editViewArtifact).toBeVisible()
  })
  test('editorial lifecycle through authenticated REST and public frontend', async ({ browser }) => {
    const base = 'http://localhost:3000'
    const slug = 'editorial-' + randomUUID()
    const marker = 'Published ' + slug
    const anonymous = await browser.newContext()
    let id: number | undefined
    const independent = spawn(process.execPath, ['examples/independent-frontend/server.mjs'], {
      env: { ...process.env, THINKNEW_CONTENT_URL: base },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    try {
      await expect.poll(async () => {
        try { return (await fetch('http://127.0.0.1:3300')).status } catch { return 0 }
      }).toBe(200)
      const independentPage = await anonymous.newPage()
      await independentPage.goto('http://127.0.0.1:3300')
      await page.goto(base + '/admin')
      await expect(page.getByRole('button', { name: 'Seed your database' })).toHaveCount(0)
      expect((await page.request.post(base + '/next/seed')).status()).toBe(403)

      const created = await page.request.post(base + '/api/pages?draft=true', {
        data: { title: 'Initial ' + slug, slug, _status: 'draft', hero: { type: 'none' } },
      })
      expect(created.ok(), await created.text()).toBe(true)
      id = (await created.json()).doc.id
      expect(id).toBeDefined()

      await independentPage.reload()
      await expect(independentPage.getByText(slug, { exact: false })).toHaveCount(0)
      const publicPage = await anonymous.newPage()
      expect((await publicPage.goto(base + '/' + slug))?.status()).toBe(404)

      const layout = [{
        blockType: 'content',
        columns: [{
          size: 'full',
          richText: { root: {
            type: 'root', version: 1, direction: null, format: '', indent: 0,
            children: [{
              type: 'paragraph', version: 1, direction: null, format: '', indent: 0,
              children: [{ type: 'text', version: 1, text: marker, detail: 0, format: 0, mode: 'normal', style: '' }],
            }],
          } },
        }],
      }]
      const edited = await page.request.patch(base + '/api/pages/' + id + '?draft=true', {
        data: { title: marker, layout, _status: 'draft' },
      })
      expect(edited.ok(), await edited.text()).toBe(true)
      expect((await publicPage.reload())?.status()).toBe(404)

      await independentPage.reload()
      await expect(independentPage.getByText(slug, { exact: false })).toHaveCount(0)

      const published = await page.request.patch(base + '/api/pages/' + id, {
        data: { title: marker, layout, _status: 'published' },
      })
      expect(published.ok(), await published.text()).toBe(true)
      await publicPage.reload()
      await expect(publicPage.getByText(marker, { exact: true })).toBeVisible()
      await independentPage.reload()
      await expect(independentPage.getByText(marker, { exact: false })).toBeVisible()
    } finally {
      try {
        if (id !== undefined) {
          const deleted = await page.request.delete(base + '/api/pages/' + id)
          expect(deleted.ok(), await deleted.text()).toBe(true)
        }
      } finally {
        if (independent.exitCode === null && independent.signalCode === null) {
          const exited = once(independent, 'exit')
          independent.kill()
          await exited
        }
        await anonymous.close()
      }
    }
  })
})
