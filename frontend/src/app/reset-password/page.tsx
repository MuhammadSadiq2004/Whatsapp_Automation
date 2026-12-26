'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { request } from '@/lib/request'
import AuthShell, { focusFirst } from '@/components/AuthShell'
import PasswordInput from '@/components/PasswordInput'
import { Alert, ErrorAlert, Button, Field } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { clearSession } from '@/lib/auth'

export default function ResetPasswordPage() {
  // null until the address has been read
  const [token, setToken] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({})
  const [error, setError] = useState<Problem | null>(null)
  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(false)

  // Supabase sends people here with the token after "#"
  useEffect(() => setToken(new URLSearchParams(window.location.hash.slice(1)).get('access_token') || ''), [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    if (password.length < 8) next.password = 'Use at least 8 characters'
    if (confirm !== password) next.confirm = 'The passwords don’t match'
    setErrors(next)
    if (Object.keys(next).length) return focusFirst(Object.keys(next))

    setLoading(true)
    setError(null)
    try {
      await request('/reset-password', { method: 'POST', body: { token, password }, repeatable: true, session: false })
      clearSession()
      setDone(true)
    } catch (err: any) {
      setError(problem(err, 'Couldn’t change the password'))
    }
    setLoading(false)
  }

  return (
    <AuthShell title="Choose a new password" footer={<Link href="/login" className="link">Back to log in</Link>}>
      {done ? (
        <Alert tone="ok" title="Your password is changed">
          <Link href="/login" className="link">Log in with your new password</Link>.
        </Alert>
      ) : token === '' ? (
        <Alert tone="warn" title="This link is not complete">
          Open the link from your email again, or <Link href="/forgot-password" className="link">ask for a new one</Link>.
        </Alert>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-5">
          {error && (
            <div className="space-y-2 text-sm">
              <ErrorAlert problem={error} />
              <p>If the link is old, <Link href="/forgot-password" className="link">ask for a new one</Link>.</p>
            </div>
          )}
          <Field label="New password" htmlFor="password" error={errors.password}>
            <PasswordInput id="password" autoComplete="new-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} className="h-11" />
          </Field>
          <Field label="Confirm new password" htmlFor="confirm" error={errors.confirm}>
            <PasswordInput id="confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="h-11" />
          </Field>
          <Button type="submit" variant="primary" size="lg" loading={loading} disabled={token === null} className="w-full">
            {loading ? 'Saving…' : 'Save new password'}
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
