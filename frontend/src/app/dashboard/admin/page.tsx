'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  approvePayment, createPromoCode, getAdminBilling, getProofLink, money, rejectPayment, savePaymentDetails, searchAccounts, setAccountPlan, setPromoCodeActive, shortDate,
  type AdminAccount, type AdminBilling, type AdminPayment, type PromoCode, type Subscription,
} from '@/lib/billingApi'
import { CreditCard, Plus } from '@/components/Icons'
import { Alert, Badge, Button, EmptyState, Field, Input, ErrorAlert, Reveal, Modal, PageHeader, SearchInput, Segmented, Select, Textarea, plural } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { PanelsSkeleton, PictureSkeleton, RowsSkeleton } from '@/components/ui/skeletons'
import { useToast } from '@/components/ui/feedback'

type Open = Extract<AdminBilling, { enabled: true }>
type View = 'payments' | 'codes' | 'shops' | 'details'

/* ---------------------------------------------------------------- Payments */

function PaymentReview({ payment, onClose, onDone }: { payment: AdminPayment; onClose: () => void; onDone: (approved: boolean) => void }) {
  const [proof, setProof] = useState<string | null>(null)
  const [refusing, setRefusing] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState<Problem | null>(null)
  const [busy, setBusy] = useState(false)
  const amount = money(payment.amount, payment.currency)

  useEffect(() => {
    if (payment.has_proof) getProofLink(payment.id).then((r) => setProof(r.url)).catch((e) => setError(problem(e, 'Couldn’t load the screenshot')))
  }, [payment])

  const decide = async (approve: boolean) => {
    setBusy(true)
    setError(null)
    try {
      await (approve ? approvePayment(payment.id) : rejectPayment(payment.id, note))
      onDone(approve)
    } catch (err: any) {
      setError(problem(err, 'Couldn’t save your decision'))
      setBusy(false)
    }
  }

  return (
    <Modal
      open onClose={onClose} busy={busy} title={`Payment of ${amount}`} description={`${payment.plan_name}, ${payment.user_uuid}`}
      footer={refusing ? (
        <>
          <Button onClick={() => setRefusing(false)} disabled={busy}>Back</Button>
          <Button variant="danger" onClick={() => decide(false)} loading={busy} disabled={!note.trim()}>Don’t accept</Button>
        </>
      ) : (
        <>
          <Button className="sm:mr-auto" onClick={() => setRefusing(true)} disabled={busy}>Not received</Button>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Close</Button>
          <Button variant="primary" onClick={() => decide(true)} loading={busy}>Approve and start plan</Button>
        </>
      )}
    >
      <div className="space-y-4">
        {error && <ErrorAlert problem={error} />}
        {refusing ? (
          <Field label="What should the shop know?" htmlFor="note" hint="They see this on their billing page.">
            <Textarea id="note" autoFocus rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="We couldn’t find this payment in our account." />
          </Field>
        ) : (
          <>
            <Alert tone="warn">First check in your own bank or wallet app that {amount} arrived. A screenshot can be edited.</Alert>
            <dl className="text-sm grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-muted">Sent</dt><dd>{new Date(payment.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</dd>
              {payment.discount > 0 && <><dt className="text-muted">Promo code</dt><dd>{payment.code}, {money(payment.discount, payment.currency)} off</dd></>}
              {payment.reference && <><dt className="text-muted">Transaction ID</dt><dd className="break-all">{payment.reference}</dd></>}
            </dl>
            {proof
              // eslint-disable-next-line @next/next/no-img-element -- a private link that changes every time
              ? <img src={proof} alt="Payment screenshot" className="max-h-[50vh] max-w-full rounded-lg border border-line bg-canvas object-contain" />
              : payment.has_proof && !error && <PictureSkeleton />}
          </>
        )}
      </div>
    </Modal>
  )
}

function Payments({ data, reload }: { data: Open; reload: () => void }) {
  const [open, setOpen] = useState<AdminPayment | null>(null)
  const toast = useToast()
  const row = (p: AdminPayment) => (
    <div className="min-w-0 text-sm">
      <p className="font-medium break-words">{p.user_uuid}</p>
      <p className="text-muted">{p.plan_name}, {money(p.amount, p.currency)}{p.code && `, code ${p.code}`}, {shortDate(p.created_at)}</p>
    </div>
  )
  return (
    <div className="space-y-8">
      {data.pending.length ? (
        <ul className="border-t border-line divide-y divide-line">
          {data.pending.map((p) => <li key={p.id} className="py-3 flex items-center justify-between gap-4">{row(p)}<Button variant="primary" onClick={() => setOpen(p)}>Check</Button></li>)}
        </ul>
      ) : <EmptyState icon={CreditCard} title="No payments to check" compact>When a shop sends a payment, it shows up here.</EmptyState>}
      {data.recent.length > 0 && (
        <section aria-labelledby="recent">
          <h2 id="recent" className="text-lg font-semibold">Decided</h2>
          <ul className="mt-3 border-t border-line divide-y divide-line">
            {data.recent.map((p) => (
              <li key={p.id} className="py-3 flex items-start justify-between gap-4">
                <div className="min-w-0">{row(p)}{p.note && <p className="mt-0.5 text-sm break-words">{p.note}</p>}</div>
                <Badge tone={p.status === 'approved' ? 'ok' : 'danger'}>{p.status === 'approved' ? 'Approved' : 'Not accepted'}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}
      {open && <PaymentReview payment={open} onClose={() => setOpen(null)} onDone={(ok) => { setOpen(null); toast.success(ok ? 'Plan started' : 'Payment not accepted'); reload() }} />}
    </div>
  )
}

/* ------------------------------------------------------------- Promo codes */

const NEW_CODE = { code: '', kind: 'percent', value: '', plan: '', max_uses: '', uses_per_account: '1', expires_at: '' }

function NewCode({ data, onClose, onDone }: { data: Open; onClose: () => void; onDone: (code: string) => void }) {
  const [form, setForm] = useState(NEW_CODE)
  const [error, setError] = useState<Problem | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (key: keyof typeof NEW_CODE) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      // Works until the end of the last day, where the admin is
      const expires_at = form.expires_at ? new Date(`${form.expires_at}T23:59:59`).toISOString() : null
      onDone((await createPromoCode({ ...form, expires_at })).code)
    } catch (err: any) {
      setError(problem(err, 'Couldn’t make the code'))
      setBusy(false)
    }
  }

  const free = form.kind === 'percent' ? Number(form.value) === 100 : Number(form.value) >= Math.min(...data.plans.map((p) => p.price))
  return (
    <Modal
      open onClose={onClose} busy={busy} title="New promo code"
      footer={<><Button onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" form="new-code" variant="primary" loading={busy}>Make code</Button></>}
    >
      <form id="new-code" onSubmit={submit} className="space-y-4">
        {error && <ErrorAlert problem={error} />}
        <Field label="Code" htmlFor="code" hint="Letters, numbers and dashes. Shops can type it in small or capital letters.">
          <Input id="code" autoFocus required maxLength={30} autoComplete="off" spellCheck={false} className="uppercase placeholder:normal-case" value={form.code} onChange={set('code')} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Discount" htmlFor="value"><Input id="value" type="number" required min={1} max={form.kind === 'percent' ? 100 : undefined} value={form.value} onChange={set('value')} /></Field>
          <Field label="In" htmlFor="kind"><Select id="kind" value={form.kind} onChange={set('kind')}><option value="percent">Percent</option><option value="amount">{data.currency}</option></Select></Field>
          <Field label="For plan" htmlFor="plan"><Select id="plan" value={form.plan} onChange={set('plan')}><option value="">Every plan</option>{data.plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
          <Field label="Last day" htmlFor="expires" optional><Input id="expires" type="date" value={form.expires_at} onChange={set('expires_at')} /></Field>
          <Field label="Months per shop" htmlFor="per" hint="How many payments get the discount"><Input id="per" type="number" required min={1} max={24} value={form.uses_per_account} onChange={set('uses_per_account')} /></Field>
          <Field label="Uses in total" htmlFor="max" optional hint="Empty: no limit"><Input id="max" type="number" min={1} value={form.max_uses} onChange={set('max_uses')} /></Field>
        </div>
        {free && <Alert tone="warn">This can make a plan free. It then starts at once, without your approval.{!form.max_uses && ' Set “Uses in total”, so it can’t be shared without limit.'}</Alert>}
      </form>
    </Modal>
  )
}

function Codes({ data, reload }: { data: Open; reload: () => void }) {
  const [making, setMaking] = useState(false)
  const toast = useToast()
  const planName = (id: string) => data.plans.find((p) => p.id === id)?.name || id
  const toggle = async (c: PromoCode) => {
    try {
      await setPromoCodeActive(c.id, !c.active)
      reload()
    } catch (err: any) {
      toast.error('Couldn’t change the code', err.message)
    }
  }
  const state = (c: PromoCode) =>
    !c.active ? <Badge>Off</Badge>
      : c.expires_at && new Date(c.expires_at) < new Date() ? <Badge>Expired</Badge>
      : c.max_uses && c.used >= c.max_uses ? <Badge>Used up</Badge>
      : <Badge tone="ok">Active</Badge>
  const newButton = <Button variant="primary" icon={Plus} onClick={() => setMaking(true)}>New promo code</Button>
  return (
    <div>
      {data.codes.length ? (
        <>
          <div className="mb-4">{newButton}</div>
          <ul className="border-t border-line divide-y divide-line">
            {data.codes.map((c) => (
              <li key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
                <div className="min-w-0 flex-1 basis-60">
                  <p className="flex flex-wrap items-center gap-2"><span className="font-semibold break-all">{c.code}</span>{state(c)}</p>
                  <p className="mt-0.5 text-muted">
                    {c.kind === 'percent' ? `${c.value}%` : money(c.value, data.currency)} off {c.plan ? planName(c.plan) : 'every plan'}, {plural(c.uses_per_account, 'month')} per shop
                    {c.expires_at && `, until ${shortDate(c.expires_at)}`}
                  </p>
                </div>
                <p className="text-muted tabular-nums">Used {c.used}{c.max_uses ? ` of ${c.max_uses}` : ''}</p>
                <Button size="sm" onClick={() => toggle(c)} aria-label={`Switch ${c.code} ${c.active ? 'off' : 'on'}`}>{c.active ? 'Switch off' : 'Switch on'}</Button>
              </li>
            ))}
          </ul>
        </>
      ) : <EmptyState icon={CreditCard} title="No promo codes yet" action={newButton}>Shops type a code when they pay and get the discount.</EmptyState>}
      {making && <NewCode data={data} onClose={() => setMaking(false)} onDone={(code) => { setMaking(false); toast.success(`${code} is ready to share`); reload() }} />}
    </div>
  )
}

/* ------------------------------------------------------------------- Shops */

function ChangePlan({ account, data, onClose, onDone }: { account: AdminAccount; data: Open; onClose: () => void; onDone: (s: Subscription) => void }) {
  const now = account.subscription
  const [form, setForm] = useState({ plan: now?.plan || 'trial', messages: String(now?.limit || 200), days: '30' })
  const [error, setError] = useState<Problem | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      onDone(await setAccountPlan(account.email, { plan: form.plan, messages: Number(form.messages), days: Number(form.days) }))
    } catch (err: any) {
      setError(problem(err, 'Couldn’t set the plan'))
      setBusy(false)
    }
  }
  return (
    <Modal
      open onClose={onClose} busy={busy} title="Set plan" description={account.email}
      footer={<><Button onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" form="set-plan" variant="primary" loading={busy}>Set plan</Button></>}
    >
      <form id="set-plan" onSubmit={submit} className="space-y-4">
        {error && <ErrorAlert problem={error} />}
        <Field label="Plan" htmlFor="set-plan-name">
          <Select
            id="set-plan-name" value={form.plan}
            onChange={(e) => setForm({ ...form, plan: e.target.value as typeof form.plan, messages: String(data.plans.find((p) => p.id === e.target.value)?.messages || form.messages) })}
          >
            <option value="trial">Free trial</option>
            {data.plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            <option value="enterprise">Enterprise</option>
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Messages" htmlFor="set-messages"><Input id="set-messages" type="number" min={1} required value={form.messages} onChange={(e) => setForm({ ...form, messages: e.target.value })} /></Field>
          <Field label="Days from today" htmlFor="set-days"><Input id="set-days" type="number" min={1} required value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} /></Field>
        </div>
        <p className="text-sm text-muted">This replaces the plan they have now and starts counting from zero.</p>
      </form>
    </Modal>
  )
}

function Shops({ data }: { data: Open }) {
  const [search, setSearch] = useState('')
  const [accounts, setAccounts] = useState<AdminAccount[] | null>(null)
  const [error, setError] = useState<Problem | null>(null)
  const [open, setOpen] = useState<AdminAccount | null>(null)
  const toast = useToast()

  const [again, setAgain] = useState(0)
  useEffect(() => {
    let old = false
    const timer = setTimeout(() => {
      searchAccounts(search).then((a) => { if (!old) { setAccounts(a); setError(null) } }).catch((e) => { if (!old) setError(problem(e, 'Couldn’t load the shops', () => setAgain((n) => n + 1))) })
    }, 250)
    return () => { old = true; clearTimeout(timer) }
  }, [search, again])

  return (
    <div>
      <SearchInput value={search} onChange={setSearch} placeholder="Search by email or business name" className="max-w-sm mb-4" />
      {error && <ErrorAlert problem={error} className="mb-4" />}
      <Reveal loading={!accounts} failed={!!error} skeleton={<RowsSkeleton rows={5} />}>
        {() => !accounts ? null : !accounts.length ? <p className="py-6 text-sm text-muted">No account matches.</p> : (
        <ul className="border-t border-line divide-y divide-line">
          {accounts.map((a) => (
            <li key={a.email} className="py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-medium break-words">{a.company || a.display_name}</p>
                <p className="text-muted break-words">{a.email}</p>
              </div>
              <div className="flex-1 basis-56 tabular-nums">
                {a.subscription ? (
                  <>
                    <p>{a.subscription.name} {a.subscription.status !== 'active' && <Badge tone="danger">Paused</Badge>}</p>
                    <p className="text-muted">{a.subscription.used.toLocaleString('en-US')} of {a.subscription.limit.toLocaleString('en-US')} messages, {a.subscription.status === 'ended' ? 'ended' : 'until'} {shortDate(a.subscription.period_end)}</p>
                  </>
                ) : <p className="text-muted">Trial not started</p>}
              </div>
              <Button size="sm" onClick={() => setOpen(a)} aria-label={`Set plan for ${a.email}`}>Set plan</Button>
            </li>
          ))}
        </ul>
      )}
      </Reveal>
      {accounts?.length === 50 && <p className="mt-3 text-sm text-muted">Only the newest 50 are shown. Search to find others.</p>}
      {open && (
        <ChangePlan account={open} data={data} onClose={() => setOpen(null)} onDone={(subscription) => {
          setAccounts((list) => list!.map((a) => (a.email === open.email ? { ...a, subscription } : a)))
          setOpen(null)
          toast.success('Plan set')
        }} />
      )}
    </div>
  )
}

/* --------------------------------------------------------- Payment details */

function Details({ data, reload }: { data: Open; reload: () => void }) {
  const [text, setText] = useState(data.payment_details)
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await savePaymentDetails(text)
      toast.success('Saved')
      reload()
    } catch (err: any) {
      toast.error('Couldn’t save', err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={save} className="max-w-xl space-y-4">
      <Field label="How shops pay you" htmlFor="details" hint="Shown to every shop when it chooses a plan. Bank, account name and number, or your JazzCash or Easypaisa number. Never a PIN or password.">
        <Textarea id="details" rows={6} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <Button type="submit" variant="primary" loading={busy} disabled={text.trim() === data.payment_details}>Save</Button>
    </form>
  )
}

export default function AdminPage() {
  const [data, setData] = useState<AdminBilling | null>(null)
  const [error, setError] = useState<Problem | null>(null)
  const [view, setView] = useState<View>('payments')

  const load = useCallback((): Promise<void> => getAdminBilling().then((d) => { setData(d); setError(null) }).catch((e) => setError(problem(e, 'Couldn’t load billing', load))), [])
  useEffect(() => { load() }, [load])

  return (
    <div>
      <PageHeader title="Billing admin" />
      {error && <ErrorAlert problem={error} className="mb-6" />}
      <Reveal loading={!data} failed={!!error} skeleton={<PanelsSkeleton />}>
        {() => !data ? null : !data.enabled ? <EmptyState icon={CreditCard} title="Billing isn’t switched on yet">Run database migration 015, then open this page again.</EmptyState>
        : (
          <>
            {!data.payment_details && view !== 'details' && (
              <Alert tone="warn" title="Shops can’t pay you yet" className="mb-5" action={<Button size="sm" onClick={() => setView('details')}>Add payment details</Button>}>
                Write down where they should send the money.
              </Alert>
            )}
            <div className="mb-6">
              <Segmented<View>
                label="Show" value={view} onChange={setView}
                items={[{ value: 'payments', label: 'Payments', count: data.pending.length, tone: 'danger' }, { value: 'codes', label: 'Promo codes' }, { value: 'shops', label: 'Shops' }, { value: 'details', label: 'Payment details' }]}
              />
            </div>
            {view === 'payments' && <Payments data={data} reload={load} />}
            {view === 'codes' && <Codes data={data} reload={load} />}
            {view === 'shops' && <Shops data={data} />}
            {view === 'details' && <Details data={data} reload={load} />}
          </>
        )}
      </Reveal>
    </div>
  )
}
