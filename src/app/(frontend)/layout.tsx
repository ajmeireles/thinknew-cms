import type { Metadata } from 'next'

import { cn } from '@/utilities/ui'
import { GeistMono } from 'geist/font/mono'
import { GeistSans } from 'geist/font/sans'
import React from 'react'

import config from '@payload-config'
import { getPayload } from 'payload'
import Link from 'next/link'
import { navigationForHost } from '@/tenancy/publicPages'
import { Providers } from '@/providers'
import { InitTheme } from '@/providers/Theme/InitTheme'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import { headers } from 'next/headers'

import './globals.css'
import { getServerSideURL } from '@/utilities/getURL'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const host = (await headers()).get('host')
  const payload = await getPayload({ config })
  const nav = await navigationForHost(payload, host)

  return (
    <html className={cn(GeistSans.variable, GeistMono.variable)} lang="en" suppressHydrationWarning>
      <head>
        <InitTheme />
        <link href="/favicon.ico" rel="icon" sizes="32x32" />
        <link href="/favicon.svg" rel="icon" type="image/svg+xml" />
      </head>
      <body>
        <Providers>
          <header className="container py-6">
            <nav aria-label="Header" className="flex gap-4">
              {nav?.header.map((link, index) => <Link key={index} href={link.href}>{link.label}</Link>)}
            </nav>
          </header>
          {children}
          <footer className="container py-8">
            <nav aria-label="Footer" className="flex gap-4">
              {nav?.footer.map((link, index) => <Link key={index} href={link.href}>{link.label}</Link>)}
            </nav>
          </footer>
        </Providers>
      </body>
    </html>
  )
}

export const metadata: Metadata = {
  metadataBase: new URL(getServerSideURL()),
  openGraph: mergeOpenGraph(),
  twitter: {
    card: 'summary_large_image',
    creator: '@payloadcms',
  },
}
