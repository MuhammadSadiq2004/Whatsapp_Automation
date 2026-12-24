'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { authFetch } from '@/lib/auth'
import { Alert, Button, Field, Input, LoadingRows, Modal } from '@/components/ui'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

const COURIERS = ['TCS', 'Leopards', 'M&P', 'PostEx', 'Trax', 'BlueEX', 'Pakistan Post', 'Own rider']

export interface Dispatch { courier: string; tracking_number: string; notify: boolean }

/** Sending an order out: who brings it, and the number the customer can follow it with. */
export function DispatchDialog({ name, courier, trackingNumber, correcting, canNotify, busy, onClose, onSave }: {
  name: string
  courier?: string | null
  trackingNumber?: string | null
  /** The order is already out; only the details change */
  correcting: boolean
  canNotify: boolean
  busy: boolean
  onClose: () => void
  onSave: (d: Dispatch) => void
}) {
  const [form, setForm] = useState<Dispatch>({ courier: courier || '', tracking_number: trackingNumber || '', notify: canNotify })
  const submit = (e: FormEvent) => { e.preventDefault(); onSave(form) }

  return (
    <Modal
      open
      onClose={onClose}
      busy={busy}
      title={correcting ? 'Change tracking details' : 'Send out for delivery'}
      description={`Order from ${name}. Leave both empty if there is nothing to follow.`}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="dispatch-form" variant="primary" loading={busy}>{correcting ? 'Save' : 'Mark out for delivery'}</Button>
        </>
      }
    >
      <form id="dispatch-form" onSubmit={submit} className="space-y-4">
        <Field label="Tracking number (optional)" htmlFor="tracking-number">
          <Input id="tracking-number" autoFocus autoComplete="off" maxLength={60} value={form.tracking_number} onChange={(e) => setForm({ ...form, tracking_number: e.target.value })} />
        </Field>
        <Field label="Courier (optional)" htmlFor="courier">
          <Input id="courier" list="couriers" autoComplete="off" maxLength={60} value={form.courier} onChange={(e) => setForm({ ...form, courier: e.target.value })} placeholder="TCS" />
        </Field>
        <datalist id="couriers">{COURIERS.map((c) => <option key={c} value={c} />)}</datalist>
        {canNotify && (
          <label className="flex items-start gap-3 text-sm text-ink cursor-pointer">
            <input type="checkbox" className="checkbox mt-0.5" checked={form.notify} onChange={(e) => setForm({ ...form, notify: e.target.checked })} />
            Tell the customer on WhatsApp
          </label>
        )}
      </form>
    </Modal>
  )
}

interface Proof { id: string; created_at: string; url: string | null }

/** A person looks at the customer's screenshot and says whether the money arrived. */
export function PaymentDialog({ orderId, name, total, hasPicture, busy, onClose, onDecide }: {
  orderId: string
  name: string
  total: string
  hasPicture: boolean
  busy: boolean
  onClose: () => void
  onDecide: (paid: boolean) => void
}) {
  const [proofs, setProofs] = useState<Proof[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let gone = false
    authFetch(`${API_BASE_URL}/orders/${orderId}/payment-proofs`)
      .then(async (response) => {
        const data = await response.json().catch(() => null)
        if (!response.ok || !data?.success) throw new Error(data?.message || 'Could not load the pictures')
        if (!gone) setProofs(data.data)
      })
      .catch((e) => { if (!gone) setError(e.message) })
    return () => { gone = true }
  }, [orderId])

  return (
    <Modal
      open
      onClose={onClose}
      busy={busy}
      title={`Payment of ${total}`}
      description={`Order from ${name}`}
      footer={
        <>
          {hasPicture && <Button className="sm:mr-auto" onClick={() => onDecide(false)} disabled={busy}>Not received</Button>}
          <Button variant="ghost" onClick={onClose} disabled={busy}>Close</Button>
          <Button variant="primary" onClick={() => onDecide(true)} loading={busy}>Payment received</Button>
        </>
      }
    >
      <Alert tone="warn">
        First check in your own bank or wallet app that {total} arrived.{hasPicture && ' A screenshot can be edited.'} The customer is told on WhatsApp what you choose.
      </Alert>
      {error && <Alert tone="danger" className="mt-3">{error}</Alert>}
      {!proofs && !error && <div className="mt-4"><LoadingRows rows={2} /></div>}
      {proofs && (proofs.length ? (
        <ul className="mt-4 space-y-4">
          {proofs.map((p) => (
            <li key={p.id}>
              <p className="mb-1.5 text-[13px] text-muted">Sent {new Date(p.created_at).toLocaleString()}</p>
              {p.url
                // eslint-disable-next-line @next/next/no-img-element -- a private link that changes every time
                ? <img src={p.url} alt={`Payment screenshot from ${name}`} className="max-h-[55vh] max-w-full rounded-lg border border-line bg-canvas object-contain" />
                : <p className="text-sm text-muted">This picture can’t be shown.</p>}
            </li>
          ))}
        </ul>
      ) : <p className="mt-4 text-sm text-muted">The customer hasn’t sent a screenshot yet.</p>)}
    </Modal>
  )
}
