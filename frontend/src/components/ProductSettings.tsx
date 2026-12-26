'use client'

import { useEffect, useState } from 'react'
import { getPhotoSearchStatus, saveBotSettings, type BotSettings, type PhotoSearchStatus, type ProductSettings as Settings } from '@/lib/botSettingsApi'
import { Alert, ErrorAlert, Button, Modal, plural } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { useToast } from '@/components/ui/feedback'
import { Toggle } from '@/components/BotSettings'

/** How the bot uses the product list. Mounted only while open, so it always starts from what is saved. */
export default function ProductSettings({ userUuid, settings, outOfStock, onClose, onSaved }: {
  userUuid: string; settings: BotSettings; outOfStock: number; onClose: () => void; onSaved: (s: BotSettings) => void
}) {
  const toast = useToast()
  const { track_stock, send_photos, suggest_products, match_photos } = settings
  const [form, setForm] = useState<Settings>({ track_stock, send_photos, suggest_products, match_photos })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<Problem | null>(null)
  const [photos, setPhotos] = useState<PhotoSearchStatus | null>(null)
  const changed = (Object.keys(form) as (keyof Settings)[]).filter((k) => form[k] !== settings[k])

  // Photos are read in the background, so the count goes up while this is open
  useEffect(() => {
    const load = () => getPhotoSearchStatus(userUuid).then(setPhotos).catch(() => {})
    load()
    const timer = match_photos ? setInterval(load, 10000) : undefined
    return () => clearInterval(timer)
  }, [userUuid, match_photos])

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      onSaved(await saveBotSettings(userUuid, Object.fromEntries(changed.map((k) => [k, form[k]]))))
      toast.success('Product settings saved', 'Try them in the test chat.')
      onClose()
    } catch (err: any) {
      setError(problem(err, 'Couldn’t save the settings'))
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
          <Button variant="primary" onClick={save} loading={saving} disabled={!changed.length}>Save</Button>
        </>
      }
    >
      {error && <ErrorAlert problem={error} className="mb-3" />}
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
        <div>
          <Toggle
            id="match-photos"
            checked={form.match_photos}
            onChange={(v) => setForm({ ...form, match_photos: v })}
            title="Find products by picture"
            text="A customer sends a photo and the bot answers with the same product or similar ones. Each picture counts as one message. Your product photos and customers’ pictures go to Google’s AI for this. That can include a payment screenshot, to tell it from a product photo."
          />
          {form.match_photos && photos && (
            photos.total === 0 ? (
              <Alert tone="warn" className="mb-3">None of your products has a photo yet. Add photos first.</Alert>
            ) : settings.match_photos ? (
              <p className="pb-3 pl-[30px] text-[13px] text-muted" role="status">
                {photos.ready === photos.total ? `${plural(photos.total, 'product')} with a photo, all ready.` : `${photos.ready} of ${plural(photos.total, 'product')} ready.`}
                {photos.ready + photos.failed < photos.total && ' The rest are being read, about 60 a minute.'}
                {photos.failed > 0 && ` ${plural(photos.failed, 'photo')} couldn’t be read. Use a JPEG or PNG under 5 MB.`}
              </p>
            ) : (
              <p className="pb-3 pl-[30px] text-[13px] text-muted">{plural(photos.total, 'product')} with a photo. Reading them starts within a minute after you save.</p>
            )
          )}
        </div>
      </div>
    </Modal>
  )
}
