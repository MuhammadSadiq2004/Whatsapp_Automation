'use client'

import { useState } from 'react'
import Link from 'next/link'
import axios from 'axios'
import AuthShell, { focusFirst } from '@/components/AuthShell'
import { Alert, Button, Field, Input } from '@/components/ui'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState<string>()
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!/\S+@\S+\.\S+/.test(email)) {
      setFieldError('Enter your email address')
      return focusFirst(['email'])
    }
    setLoading(true)
    setError(null)
    try {
      await axios.post(`${API}/forgot-password`, { email: email.trim() })
      setSent(true)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Couldn’t send the email. Please try again.')
    }
    setLoading(false)
  }

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="We’ll email you a link to choose a new one."
      footer={<><Link href="/login" className="link">Back to log in</Link>. Need help? <Link href="/help#contact" className="link">Contact us</Link>.</>}
    >
      {sent ? (
        <Alert tone="ok" title="Check your email">
          If there is an account for {email.trim()}, a link is on its way. It works for 30 minutes. Look in your spam folder too.
        </Alert>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-5">
          {error && <Alert tone="danger">{error}</Alert>}
          <Field label="Email" htmlFor="email" error={fieldError}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => { setEmail(e.target.value); setFieldError(undefined) }}
              placeholder="you@business.com"
              className="h-11"
            />
          </Field>
          <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
            {loading ? 'Sending…' : 'Send the link'}
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
