'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { getBotSettings, saveBotSettings, type BotSettings as Settings, type BotStyle, type SavedStyle } from '@/lib/botSettingsApi'
import { Alert, Button, Field, Input, ErrorAlert, Reveal, Modal, Textarea, cn } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { StylesSkeleton } from '@/components/ui/skeletons'
import { useConfirm, useToast } from '@/components/ui/feedback'
import { Edit, Plus } from '@/components/Icons'

// The same answer in each style, so the difference is easy to hear
const STYLES: { value: BotStyle; label: string; sample: string }[] = [
  { value: 'friendly', label: 'Friendly', sample: 'Yes, we have navy in large! It’s Rs. 1,500. Would you like one? 😊' },
  { value: 'professional', label: 'Professional', sample: 'Yes, the navy tee is available in large at Rs. 1,500. Would you like to place an order?' },
  { value: 'casual', label: 'Casual', sample: 'Yep, got navy in large 🙌 It’s Rs. 1,500. Want one?' },
  { value: 'brief', label: 'Brief', sample: 'Yes, navy in large, Rs. 1,500. Order one?' },
]
const MAX_NOTES = 1000
const MAX_SAVED = 10
// What the form below edits. Saved styles and product settings are saved in their own dialogs.
const FORM_KEYS = ['style', 'custom_style_id', 'instructions', 'ask_address', 'notify_status', 'remind_unconfirmed', 'ask_payment', 'payment_details', 'allow_cod'] as const

const cardClass = (chosen: boolean) => cn(
  'block rounded-xl border p-4 cursor-pointer transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand',
  chosen ? 'border-brand ring-1 ring-brand' : 'border-line-strong hover:bg-subtle'
)

export function Toggle({ id, checked, onChange, title, text }: { id: string; checked: boolean; onChange: (v: boolean) => void; title: string; text: string }) {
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

/** Write or change one of the brand's own styles. Saved at once, apart from the settings form. */
function StyleDialog({ style, isNew, inUse, onClose, onSave, onDelete }: {
  style: SavedStyle; isNew: boolean; inUse: boolean; onClose: () => void; onSave: (s: SavedStyle) => Promise<void>; onDelete: () => void
}) {
  const [draft, setDraft] = useState(style)
  const [error, setError] = useState<Problem | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await onSave(draft)
    } catch (err: any) {
      setError(problem(err, 'Couldn’t save the style'))
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      busy={saving}
      title={isNew ? 'New style' : 'Edit style'}
      description={inUse ? 'The bot is using this style, so changes reach customers as soon as you save.' : undefined}
      footer={
        <>
          {!isNew && <Button variant="ghost" className="sm:mr-auto" onClick={onDelete} disabled={saving}>Delete</Button>}
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="style-form" variant="primary" loading={saving} disabled={!draft.name.trim() || !draft.text.trim()}>Save style</Button>
        </>
      }
    >
      <form id="style-form" onSubmit={submit} className="space-y-4">
        {error && <ErrorAlert problem={error} />}
        <Field label="Name" htmlFor="style-name">
          <Input id="style-name" autoFocus required maxLength={40} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Eid sale" />
        </Field>
        <Field label="How should the bot chat?" hint={`Tone, words to use or avoid, how long replies are. ${draft.text.length} of ${MAX_NOTES} characters`} htmlFor="style-text">
          <Textarea
            id="style-text"
            rows={5}
            required
            maxLength={MAX_NOTES}
            value={draft.text}
            onChange={(e) => setDraft({ ...draft, text: e.target.value })}
            placeholder="Talk like a polite shopkeeper from Lahore. Greet with “Assalam o alaikum”, keep replies to two sentences and use one emoji at most."
          />
        </Field>
      </form>
    </Modal>
  )
}

