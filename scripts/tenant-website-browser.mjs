import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import http from 'node:http'
import { chromium, expect } from '@playwright/test'

const fixtures = JSON.parse(await readFile(process.env.TENANT_HTTP_FIXTURE, 'utf8'))
const base = 'http://127.0.0.1:3000'
const published = new Map(fixtures.map(item => [item.label, 'HTTP page ' + item.label]))
const publicPage = label => new Promise((resolve, reject) => {
  const request = http.get(base + '/http-shared', { headers: { Host: label.toLowerCase() + '.example.invalid' } }, response => {
    const chunks = []
    response.on('data', chunk => chunks.push(chunk))
    response.on('end', () => resolve({ status: response.statusCode, text: Buffer.concat(chunks).toString('utf8') }))
  })
  request.setTimeout(30000, () => request.destroy(new Error('Public Page HTTP timeout')))
  request.on('error', reject)
})
const checkPublic = async label => {
  const response = await publicPage(label)
  assert.equal(response.status, 200, 'published Page HTTP status')
  assert.ok(response.text.includes(published.get(label)), 'published title missing for tenant ' + label)
  assert.ok(!response.text.includes(published.get(label === 'A' ? 'B' : 'A')), 'foreign title exposed for tenant ' + label)
  assert.ok(response.text.includes('CTA body ' + label), 'CTA body missing for tenant ' + label)
  assert.ok(response.text.includes('href="/posts/http-article"'), 'relationship link missing for tenant ' + label)
  return response.text
}
const browser = await chromium.launch({ headless: true })
let stage = 'browser launch'
try {
  for (const item of fixtures) {
    const other = fixtures.find(f => f.label !== item.label)
    const context = await browser.newContext()
    context.setDefaultTimeout(45000)
    context.setDefaultNavigationTimeout(120000)
    try {
      const page = await context.newPage()
      stage = 'native browser login tenant ' + item.label
      await page.goto(base + '/admin/login')
      await page.locator('#field-email').fill(item.email)
      await page.locator('#field-password').fill(item.password)
      await page.locator('button[type="submit"]').click()
      await page.waitForURL(url => url.pathname === '/admin', { timeout: 120000 })
      await expect(page.locator('span[title="Dashboard"]').first()).toBeVisible({ timeout: 60000 })
      console.log('PASS browser native login tenant ' + item.label)
      stage = 'native Pages list tenant ' + item.label
      await page.goto(base + '/admin/collections/pages')
      await expect(page.getByText(published.get(item.label), { exact: true }).first()).toBeVisible()
      await expect(page.getByText(published.get(other.label), { exact: true })).toHaveCount(0)
      stage = 'foreign document view tenant ' + item.label
      const foreign = await page.goto(base + '/admin/collections/pages/' + other.page)
      assert.ok(foreign && foreign.status() < 500, 'foreign Admin view produced server error')
      await expect(page.locator('input[name="title"]')).toHaveCount(0)
      await expect(page.getByText(published.get(other.label), { exact: true })).toHaveCount(0)
      const foreignREST = await page.request.get(base + '/api/pages/' + other.page + '?draft=true&depth=0')
      assert.ok([403, 404].includes(foreignREST.status()), 'foreign Page REST denial')
      console.log('PASS browser scoped list and denied foreign edit view tenant ' + item.label)
      stage = 'own edit/autosave tenant ' + item.label
      await page.goto(base + '/admin/collections/pages/' + item.page)
      const title = page.locator('input[name="title"]')
      const publish = page.locator('#action-save')
      await expect(title).toHaveValue(published.get(item.label))
      await expect(title).toBeEditable()
      await expect(publish).toBeVisible()
      const newTitle = 'Browser published ' + item.label
      await title.fill(newTitle)
      // Native autosave is enabled in the Website template. Verify the draft via
      // the browser's authenticated REST cookie; do not write via API.
      const readOwn = async draft => {
        const response = await page.request.get(base + '/api/pages/' + item.page + '?draft=' + draft + '&depth=0')
        return response.ok() ? response.json() : null
      }
      await expect.poll(async () => (await readOwn(true))?.title, { timeout: 60000 }).toBe(newTitle)
      assert.equal((await readOwn(false))?.title, published.get(item.label), 'autosave must not publish')
      assert.ok(!(await checkPublic(item.label)).includes(newTitle), 'draft exposed publicly')
      await checkPublic(other.label)
      console.log('PASS browser native autosave and unpublished isolation tenant ' + item.label)
      stage = 'native publish tenant ' + item.label
      await expect(publish).toBeEnabled({ timeout: 60000 })
      await publish.click()
      await expect.poll(async () => (await readOwn(false))?.title, { timeout: 60000 }).toBe(newTitle)
      published.set(item.label, newTitle)
      await checkPublic(item.label)
      await checkPublic(other.label)
      await page.reload()
      await expect(title).toHaveValue(newTitle, { timeout: 60000 })
      console.log('PASS browser native publish and reload with isolated public result tenant ' + item.label)
    } finally {
      await context.close()
    }
  }
  console.log('PASS W15 real Chromium UI login, isolated list/edit view, native autosave and publish, bilateral public readback')
} catch (error) {
  // Avoid disclosing even disposable fixture passwords in browser diagnostics.
  let message = String(error?.message ?? error)
  for (const item of fixtures) message = message.replaceAll(item.password, '[redacted]')
  console.error('Browser qualification failed at ' + stage + ': ' + message.slice(0, 6000))
  process.exitCode = 1
} finally {
  await browser.close()
}
