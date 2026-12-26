'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { request } from '@/lib/request'
import { clearSession } from '@/lib/auth'
import AuthShell, { focusFirst } from '@/components/AuthShell'
import PasswordInput from '@/components/PasswordInput'
import GoogleButton from '@/components/GoogleButton'
import { Alert, ErrorAlert, Button, Field, Input } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [error, setError] = useState<Problem | null>(null)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'info'; text: string } | null>(null)
  const [loading, setLoading] = useState(false)

  // Arriving from sign-up: /login?registered=1&email=…
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('email')) setEmail(params.get('email') || '')
    if (params.get('ended')) setNotice({ tone: 'info', text: 'You were logged out because your login ran out. Log in again to go on.' })
    if (params.get('registered')) setNotice({ tone: 'ok', text: 'Your account is ready. Log in to get started.' })
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    if (!email.trim()) next.email = 'Enter your email'
    else if (!/\S+@\S+\.\S+/.test(email)) next.email = 'That doesn’t look like an email address'
    if (!password) next.password = 'Enter your password'
    setErrors(next)
    if (Object.keys(next).length) return focusFirst(Object.keys(next))

    setLoading(true)
    setError(null)
    try {
      const { data: user } = await request('/login', { method: 'POST', body: { email: email.trim(), password }, repeatable: true, session: false })
      // Drop any older session first so it can't take priority
      clearSession()
      const store = rememberMe ? localStorage : sessionStorage
      store.setItem('user', JSON.stringify(user))
      router.push('/dashboard')
    } catch (err: any) {
      setError(err.status === 401
        ? { title: 'Couldn’t log you in', why: 'The email or password isn’t right.', fix: 'Check both for typing mistakes, or choose “Forgot password?” to set a new one.' }
        : problem(err, 'Couldn’t log you in'))
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Log in"
      subtitle="Your chats, orders and complaints are inside."
      footer={<>New here? <Link href="/signup" className="link">Create an account</Link></>}
    >
      <GoogleButton />
      <form onSubmit={submit} noValidate className="space-y-5">
        {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
        {error && <ErrorAlert problem={error} />}

        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => { setEmail(e.target.value); setErrors((x) => ({ ...x, email: undefined })) }}
            placeholder="you@business.com"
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
            className="h-11"
          />
        </Field>

        <div className="flex items-center justify-between gap-3 text-sm">
          <label className="flex items-center gap-2 text-ink cursor-pointer select-none min-h-[44px] sm:min-h-0">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="checkbox"
            />
            Keep me logged in
          </label>
          <Link href="/forgot-password" className="link">Forgot password?</Link>
        </div>

        <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
          {loading ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
    </AuthShell>
  )
}
