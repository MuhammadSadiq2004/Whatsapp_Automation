import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/seo'

// The dashboard is not blocked here: its pages say themselves that they don't belong in search results,
// and a search engine has to open them to see that.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/' }, sitemap: `${SITE_URL}/sitemap.xml` }
}
