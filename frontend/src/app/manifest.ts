import type { MetadataRoute } from 'next'

// Lets people add Karoobaat to their Home Screen. An iPhone needs that for alerts.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Karoobaat',
    short_name: 'Karoobaat',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#0b3d2b',
    theme_color: '#0b3d2b',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
