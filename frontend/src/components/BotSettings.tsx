'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { getBotSettings, saveBotSettings, type BotSettings as Settings, type BotStyle } from '@/lib/botSettingsApi'
import { Alert, Button, Field, LoadingRows, Textarea, cn } from '@/components/ui'
import { useToast } from '@/components/ui/feedback'

// The same answer in each style, so the difference is easy to hear
const STYLES: { value: BotStyle; label: string; sample: string }[] = [
  { value: 'friendly', label: 'Friendly', sample: 'Yes, we have navy in large! It’s Rs. 1,500. Would you like one? 😊' },
  { value: 'professional', label: 'Professional', sample: 'Yes, the navy tee is available in large at Rs. 1,500. Would you like to place an order?' },
  { value: 'casual', label: 'Casual', sample: 'Yep, got navy in large 🙌 It’s Rs. 1,500. Want one?' },
  { value: 'brief', label: 'Brief', sample: 'Yes, navy in large, Rs. 1,500. Order one?' },
]
const MAX_NOTES = 1000

function Toggle({ id, checked, onChange, title, text }: { id: string; checked: boolean; onChange: (v: boolean) => void; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <input id={id} type="checkbox" className="checkbox mt-0.5" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-describedby={`${id}-text`} />
      <div>
        <label htmlFor={id} className="text-sm font-medium text-ink cursor-pointer">{title}</label>
        <p id={`${id}-text`} className="text-[13px] text-muted">{text}</p>
      </div>
    </div>
  )
}

export default function BotSettings({ userUuid }: { userUuid: string }) {
  const toast = useToast()
  const [saved, setSaved] = useState<Settings | null>(null)
  const [form, setForm] = useState<Settings | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    getBotSettings(userUuid)
      .then((s) => { setSaved(s); setForm(s) })
      .catch((e) => setError(e.message))
  }, [userUuid])

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setForm((f) => (f ? { ...f, [key]: value } : f))
  const changed = !!form && !!saved && (['style', 'instructions', 'ask_address', 'notify_status'] as const).some((k) => (form[k] || '') !== (saved[k] || ''))

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!form) return
    setSaving(true)
    setError(null)
    try {
      const { available: _, ...fields } = form
      const next = await saveBotSettings(userUuid, fields)
      setSaved(next)
      setForm(next)
      toast.success('Bot settings saved', 'Try them in the test chat.')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby="style">
      <h2 id="style" className="font-semibold text-ink">How it talks</h2>
      <p className="text-sm text-muted">Pick the voice that fits your shop. Customers are always answered in their own language.</p>

      {error && <Alert tone="danger" className="mt-3">{error}</Alert>}
      {!form ? (
        !error && <div className="mt-3"><LoadingRows rows={2} /></div>
      ) : (
        <form onSubmit={save} className="mt-4">
          {!form.available && (
            <Alert tone="warn" className="mb-4">
              These settings need a database update before they can be saved. Run migration 008 in the backend’s migrations folder.
            </Alert>
          )}
          <fieldset>
            <legend className="sr-only">Style</legend>
            <div className="grid sm:grid-cols-2 gap-3">
              {STYLES.map((s) => (
                <label
                  key={s.value}
                  className={cn(
                    'block rounded-xl border p-4 cursor-pointer transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand',
                    form.style === s.value ? 'border-brand ring-1 ring-brand' : 'border-line-strong hover:bg-subtle'
                  )}
                >
                  <span className="flex items-center gap-2.5 text-sm font-semibold text-ink">
                    <input type="radio" name="style" value={s.value} checked={form.style === s.value} onChange={() => set('style', s.value)} className="w-4 h-4 accent-brand" />
                    {s.label}
                  </span>
                  <span className="block mt-2.5 rounded-2xl rounded-bl-md bg-brand-soft text-ink text-sm px-3 py-2">{s.sample}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <Field label="Notes for the bot (optional)" hint={`${(form.instructions || '').length} of ${MAX_NOTES} characters`} className="mt-5" htmlFor="bot-notes">
            <Textarea
              id="bot-notes"
              rows={3}
              maxLength={MAX_NOTES}
              value={form.instructions || ''}
              onChange={(e) => set('instructions', e.target.value)}
              placeholder="Our shop is called Tee House. Mention that delivery is free above Rs. 5,000."
            />
          </Field>

          <h3 className="mt-6 font-semibold text-ink">Orders</h3>
          <div className="mt-1 divide-y divide-line border-y border-line">
            <Toggle
              id="ask-address"
              checked={form.ask_address}
              onChange={(v) => set('ask_address', v)}
              title="Ask for the delivery address"
              text="The customer sees it in the summary and confirms it with the order. Turn this off if customers collect from you."
            />
            <Toggle
              id="notify-status"
              checked={form.notify_status}
              onChange={(v) => set('notify_status', v)}
              title="Tell customers when their order moves on"
              text="Sends a WhatsApp message when you mark an order confirmed, preparing, completed or cancelled. Only works within 24 hours of the customer’s last message."
            />
          </div>

          <Button type="submit" variant="primary" className="mt-4" loading={saving} disabled={!changed || !form.available}>Save</Button>
        </form>
      )}
    </section>
  )
}
