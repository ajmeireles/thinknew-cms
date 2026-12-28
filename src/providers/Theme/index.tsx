'use client'

import React, { createContext, useCallback, use, useEffect, useSyncExternalStore } from 'react'

import type { Theme, ThemeContextType } from './types'

import { defaultTheme, getImplicitPreference, themeLocalStorageKey } from './shared'
import { themeIsValid } from './types'

const initialContext: ThemeContextType = {
  setTheme: () => null,
  theme: undefined,
}

const ThemeContext = createContext(initialContext)
const themeChangeEvent = 'payload-theme-change'

type ThemeSnapshot = Theme | 'auto-light' | 'auto-dark' | undefined

const getServerSnapshot = (): ThemeSnapshot => undefined

const getSnapshot = (): ThemeSnapshot => {
  const preference = window.localStorage.getItem(themeLocalStorageKey)
  if (themeIsValid(preference)) return preference

  return (getImplicitPreference() ?? defaultTheme) === 'dark' ? 'auto-dark' : 'auto-light'
}

const subscribe = (onChange: () => void) => {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  window.addEventListener(themeChangeEvent, onChange)
  window.addEventListener('storage', onChange)
  media.addEventListener('change', onChange)

  return () => {
    window.removeEventListener(themeChangeEvent, onChange)
    window.removeEventListener('storage', onChange)
    media.removeEventListener('change', onChange)
  }
}

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const preference = snapshot === 'auto-dark' || snapshot === 'auto-light' ? 'auto' : snapshot
  const theme = snapshot === 'auto-dark' ? 'dark' : snapshot === 'auto-light' ? 'light' : snapshot

  const setTheme = useCallback((themeToSet: Theme | null) => {
    if (themeToSet === null) {
      window.localStorage.removeItem(themeLocalStorageKey)
    } else {
      window.localStorage.setItem(themeLocalStorageKey, themeToSet)
    }

    window.dispatchEvent(new Event(themeChangeEvent))
  }, [])

  useEffect(() => {
    if (theme) document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  return <ThemeContext value={{ setTheme, theme, preference }}>{children}</ThemeContext>
}

export const useTheme = (): ThemeContextType => use(ThemeContext)
