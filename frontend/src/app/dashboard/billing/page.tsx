'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { getUserEmail } from '@/lib/auth'
import { cancelPayment, getBilling, getQuote, money, shortDate, submitPayment, type Billing, type BillingPayment, type Plan, type Quote } from '@/lib/billingApi'
import CopyButton from '@/components/CopyButton'
import { CreditCard } from '@/components/Icons'
import MessageCounting from '@/components/MessageCounting'
import MetaUsage from '@/components/MetaUsage'
import { UsageBar } from '@/components/PlanUsage'
import Slip, { SlipHead } from '@/components/Slip'
import { Alert, Badge, Button, ButtonLink, EmptyState, Field, Input, ErrorAlert, Reveal, Modal, PageHeader, type Tone } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { PlanSkeleton } from '@/components/ui/skeletons'
import { useConfirm, useToast } from '@/components/ui/feedback'

type Open = Extract<Billing, { enabled: true }>

const STATUS: Record<BillingPayment['status'], { label: string; tone: Tone }> = {
  pending: { label: 'Being checked', tone: 'warn' },
  approved: { label: 'Approved', tone: 'ok' },
  rejected: { label: 'Not accepted', tone: 'danger' },
  cancelled: { label: 'Taken back', tone: 'neutral' },
}

function Checkout({ plan, billing, user, onClose, onDone }: { plan: Plan; billing: Open; user: string; onClose: () => void; onDone: (p: BillingPayment) => void }) {
  const full: Quote = { price: plan.price, discount: 0, amount: plan.price, currency: billing.currency, code: null }
  const [quote, setQuote] = useState(full)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const [proof, setProof] = useState<File | null>(null)
  const [proofError, setProofError] = useState<string | null>(null)
  const [reference, setReference] = useState('')
  const [error, setError] = useState<Problem | null>(null)
  const [busy, setBusy] = useState(false)

  const toPay = money(quote.amount, quote.currency)
  const canPay = quote.amount === 0 || !!billing.payment_details

  const applyCode = async () => {
    if (!code.trim()) return
    setChecking(true)
    setCodeError(null)
    try {
      setQuote(await getQuote(user, plan.id, code))
    } catch (err: any) {
      setQuote(full)
      setCodeError(err.message)
    } finally {
      setChecking(false)
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    // Typed but not applied: check it first, so the shop doesn't pay the full price by accident
    if (code.trim() && !quote.code) return applyCode()
    if (quote.amount > 0 && !proof) return setProofError('Add a screenshot of your payment')
    setBusy(true)
    setError(null)
    try {
      onDone(await submitPayment(user, { plan: plan.id, code: quote.code, amount: quote.amount, reference, proof }))
    } catch (err: any) {
      setError(problem(err, quote.amount ? 'Couldn’t send your payment' : 'Couldn’t start the plan'))
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      busy={busy}
      title={`${plan.name}, one month`}
      description={`${plan.messages.toLocaleString('en-US')} messages`}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="checkout" variant="primary" loading={busy} disabled={!canPay}>{quote.amount ? 'Send for approval' : 'Start this plan'}</Button>
        </>
      }
    >
      <form id="checkout" onSubmit={submit} noValidate className="space-y-5">
        <Field label="Promo code" htmlFor="promo" optional error={codeError}>
          <div className="flex gap-2">
            <Input
              id="promo" value={code} maxLength={30} autoComplete="off" autoCapitalize="characters" spellCheck={false} className="uppercase placeholder:normal-case"
              onChange={(e) => { setCode(e.target.value); setCodeError(null); if (quote.code) setQuote(full) }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyCode() } }}
            />
            <Button onClick={applyCode} loading={checking} disabled={!code.trim() || !!quote.code} className="h-auto">Apply</Button>
          </div>
        </Field>

        <dl className="rounded-lg bg-canvas px-4 py-3 text-sm tabular-nums" aria-live="polite">
          <div className="flex justify-between gap-4"><dt className="text-muted">{plan.name}</dt><dd>{money(quote.price, quote.currency)}</dd></div>
          {quote.discount > 0 && <div className="mt-1.5 flex justify-between gap-4 text-ok-ink"><dt>Promo code {quote.code}</dt><dd>-{money(quote.discount, quote.currency)}</dd></div>}
          <div className="mt-2.5 pt-2.5 border-t border-dashed border-line-strong flex justify-between gap-4 text-base font-semibold"><dt>To pay now</dt><dd>{toPay}</dd></div>
        </dl>

        {quote.amount > 0 && (billing.payment_details ? (
          <>
            <section aria-labelledby="how-to-pay">
              <div className="flex items-center justify-between gap-3">
                <h3 id="how-to-pay" className="text-sm font-medium">1. Pay {toPay} to this account</h3>
                <CopyButton value={billing.payment_details} label="payment details" />
              </div>
              <p className="mt-1.5 rounded-lg border border-line-strong px-4 py-3 text-sm whitespace-pre-line break-words">{billing.payment_details}</p>
            </section>
            <Field label="2. Add a screenshot of the payment" htmlFor="proof" error={proofError} hint="JPG, PNG or WebP, up to 5 MB">
              <Input id="proof" type="file" accept="image/jpeg,image/png,image/webp" className="!py-1.5" onChange={(e) => {
                const file = e.target.files?.[0] || null
                const tooBig = !!file && file.size > 5 * 1024 * 1024
                setProof(tooBig ? null : file)
                setProofError(tooBig ? 'This picture is larger than 5 MB' : null)
              }} />
            </Field>
            <Field label="Transaction ID" htmlFor="reference" optional>
              <Input id="reference" value={reference} maxLength={100} autoComplete="off" onChange={(e) => setReference(e.target.value)} />
            </Field>
            <p className="text-sm text-muted">We check every payment by hand. Your plan starts when we approve it.</p>
          </>
        ) : (
          <Alert tone="warn" title="Contact us to pay" action={<ButtonLink href="/help#contact" size="sm">Contact us</ButtonLink>}>
            Our payment details aren’t here yet. Send us a message and we’ll set up your plan.
          </Alert>
        ))}
        {quote.amount === 0 && <p className="text-sm text-muted">Nothing to pay. Your plan starts at once.</p>}
        {error && <ErrorAlert problem={error} />}
      </form>
    </Modal>
  )
}

