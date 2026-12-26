import type { Metadata } from 'next'

/** The site's public address. Set NEXT_PUBLIC_SITE_URL when it gets its own domain, and every link for search engines follows. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://karoobaat.vercel.app').replace(/\/+$/, '')

const IMAGE = { url: '/share.png', width: 1200, height: 630, alt: 'Karoobaat: turn WhatsApp chats into orders' }

/** Title, description and address of a public page, for search results and shared links. */
export function pageMeta(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', siteName: 'Karoobaat', locale: 'en_PK', url: path, title, description, images: [IMAGE] },
    twitter: { card: 'summary_large_image', title, description, images: [IMAGE] },
  }
}

/** For pages that are only useful to someone who is logged in or came from an email. */
export const NOT_IN_SEARCH: Metadata['robots'] = { index: false, follow: false }
