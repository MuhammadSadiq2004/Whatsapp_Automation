const dev = process.env.NODE_ENV !== 'production'
// The address is built into the pages. Without it, a public site would look for the backend on the visitor's own computer.
if (process.env.VERCEL && !/^https:\/\/.+\/api$/.test(process.env.NEXT_PUBLIC_API_URL || '')) {
  throw new Error('Set NEXT_PUBLIC_API_URL to the backend address, starting with https:// and ending in /api, then deploy again')
}
const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').origin

// What a page may load and talk to. Even if someone got a script into a page,
// it could not send anything to another server.
const contentSecurityPolicy = [
  "default-src 'self'",
  // Next.js puts small scripts in the page itself; the dev server also needs eval
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  // Product pictures come from the shops' own websites
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  `connect-src 'self' ${apiOrigin}${dev ? ' ws:' : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: contentSecurityPolicy },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ...(dev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]),
      ],
    },
  ],
}

module.exports = nextConfig