export default function BotSettings({ userUuid }: { userUuid: string }) {
  const toast = useToast()
  const confirm = useConfirm()
  const [editing, setEditing] = useState<SavedStyle | null>(null)
  const [saved, setSaved] = useState<Settings | null>(null)
  const [form, setForm] = useState<Settings | null>(null)
  const [error, setError] = useState<Problem | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback((): Promise<void> =>
    getBotSettings(userUuid)
      .then((s) => { setSaved(s); setForm(s); setError(null) })
      .catch((e) => setError(problem(e, 'Couldn’t load the bot’s settings', load)))
  , [userUuid])
  useEffect(() => { load() }, [load])

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setForm((f) => (f ? { ...f, [key]: value } : f))
  const changedKeys = form && saved ? FORM_KEYS.filter((k) => (form[k] || '') !== (saved[k] || '')) : []
  const missingDetails = !!form?.ask_payment && !form.payment_details?.trim()

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!form) return
    setSaving(true)
    setError(null)
    try {
      const { style, custom_style_id } = form
      const next = await saveBotSettings(userUuid, {
        ...Object.fromEntries(changedKeys.map((k) => [k, form[k]])),
        ...(changedKeys.includes('style') || changedKeys.includes('custom_style_id') ? { style, custom_style_id } : {}),
      })
      setSaved(next)
      setForm(next)
      toast.success('Bot settings saved', 'Try them in the test chat.')
    } catch (err: any) {
      setError(problem(err, 'Couldn’t save the bot’s settings'))
    } finally {
      setSaving(false)
    }
  }

  const isNew = !!editing && !form?.saved_styles.some((s) => s.id === editing.id)

  /** Save the list on its own; whatever else is being changed in the form stays as it is */
  const saveStyles = async (saved_styles: SavedStyle[], pick: Partial<Settings>, also: Partial<Settings> = {}) => {
    const next = await saveBotSettings(userUuid, { saved_styles, ...also })
    setSaved(next)
    setForm((f) => (f ? { ...f, saved_styles: next.saved_styles, ...pick } : next))
    setEditing(null)
  }

  const saveStyle = async (style: SavedStyle) => {
    const list = form!.saved_styles
    await saveStyles(isNew ? [...list, style] : list.map((s) => (s.id === style.id ? style : s)), isNew ? { style: 'custom', custom_style_id: style.id } : {})
    toast.success('Style saved', isNew ? 'Click Save to start using it.' : undefined)
  }

  const removeStyle = async (style: SavedStyle) => {
    setEditing(null)
    const inUse = saved?.custom_style_id === style.id
    const ok = await confirm({
      title: `Delete “${style.name}”?`,
      description: inUse ? 'The bot is using this style. It will switch to Friendly.' : 'This can’t be undone.',
      confirmLabel: 'Delete',
      danger: true,
    })
    if (!ok) return
    try {
      const friendly = { style: 'friendly', custom_style_id: null } as const
      await saveStyles(form!.saved_styles.filter((s) => s.id !== style.id), form!.custom_style_id === style.id ? friendly : {}, inUse ? { style: 'friendly' } : {})
      toast.success('Style deleted')
    } catch (err: any) {
      toast.error('Couldn’t delete the style', err.message)
    }
  }

  return (
    <section aria-labelledby="style">
      <h2 id="style" className="font-semibold text-ink">How it talks</h2>
      <p className="text-sm text-muted">Pick the voice that fits your shop. Customers are always answered in their own language.</p>

      {error && <ErrorAlert problem={error} className="mt-3" />}
      <Reveal className="mt-4" loading={!form} failed={!!error} skeleton={<StylesSkeleton />}>
        {() => form && (
        <form onSubmit={save}>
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
                  className={cardClass(form.style === s.value)}
                >
                  <span className="flex items-center gap-2.5 text-sm font-semibold text-ink">
                    <input type="radio" name="style" value={s.value} checked={form.style === s.value} onChange={() => setForm({ ...form, style: s.value, custom_style_id: null })} className="w-4 h-4 accent-brand" />
                    {s.label}
                  </span>
                  <span className="block mt-2.5 rounded-2xl rounded-bl-md bg-brand-soft text-ink text-sm px-3 py-2">{s.sample}</span>
                </label>
              ))}
              {form.saved_styles.map((s) => (
                <div key={s.id} className="relative">
                  <label className={cn(cardClass(form.custom_style_id === s.id), 'h-full')}>
                    <span className="flex items-center gap-2.5 pr-9 text-sm font-semibold text-ink">
                      <input type="radio" name="style" value={s.id} checked={form.custom_style_id === s.id} onChange={() => setForm({ ...form, style: 'custom', custom_style_id: s.id })} className="shrink-0 w-4 h-4 accent-brand" />
                      <span className="min-w-0 break-words">{s.name}</span>
                    </span>
                    <span className="mt-2.5 text-sm text-muted break-words line-clamp-2">{s.text}</span>
                  </label>
                  <Button variant="ghost" size="icon-sm" icon={Edit} className="absolute top-2 right-2" aria-label={`Edit ${s.name}`} title="Edit" onClick={() => setEditing(s)} />
                </div>
              ))}
            </div>
          </fieldset>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <Button size="sm" icon={Plus} disabled={!form.available || form.saved_styles.length >= MAX_SAVED} onClick={() => setEditing({ id: `s${Date.now().toString(36)}`, name: '', text: '' })}>New style</Button>
            <p className="text-[13px] text-muted">
              {form.saved_styles.length >= MAX_SAVED ? `You have ${MAX_SAVED} styles of your own, the most you can save.` : 'Describe in your own words how the bot should chat.'}
            </p>
          </div>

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
              text="Sends a WhatsApp message when you mark an order confirmed, preparing, out for delivery, completed or cancelled. With a WhatsApp Business number, this only works within 24 hours of the customer’s last message."
            />
            <Toggle
              id="remind-unconfirmed"
              checked={form.remind_unconfirmed}
              onChange={(v) => set('remind_unconfirmed', v)}
              title="Remind customers who didn’t confirm"
              text="One WhatsApp message, about 3 hours after an order summary got no answer. Only between 9 am and 9 pm, and never to someone who replied STOP."
            />
          </div>

          <h3 className="mt-6 font-semibold text-ink">Payment</h3>
          <div className="mt-1 divide-y divide-line border-y border-line">
            <Toggle
              id="ask-payment"
              checked={form.ask_payment}
              onChange={(v) => set('ask_payment', v)}
              title="Send my payment details after each order"
              text="The customer is asked for a screenshot. It appears with the order, and you decide whether the money arrived."
            />
            {form.ask_payment && (
              <>
                <Field label="How customers can pay you" hint={`Sent exactly as you write it. ${(form.payment_details || '').length} of ${MAX_NOTES} characters`} className="py-4" htmlFor="payment-details">
                  <Textarea
                    id="payment-details"
                    rows={3}
                    maxLength={MAX_NOTES}
                    required
                    value={form.payment_details || ''}
                    onChange={(e) => set('payment_details', e.target.value)}
                    placeholder={'Easypaisa: 0300 0000000, Tee House\nMeezan Bank: PK00 MEZN 0000 0000 0000 0000'}
                  />
                </Field>
                <Toggle
                  id="allow-cod"
                  checked={form.allow_cod}
                  onChange={(v) => set('allow_cod', v)}
                  title="Cash on delivery is fine too"
                  text="The message then says customers can also pay when the order arrives."
                />
              </>
            )}
          </div>

          {/* Follows the page while something is unsaved, so a style picked at the top can be saved right there */}
          <div className={cn('mt-4 flex flex-wrap items-center gap-2', changedKeys.length > 0 && 'sticky bottom-0 z-10 border-t border-line bg-surface py-3')}>
            {changedKeys.length > 0 && <p role="status" className="mr-auto text-sm font-medium text-ink">Not saved yet</p>}
            {changedKeys.length > 0 && <Button onClick={() => setForm(saved)} disabled={saving}>Undo changes</Button>}
            <Button type="submit" variant="primary" loading={saving} disabled={!changedKeys.length || missingDetails || !form.available || (form.style === 'custom' && !form.custom_style_id)}>Save</Button>
          </div>
        </form>
      )}
      </Reveal>
      {/* Outside the form above: a form can't sit inside another */}
      {editing && (
        <StyleDialog key={editing.id} style={editing} isNew={isNew} inUse={saved?.custom_style_id === editing.id} onClose={() => setEditing(null)} onSave={saveStyle} onDelete={() => removeStyle(editing)} />
      )}
    </section>
  )
}
