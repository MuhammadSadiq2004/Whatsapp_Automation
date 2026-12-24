'use client'

import { useState } from 'react'
import { saveBotSettings, type BotSettings, type ProductSettings as Settings } from '@/lib/botSettingsApi'
import { Alert, Button, Modal, plural } from '@/components/ui'
import { useToast } from '@/components/ui/feedback'
import { Toggle } from '@/components/BotSettings'

/** How the bot uses the product list. Mounted only while open, so it always starts from what is saved. */
export default function ProductSettings({ userUuid, settings, outOfStock, onClose, onSaved }: {
  userUuid: string; settings: BotSettings; outOfStock: number; onClose: () => void; onSaved: (s: BotSettings) => void
}) {
  const toast = useToast()
  const { track_stock, send_photos, suggest_products } = settings
  const [form, setForm] = useState<Settings>({ track_stock, send_photos, suggest_products })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const changed = (Object.keys(form) as (keyof Settings)[]).some((k) => form[k] !== settings[k])

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      onSaved(await saveBotSettings(userUuid, form))
      toast.success('Product settings saved', 'Try them in the test chat.')
      onClose()
    } catch (err: any) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      busy={saving}
      title="Product settings"
      description="How the bot sells what is on your list."
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button variant="primary" onClick={save} loading={saving} disabled={!changed}>Save</Button>
        </>
      }
    >
      {error && <Alert tone="danger" className="mb-3">{error}</Alert>}
      <div className="divide-y divide-line -my-3">
        <div>
          <Toggle
            id="track-stock"
            checked={form.track_stock}
            onChange={(v) => setForm({ ...form, track_stock: v })}
            title="Track stock"
            text="The bot won’t sell more than you have. Each order lowers the stock, and cancelling an order puts it back."
          />
          {form.track_stock && !settings.track_stock && outOfStock > 0 && (
            <Alert tone="warn" className="mb-3">
              {plural(outOfStock, 'product')} {outOfStock === 1 ? 'is' : 'are'} at 0, so the bot will say {outOfStock === 1 ? 'it’s' : 'they’re'} sold out.
            </Alert>
          )}
        </div>
        <Toggle
          id="send-photos"
          checked={form.send_photos}
          onChange={(v) => setForm({ ...form, send_photos: v })}
          title="Send photos"
          text="Customers who ask about a product get its photo with the price and description. When this is off, they get text only."
        />
        <Toggle
          id="suggest-products"
          checked={form.suggest_products}
          onChange={(v) => setForm({ ...form, suggest_products: v })}
          title="Suggest another product"
          text="When a customer asks about a product, the bot may mention one that goes with it, once in a chat."
        />
      </div>
    </Modal>
  )
}
