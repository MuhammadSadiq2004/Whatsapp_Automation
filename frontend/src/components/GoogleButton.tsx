'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

/** "Continue with Google". Shows nothing unless the backend says Google sign-in is switched on. */
export default function GoogleButton() {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    fetch(`${API}/auth-options`).then((r) => r.json()).then((options) => setUrl(options.google)).catch(() => {})
  }, [])

  if (!url) return null

  const start = () => {
    // Proves on the way back that this browser asked, so a link can't log you into someone else's account
    sessionStorage.setItem('google-sign-in', '1')
    window.location.href = `${url}&redirect_to=${encodeURIComponent(`${window.location.origin}/auth/google`)}`
  }

  return (
    <div className="mb-6">
      <Button type="button" variant="secondary" size="lg" className="w-full" onClick={start}>
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.1 5.3-4.6 7l7.7 6c4.5-4.2 6.6-10.3 6.6-17.4z" />
          <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.4 0 20.1 0 24s1 7.6 2.6 10.8l7.9-6.2z" />
          <path fill="#34A853" d="M24 48c6.3 0 11.7-2.1 15.5-5.7l-7.7-6c-2.1 1.4-4.8 2.3-7.8 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z" />
        </svg>
        Continue with Google
      </Button>
      <p className="mt-4 text-sm text-muted text-center">or use your email</p>
    </div>
  )
}
