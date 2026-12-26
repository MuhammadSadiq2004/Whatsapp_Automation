'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { request } from '@/lib/request'
import AuthShell, { focusFirst } from '@/components/AuthShell'
import { ErrorAlert, Button, Field, Input, Select } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { clearSession } from '@/lib/auth'

/** Where Google sends people back: logs them in, or asks a new person for the last few details. */
export default function GoogleReturnPage() {
  const router = useRouter()
  const token = useRef('')
  const read = useRef(false)
  const [form, setForm] = useState<{ name: string; company: string; userType: string; agreeToTerms: boolean } | null>(null)
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<{ name?: string; agreeToTerms?: string }>({})
  const [error, setError] = useState<Problem | null>(null)
  const [loading, setLoading] = useState(false)

  const enter = (user: object) => {
    clearSession()
    localStorage.setItem('user', JSON.stringify(user))
    router.replace('/dashboard')
  }
  const explain = (err: unknown) => problem(err, 'Google sign-in didn’t work')

  useEffect(() => {
    if (read.current) return
    read.current = true
    const returned = new URLSearchParams(window.location.hash.slice(1))
    const asked = sessionStorage.getItem('google-sign-in')
    sessionStorage.removeItem('google-sign-in')
    // Keep the token out of the address bar and the history
    window.history.replaceState(null, '', window.location.pathname)
    token.current = returned.get('access_token') || ''
    if (!token.current || !asked) {
      setError({ title: 'Google sign-in didn’t finish', why: 'We didn’t get an answer from Google. The window may have been closed or opened again.', fix: 'Go back to log in and choose Google again.' })
      return
    }
    request('/google-login', { method: 'POST', body: { token: token.current }, repeatable: true, session: false })
      .then((data) => {
        if (!data.needsDetails) return enter(data.data)
        setEmail(data.data.email)
        setForm({ name: data.data.name, company: '', userType: 'Business Owner', agreeToTerms: false })
      })
      .catch((err) => setError(explain(err)))
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    const next: typeof errors = {}
    if (form.name.trim().length < 2) next.name = 'Enter your name'
    if (!form.agreeToTerms) next.agreeToTerms = 'Please confirm to continue'
    setErrors(next)
    if (Object.keys(next).length) return focusFirst(Object.keys(next))
    setLoading(true)
    setError(null)
    try {
      const data = await request('/google-register', { method: 'POST', body: { token: token.current, ...form }, repeatable: true, session: false })
      enter(data.data)
    } catch (err) {
      setError(explain(err))
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title={form ? 'One last step' : 'Signing you in'}
      subtitle={form ? `Creating an account for ${email}.` : undefined}
      footer={<Link href="/login" className="link">Back to log in</Link>}
    >
      {error && <div className="mb-5"><ErrorAlert problem={error} /></div>}
      {!form && !error && <p role="status" className="text-muted">One moment…</p>}
      {form && (
        <form onSubmit={submit} noValidate className="space-y-5">
          <Field label="Your name" htmlFor="name" error={errors.name}>
            <Input id="name" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Business name" htmlFor="company" optional>
            <Input id="company" autoComplete="organization" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
          </Field>
          <Field label="You are" htmlFor="userType">
            <Select id="userType" value={form.userType} onChange={(e) => setForm({ ...form, userType: e.target.value })}>
              <option>Business Owner</option>
              <option>Manager</option>
              <option>Individual</option>
              <option>Developer</option>
            </Select>
          </Field>
          <div>
            <label className="flex items-start gap-2.5 text-sm text-ink cursor-pointer">
              <input
                id="agreeToTerms"
                type="checkbox"
                checked={form.agreeToTerms}
                onChange={(e) => setForm({ ...form, agreeToTerms: e.target.checked })}
                aria-invalid={!!errors.agreeToTerms}
                aria-describedby={errors.agreeToTerms ? 'agreeToTerms-error' : undefined}
                className="checkbox mt-0.5"
              />
              <span>I&apos;ll only message customers who agreed to hear from my business, and follow WhatsApp&apos;s Business Policy.</span>
            </label>
            {errors.agreeToTerms && <p id="agreeToTerms-error" role="alert" className="text-[13px] text-danger-ink mt-1.5 ml-7">{errors.agreeToTerms}</p>}
            <p className="text-sm text-muted mt-3">
              Our <a href="/privacy" target="_blank" className="link">privacy policy<span className="sr-only"> (opens in a new tab)</span></a> explains what we store and how to have it deleted.
            </p>
          </div>
          <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
            {loading ? 'Creating your account…' : 'Create account'}
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
