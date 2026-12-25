// Shows alerts for the shop owner, also while Karoobaat is closed. It does nothing else:
// pages are not stored, so everyone always gets the newest version of the site.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let alert = {}
  try { alert = event.data.json() } catch { /* shown without details */ }
  event.waitUntil(self.registration.showNotification(alert.title || 'Something new in Karoobaat', {
    body: alert.body || '',
    icon: '/icon-192.png',
    badge: '/badge-96.png',
    tag: alert.tag,
    data: { url: alert.url || '/dashboard' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/dashboard', self.location.origin)
  if (url.origin !== self.location.origin) return
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window' })
    const tab = tabs.find((t) => new URL(t.url).pathname.startsWith('/dashboard'))
    if (!tab) return self.clients.openWindow(url.href)
    await tab.focus()
    return tab.navigate(url.href)
  })())
})
