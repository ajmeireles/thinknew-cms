import { test, expect } from '@playwright/test'

const hydrationMismatchPattern =
  /hydration|did not match|server rendered html|server rendered/i

test.describe('Frontend Header', () => {
  test('can load homepage', async ({ page }) => {
    await page.goto('http://localhost:3000')
    await expect(page).toHaveTitle(/Payload Website Template/)
    const heading = page.locator('h1').first()
    await expect(heading).toHaveText('Payload Website Template')
  })

  for (const theme of ['light', 'dark'] as const) {
    for (const route of [
      { path: '/posts/digital-horizons', headerTheme: 'dark' },
      { path: '/posts', headerTheme: 'light' },
    ]) {
      test(`cold-load ${theme} preference on ${route.path}`, async ({
        page,
        request,
      }) => {
        const hydrationMessages: string[] = []

        page.on('console', (message) => {
          if (hydrationMismatchPattern.test(message.text())) {
            hydrationMessages.push(message.text())
          }
        })
        page.on('pageerror', (error) => {
          if (hydrationMismatchPattern.test(error.message)) {
            hydrationMessages.push(error.message)
          }
        })

        await page.addInitScript((savedTheme) => {
          window.localStorage.setItem('payload-theme', savedTheme)
        }, theme)

        const response = await request.get(`http://localhost:3000${route.path}`)
        expect(response.ok()).toBe(true)

        const serverHtml = await response.text()
        const serverHeader = serverHtml.match(/<header\b[^>]*>/i)?.[0]
        expect(serverHeader).toBeDefined()
        expect(serverHeader).not.toContain('data-theme')

        await page.goto(`http://localhost:3000${route.path}`)

        await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
        await expect(page.locator('header').first()).toHaveAttribute(
          'data-theme',
          route.headerTheme,
        )
        expect(hydrationMessages).toEqual([])
      })
    }
  }

  test('navigates between dark post and light posts pages', async ({ page }) => {
    await page.goto('http://localhost:3000/posts/digital-horizons')
    await expect(page.locator('header').first()).toHaveAttribute('data-theme', 'dark')

    await page.evaluate(() => {
      document.documentElement.dataset.navigationMarker = 'unchanged'
    })

    await page.getByRole('link', { name: 'Posts', exact: true }).click()
    await expect(page).toHaveURL('http://localhost:3000/posts')
    await expect(page.locator('header').first()).toHaveAttribute('data-theme', 'light')
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.navigationMarker))
      .toBe('unchanged')

    await page.evaluate(() => {
      document.documentElement.dataset.navigationMarker = 'unchanged'
    })
    await page
      .getByRole('link', { name: 'Digital Horizons: A Glimpse into Tomorrow', exact: true })
      .click()
    await expect(page).toHaveURL('http://localhost:3000/posts/digital-horizons')
    await expect(page.locator('header').first()).toHaveAttribute('data-theme', 'dark')
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.navigationMarker))
      .toBe('unchanged')
  })
})

test.describe('Site theme preference', () => {
  test('persists explicit selection and restores automatic preference', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('http://localhost:3000/posts')
    const selector = page.getByRole('combobox', { name: 'Select a theme' })
    const root = page.locator('html')

    await expect(selector).toHaveText('Auto')
    await expect(root).toHaveAttribute('data-theme', 'light')

    await selector.click()
    await page.getByRole('option', { name: 'Dark', exact: true }).click()
    await expect(selector).toHaveText('Dark')
    await expect(root).toHaveAttribute('data-theme', 'dark')
    expect(await page.evaluate(() => localStorage.getItem('payload-theme'))).toBe('dark')

    await page.reload()
    await expect(selector).toHaveText('Dark')
    await expect(root).toHaveAttribute('data-theme', 'dark')

    await selector.click()
    await page.getByRole('option', { name: 'Light', exact: true }).click()
    await expect(selector).toHaveText('Light')
    await expect(root).toHaveAttribute('data-theme', 'light')
    expect(await page.evaluate(() => localStorage.getItem('payload-theme'))).toBe('light')

    await selector.click()
    await page.getByRole('option', { name: 'Auto', exact: true }).click()
    await expect(selector).toHaveText('Auto')
    expect(await page.evaluate(() => localStorage.getItem('payload-theme'))).toBeNull()

    await page.emulateMedia({ colorScheme: 'dark' })
    await expect(root).toHaveAttribute('data-theme', 'dark')
    await page.reload()
    await expect(selector).toHaveText('Auto')
    await expect(root).toHaveAttribute('data-theme', 'dark')
  })
})

test.describe('Clickable post cards', () => {
  const title = 'Digital Horizons: A Glimpse into Tomorrow'
  const destination = 'http://localhost:3000/posts/digital-horizons'

  test('clicking the card description navigates to the post', async ({ page }) => {
    await page.goto('http://localhost:3000/posts')
    await expect(page.locator('header').first()).toHaveAttribute('data-theme', 'light')
    const card = page.getByRole('article').filter({
      has: page.getByRole('link', { name: title, exact: true }),
    })
    await expect(card).toHaveCount(1)
    const description = card.locator('p').first()
    await expect(description).toBeVisible()
    await description.click()
    await expect(page).toHaveURL(destination)
  })

  test('modifier-click on the title preserves native new-tab navigation', async ({ page }) => {
    await page.goto('http://localhost:3000/posts')
    const link = page.getByRole('link', { name: title, exact: true })
    await expect(page.locator('header').first()).toHaveAttribute('data-theme', 'light')
    const [popup] = await Promise.all([
      page.context().waitForEvent('page'),
      link.click({ modifiers: ['ControlOrMeta'] }),
    ])
    try {
      await expect(popup).toHaveURL(destination)
      await expect(page).toHaveURL('http://localhost:3000/posts')
    } finally {
      await popup.close()
    }
  })
})


test('post fill image has a positioned parent', async ({ page }) => {
  await page.goto('http://localhost:3000/posts/digital-horizons')
  const image = page.locator('img[data-nimg="fill"][src*="image-post1.webp"]').first()
  await expect(image).toBeVisible()
  await expect.poll(() => image.evaluate((element) => {
    const parent = element.parentElement
    return parent ? getComputedStyle(parent).position : 'missing'
  })).toMatch(/^(absolute|fixed|relative)$/)
})

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`post hero image covers its hero at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('http://localhost:3000/posts/digital-horizons')
    const image = page.locator('img[data-nimg="fill"][src*="image-post1.webp"]').first()
    await expect(image).toBeVisible()
    await expect.poll(() => image.evaluate((element) => {
      const hero = element.closest('.relative.flex.items-end')
      if (!hero) return false
      const bounds = hero.getBoundingClientRect()
      const actual = element.getBoundingClientRect()
      return bounds.height >= window.innerHeight * 0.8 - 1 &&
        bounds.width > 0 &&
        Math.abs(actual.x - bounds.x) <= 1 &&
        Math.abs(actual.y - bounds.y) <= 1 &&
        Math.abs(actual.width - bounds.width) <= 1 &&
        Math.abs(actual.height - bounds.height) <= 1 &&
        getComputedStyle(element).objectFit === 'cover'
    })).toBe(true)
  })
}
