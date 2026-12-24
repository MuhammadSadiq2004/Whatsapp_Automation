'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import axios from 'axios'
import { clearSession } from '@/lib/auth'
import AuthShell from '@/components/AuthShell'
import PasswordInput from '@/components/PasswordInput'
import { Alert, Button, Field, Input } from '@/components/ui'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Arriving from sign-up: /login?registered=1&email=…
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('email')) setEmail(params.get('email') || '')
    if (params.get('registered')) setNotice('Your account is ready. Log in to get started.')
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    if (!email.trim()) next.email = 'Enter your email'
    else if (!/\S+@\S+\.\S+/.test(email)) next.email = 'That doesn’t look like an email address'
    if (!password) next.password = 'Enter your password'
    setErrors(next)
    if (Object.keys(next).length) return

    setLoading(true)
    setError(null)
    try {
      const response = await axios.post(`${API}/login`, { email: email.trim(), password })
      if (!response.data.success) throw new Error(response.data.message || 'Login failed')
      // Drop any older session first so it can't take priority
      clearSession()
      const store = rememberMe ? localStorage : sessionStorage
      store.setItem('user', JSON.stringify({ ...response.data.data }))
      router.push('/dashboard')
    } catch (err: any) {
      const data = err.response?.data
      setError(
        data?.message ||
          (Array.isArray(data?.errors) ? data.errors.join(', ') : null) ||
          (err.code === 'ERR_NETWORK' ? 'Cannot reach the server. Is the backend running?' : 'Couldn’t log you in. Please try again.')
      )
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to see your chats, orders and complaints."
      footer={<>New here? <Link href="/signup" className="font-medium text-brand-ink hover:underline">Create an account</Link></>}
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        {notice && <Alert tone="ok">{notice}</Alert>}
        {error && <Alert tone="danger">{error}</Alert>}

        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => { setEmail(e.target.value); setErrors((x) => ({ ...x, email: undefined })) }}
            placeholder="you@business.com"
            aria-invalid={!!errors.email}
            className="h-11"
          />
        </Field>

        <Field
          label="Password"
          htmlFor="password"
          error={errors.password}
        >
          <PasswordInput
            id="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setErrors((x) => ({ ...x, password: undefined })) }}
            aria-invalid={!!errors.password}
            className="h-11"
          />
        </Field>

        <div className="flex items-center justify-between gap-3 text-sm">
          <label className="flex items-center gap-2 text-muted cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-line-strong text-brand focus:ring-brand accent-[rgb(var(--brand))]"
            />
            Keep me logged in
          </label>
          <Link href="/help#contact" className="font-medium text-brand-ink hover:underline">Forgot password?</Link>
        </div>

        <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
          {loading ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
    </AuthShell>
  )
}
