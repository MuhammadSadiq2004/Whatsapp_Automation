'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import axios from 'axios'
import AuthShell, { focusFirst } from '@/components/AuthShell'
import PasswordInput from '@/components/PasswordInput'
import { Alert, Button, Field, Input, Segmented, Select, cn } from '@/components/ui'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'
const PHONE = /^[\+]?[(]?[0-9]{1,4}[)]?[-\s\.]?[(]?[0-9]{1,4}[)]?[-\s\.]?[0-9]{1,9}$/

type Plan = 'Free' | 'Pro' | 'Enterprise'

interface Form {
  name: string
  email: string
  company: string
  phone: string
  userType: string
  accountType: Plan
  password: string
  confirmPassword: string
  agreeToTerms: boolean
}

type Errors = Partial<Record<keyof Form, string>>

function strength(pw: string) {
  let score = 0
  if (pw.length >= 8) score++
  if (pw.length >= 12) score++
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++
  return score
}

export default function SignUpPage() {
  const router = useRouter()
  const [form, setForm] = useState<Form>({
    name: '', email: '', company: '', phone: '', userType: 'Business Owner', accountType: 'Free',
    password: '', confirmPassword: '', agreeToTerms: false,
  })
  const [errors, setErrors] = useState<Errors>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const validate = () => {
    const e: Errors = {}
    if (form.name.trim().length < 2) e.name = 'Enter your name'
    if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Enter a valid email address'
    if (form.phone.trim() && !PHONE.test(form.phone.trim())) e.phone = 'Use digits, e.g. +92 300 1234567'
    if (form.password.length < 8) e.password = 'Use at least 8 characters'
    if (form.confirmPassword !== form.password) e.confirmPassword = 'The passwords don’t match'
    if (!form.agreeToTerms) e.agreeToTerms = 'Please confirm to continue'
    setErrors(e)
    // Same order as on the page
    focusFirst(['name', 'email', 'phone', 'password', 'confirmPassword', 'agreeToTerms'].filter((k) => e[k as keyof Form]))
    return Object.keys(e).length === 0
  }

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!validate()) return
    setLoading(true)
    setError(null)
    try {
      const response = await axios.post(`${API}/register`, {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        phone: form.phone.trim() || null,
        company: form.company.trim() || null,
        userType: form.userType,
        accountType: form.accountType,
        description: null,
        agreeToTerms: form.agreeToTerms,
      })
      if (!response.data.success) throw new Error(response.data.message || 'Sign-up failed')
      router.push(`/login?registered=1&email=${encodeURIComponent(form.email.trim())}`)
    } catch (err: any) {
      const data = err.response?.data
      setError(
        data?.message && data.message !== 'Internal server error'
          ? data.message
          : Array.isArray(data?.errors)
          ? data.errors.join(', ')
          : err.code === 'ERR_NETWORK'
          ? 'Cannot reach the server. Is the backend running?'
          : 'Couldn’t create your account. Please try again.'
      )
      setLoading(false)
    }
  }

  const pwScore = strength(form.password)
  const pwLabel = ['Too short', 'Weak', 'Okay', 'Good', 'Strong'][pwScore]

  return (
    <AuthShell
      title="Create your account"
      subtitle="Free to start. Connect your WhatsApp number when you’re ready."
      footer={<>Already have an account? <Link href="/login" className="link">Log in</Link></>}
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        {error && <Alert tone="danger">{error}</Alert>}

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Your name" htmlFor="name" error={errors.name}>
            <Input id="name" autoComplete="name" autoFocus value={form.name} onChange={(e) => set('name', e.target.value)} />
          </Field>
          <Field label="Business name" htmlFor="company" optional>
            <Input id="company" autoComplete="organization" value={form.company} onChange={(e) => set('company', e.target.value)} />
          </Field>
        </div>

        <Field label="Work email" htmlFor="email" error={errors.email} hint={!errors.email ? 'You’ll log in with this.' : undefined}>
          <Input id="email" type="email" autoComplete="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="you@business.com" />
        </Field>

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Phone" htmlFor="phone" optional error={errors.phone}>
            <Input id="phone" type="tel" autoComplete="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+92 300 1234567" />
          </Field>
          <Field label="You are" htmlFor="userType">
            <Select id="userType" value={form.userType} onChange={(e) => set('userType', e.target.value)}>
              <option>Business Owner</option>
              <option>Manager</option>
              <option>Individual</option>
              <option>Developer</option>
            </Select>
          </Field>
        </div>

        <Field label="Plan" hint="Every plan has the same features for now, and nothing is charged.">
          <Segmented<Plan>
            label="Plan"
            value={form.accountType}
            onChange={(v) => set('accountType', v)}
            items={[{ value: 'Free', label: 'Free' }, { value: 'Pro', label: 'Pro' }, { value: 'Enterprise', label: 'Enterprise' }]}
          />
        </Field>

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Password" htmlFor="password" error={errors.password}>
            <PasswordInput id="password" autoComplete="new-password" value={form.password} onChange={(e) => set('password', e.target.value)} />
          </Field>
          <Field label="Confirm password" htmlFor="confirmPassword" error={errors.confirmPassword}>
            <PasswordInput id="confirmPassword" autoComplete="new-password" value={form.confirmPassword} onChange={(e) => set('confirmPassword', e.target.value)} />
          </Field>
        </div>
        {form.password && (
          <div className="-mt-2 flex items-center gap-3" aria-live="polite">
            <div className="flex gap-1 flex-1">
              {[1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className={cn(
                    'h-1 flex-1 rounded-full',
                    i <= pwScore ? (pwScore <= 1 ? 'bg-danger' : pwScore === 2 ? 'bg-warn' : 'bg-ok') : 'bg-line'
                  )}
                />
              ))}
            </div>
            <span className="text-xs text-muted w-16 text-right">{pwLabel}</span>
          </div>
        )}

        <div>
          <label className="flex items-start gap-2.5 text-sm text-ink cursor-pointer">
            <input
              id="agreeToTerms"
              type="checkbox"
              checked={form.agreeToTerms}
              onChange={(e) => set('agreeToTerms', e.target.checked)}
              aria-invalid={!!errors.agreeToTerms}
              aria-describedby={errors.agreeToTerms ? 'agreeToTerms-error' : undefined}
              className="checkbox mt-0.5"
            />
            <span>I&apos;ll only message customers who agreed to hear from my business, and follow WhatsApp&apos;s Business Policy.</span>
          </label>
          {errors.agreeToTerms && <p id="agreeToTerms-error" role="alert" className="text-[13px] text-danger-ink mt-1.5 ml-7">{errors.agreeToTerms}</p>}
        </div>

        <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
          {loading ? 'Creating your account…' : 'Create account'}
        </Button>
      </form>
    </AuthShell>
  )
}
