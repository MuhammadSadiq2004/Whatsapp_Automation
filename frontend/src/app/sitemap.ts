import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/seo'
import { TOPICS } from '@/lib/topics'

// Every page that should be found in a search. Add new public pages here.
const PATHS = ['', '/features', '/pricing', '/help', '/about', ...TOPICS.map((t) => `/whatsapp-bot/${t.slug}`), '/privacy', '/signup', '/login']

export default function sitemap(): MetadataRoute.Sitemap {
  return PATHS.map((path) => ({ url: SITE_URL + path }))
}
