'use client'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import React from 'react'

import { useTheme } from '..'
import { themeIsValid } from '../types'

export const ThemeSelector: React.FC = () => {
  const { preference, setTheme } = useTheme()

  const onThemeChange = (themeToSet: string) => {
    if (themeToSet === 'auto') {
      setTheme(null)
    } else if (themeIsValid(themeToSet)) {
      setTheme(themeToSet)
    }
  }

  return (
    <Select onValueChange={onThemeChange} value={preference ?? ''}>
      <SelectTrigger
        aria-label="Select a theme"
        className="w-auto bg-transparent gap-2 pl-0 md:pl-3 border-none"
      >
        <SelectValue placeholder="Theme" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="auto">Auto</SelectItem>
        <SelectItem value="light">Light</SelectItem>
        <SelectItem value="dark">Dark</SelectItem>
      </SelectContent>
    </Select>
  )
}