export default function BillingPage() {
  const [user] = useState(() => getUserEmail())
  const [billing, setBilling] = useState<Billing | null>(null)
  const [error, setError] = useState<Problem | null>(null)

  const load = useCallback(async (): Promise<void> => {
    if (!user) return
    try {
      setBilling(await getBilling(user))
      setError(null)
    } catch (err: any) {
      setError(problem(err, 'Couldn’t load your plan', load))
    }
  }, [user])
  useEffect(() => { load() }, [load])

  return (
    <div>
      <PageHeader title="Plan and billing" />
      {error && <ErrorAlert problem={error} className="mb-6" />}
      <Reveal loading={!billing} failed={!!error} skeleton={<PlanSkeleton />}>
        {() => !billing ? null : billing.enabled ? <Account billing={billing} user={user} reload={load} /> : (
          <>
            <EmptyState icon={CreditCard} title="Nothing to pay yet">Everything is free for now, without a message limit.</EmptyState>
            <div className="mt-10"><MetaUsage user={user} /></div>
          </>
        )}
      </Reveal>
    </div>
  )
}

function Account({ billing, user, reload }: { billing: Open; user: string; reload: () => void }) {
  const [choice, setChoice] = useState<Plan | null>(null)
  const toast = useToast()
  const confirm = useConfirm()
  const { subscription: plan, payments, plans, currency } = billing
  const pending = payments.find((p) => p.status === 'pending')
  // Only while it is the last thing that happened
  const refused = payments[0]?.status === 'rejected' ? payments[0] : null
  const trial = plan.plan === 'trial'
  const running = plan.status === 'active'
  const nameOf = (id: string) => plans.find((p) => p.id === id)?.name || id

  const takeBack = async () => {
    if (!pending || !(await confirm({ title: 'Take this payment back?', description: 'We won’t check it anymore. If you already sent the money, contact us.', confirmLabel: 'Take it back' }))) return
    try {
      await cancelPayment(user, pending.id)
    } catch (err: any) {
      toast.error('Couldn’t take it back', err.message)
    }
    reload()
  }

  return (
    <div className="space-y-10">
      <div>
        <div className="space-y-4">
          {pending && (
            <Alert tone="info" title="We’re checking your payment" action={<Button size="sm" onClick={takeBack}>Take it back</Button>}>
              {nameOf(pending.plan)} for {money(pending.amount, pending.currency)}, sent {shortDate(pending.created_at)}. Your plan starts when we approve it.
            </Alert>
          )}
          {refused && <Alert tone="danger" title="Your payment was not accepted">{refused.note} You can send it again below.</Alert>}
          <div className="max-w-xl">
            <Slip paper="white">
              <SlipHead title={plan.name} stamp={running ? (trial ? 'Free' : 'Paid') : 'Paused'} />
              <UsageBar plan={plan} className="pt-4" />
              <p className="mt-4 text-[15px]">
                {plan.ended_reason === 'number_used' ? 'This WhatsApp number already had a free trial with another account.'
                  : new Date(plan.period_end) > new Date() ? `${trial ? 'Free until' : 'Paid until'} ${shortDate(plan.period_end)}`
                  : `Ended ${shortDate(plan.period_end)}`}
              </p>
              <p className="mt-1 text-sm text-muted">
                {running ? 'When the messages or the time run out, the bot and campaigns pause.' : 'The bot and campaigns are paused.'} You can always read and answer chats in the Inbox.
              </p>
            </Slip>
          </div>
        </div>
      </div>

      <section aria-labelledby="plans">
        <h2 id="plans" className="text-lg font-semibold">{trial ? 'Choose a plan' : 'Pay for another month'}</h2>
        {!trial && <p className="mt-1 text-sm text-muted max-w-2xl">If you pay early, the messages and days you have left are added.</p>}
        <ul className="mt-4 rounded-xl border border-line divide-y divide-line">
          {plans.map((p) => (
            <li key={p.id} className="px-4 sm:px-5 py-4 grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_1fr_11.5rem] items-center gap-x-6 gap-y-3">
              <div>
                <h3 className="font-semibold">{p.name}{p.id === plan.plan && running && <Badge tone="ok" className="ml-2">Your plan</Badge>}</h3>
                <p className="text-sm text-muted">{p.messages.toLocaleString('en-US')} messages</p>
              </div>
              <p className="tabular-nums text-right sm:text-left"><span className="text-lg font-semibold">{money(p.price, currency)}</span> <span className="block sm:inline text-sm text-muted">a month</span></p>
              <Button variant={trial || p.id === plan.plan ? 'primary' : 'secondary'} className="col-span-2 sm:col-span-1" disabled={!!pending} onClick={() => setChoice(p)}>Choose {p.name}</Button>
            </li>
          ))}
          <li className="px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">Need more than {Math.max(...plans.map((p) => p.messages)).toLocaleString('en-US')} messages a month?</p>
            <ButtonLink href="/help#contact">Contact us</ButtonLink>
          </li>
        </ul>
        {pending && <p className="mt-2 text-sm text-muted">You can choose again after we’ve checked your payment.</p>}
      </section>

      <section aria-labelledby="counting">
        <h2 id="counting" className="text-lg font-semibold">What counts as a message</h2>
        <p className="mt-1 text-sm text-muted max-w-2xl">This is about your Karoobaat plan. Meta has its own charges for WhatsApp messages. <Link href="/pricing#meta-title" className="link">What Meta charges for</Link></p>
        <MessageCounting className="mt-4 text-sm" />
      </section>

      <MetaUsage user={user} />

      {payments.length > 0 && (
        <section aria-labelledby="payments">
          <h2 id="payments" className="text-lg font-semibold">Your payments</h2>
          <ul className="mt-3 border-t border-line divide-y divide-line">
            {payments.map((p) => (
              <li key={p.id} className="py-3 flex items-start justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{nameOf(p.plan)}, {p.message_limit.toLocaleString('en-US')} messages</p>
                  <p className="text-muted">{shortDate(p.created_at)}{p.discount > 0 && `, ${money(p.discount, p.currency)} off with a promo code`}</p>
                  {p.status === 'rejected' && p.note && <p className="mt-1 break-words">{p.note}</p>}
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-medium tabular-nums">{money(p.amount, p.currency)}</p>
                  <Badge tone={STATUS[p.status].tone} className="mt-1">{STATUS[p.status].label}</Badge>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {choice && (
        <Checkout
          key={choice.id} plan={choice} billing={billing} user={user} onClose={() => setChoice(null)}
          onDone={(p) => {
            setChoice(null)
            if (p.status === 'approved') toast.success(`${nameOf(p.plan)} has started`)
            else toast.success('Payment sent', 'We’ll check it and start your plan.')
            reload()
          }}
        />
      )}
    </div>
  )
}
