import React, { useEffect } from 'react'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Header } from '@/payload-types'

import { HeaderClient } from '@/Header/Component.client'
import { HeaderThemeProvider, useHeaderTheme } from '@/providers/HeaderTheme'

vi.mock('next/navigation', () => ({
  usePathname: () => '/test',
}))

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode
    href: string
  }) =>
    React.createElement(
      'a',
      { href },
      children,
    ),
}))

const headerData: Header = { id: 1, navItems: [] }

const HeaderHarness = () => {
  const { setHeaderTheme } = useHeaderTheme()

  useEffect(() => {
    setHeaderTheme(null)
  }, [setHeaderTheme])

  return React.createElement(
    React.Fragment,
    null,
    React.createElement(
      'button',
      { type: 'button', onClick: () => setHeaderTheme('dark') },
      'Set dark',
    ),
    React.createElement(
      'button',
      { type: 'button', onClick: () => setHeaderTheme(null) },
      'Reset',
    ),
    React.createElement(
      'button',
      { type: 'button', onClick: () => setHeaderTheme('light') },
      'Set light',
    ),
    React.createElement(HeaderClient, { data: headerData }),
  )
}

describe('HeaderTheme', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme')
  })

  afterEach(() => {
    cleanup()
  })

  it('retains the last non-null header theme when context resets to null', async () => {
    const { container, getByRole } = render(
      React.createElement(
        HeaderThemeProvider,
        null,
        React.createElement(HeaderHarness),
      ),
    )

    const header = container.querySelector('header')
    expect(header).not.toBeNull()
    expect(header?.hasAttribute('data-theme')).toBe(false)

    fireEvent.click(getByRole('button', { name: 'Set dark' }))
    await waitFor(() => {
      expect(header?.getAttribute('data-theme')).toBe('dark')
    })

    fireEvent.click(getByRole('button', { name: 'Reset' }))
    await waitFor(() => {
      expect(header?.getAttribute('data-theme')).toBe('dark')
    })

    fireEvent.click(getByRole('button', { name: 'Set light' }))
    await waitFor(() => {
      expect(header?.getAttribute('data-theme')).toBe('light')
    })
  })
})
