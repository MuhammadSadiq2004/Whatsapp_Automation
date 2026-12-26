import '../index.css'
import { SITE_URL } from '@/lib/seo'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { Archivo } from 'next/font/google'

// One family for everything: normal width for reading, wider for headings (see .display)
const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-sans', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Google Search Console and Bing check these to see that the site is ours
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION, other: process.env.BING_SITE_VERIFICATION ? { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } : undefined },
  title: {
    default: 'Karoobaat',
    template: '%s | Karoobaat',
  },
  description: 'Answers product questions on WhatsApp, takes orders, and hands the chat to you when a customer needs a person.',
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#0b3d2b' },
    { media: '(prefers-color-scheme: dark)', color: '#092b1f' },
  ],
}

// Applies the saved theme (or the computer's setting) before the page paints,
// so there is no flash of the wrong theme.
const themeScript = `(function(){try{var t=localStorage.getItem('theme');var d=t==='dark'||((!t||t==='system')&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d)}catch(e){}})()`

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
