'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  cancelWebsiteImport, getWebsiteImport, saveWebsiteImport, startWebsiteImport, type WebsiteImport as Import,
} from '@/lib/websiteImportApi'
import Link from 'next/link'
import { Package } from '@/components/Icons'
import { Alert, Button, Field, Input, ErrorAlert, Reveal, Modal, Spinner, plural } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { FormSkeleton } from '@/components/ui/skeletons'
import { useToast } from '@/components/ui/feedback'

const PAGE = 100

/** Three steps in one dialog: the address, reading the site, choosing what to add. */
export default function WebsiteImport({ open, userUuid, existingNames, onClose, onSaved }: {
  open: boolean
  userUuid: string
  /** Lowercase names already in Products: these are updated, not added twice */
  existingNames: Set<string>
  onClose: () => void
  onSaved: () => void
}) {
  const toast = useToast()
  const [job, setJob] = useState<Import | null>(null)
  const [url, setUrl] = useState('')
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const [currency, setCurrency] = useState('')
  const [stock, setStock] = useState('10')
  const [visible, setVisible] = useState(PAGE)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Problem | null>(null)

  const show = (next: Import) => {
    setJob(next)
    if (next.address) setUrl(next.address)
    if (next.state !== 'ready') return
    // Anything uncertain starts unticked
    setPicked(new Set((next.products || []).filter((p) => !p.note).map((p) => p.id)))
    setCurrency(next.currency || '')
    setVisible(PAGE)
  }

  // An import keeps going while this is closed, so pick up where it is
  useEffect(() => {
    if (!open) return
    let active = true
    setError(null)
    setJob(null)
    getWebsiteImport(userUuid)
      .then((next) => active && show(next))
      .catch((err) => { if (active) { setJob({ state: 'none' }); setError(problem(err, 'Couldn’t check for an earlier import')) } })
    return () => { active = false }
  }, [open, userUuid])

  useEffect(() => {
    if (!open || job?.state !== 'reading') return
    let active = true
    const timer = setTimeout(() => {
      getWebsiteImport(userUuid)
        .then((next) => { if (active) { setError(null); show(next.state === 'none' ? { state: 'failed', error: 'The import stopped before it finished. Start it again.' } : next) } })
        // A new object, so the next try is scheduled
        .catch(() => { if (active) { setError({ title: 'We lost the connection', why: 'Your internet may have dropped. The import goes on without you, and we keep checking.' }); setJob((j) => (j ? { ...j } : j)) } })
    }, 1500)
    return () => { active = false; clearTimeout(timer) }
  }, [open, userUuid, job])

  // The ones to check come first
  const products = useMemo(() => [...(job?.products || [])].sort((a, b) => Number(!!b.note) - Number(!!a.note)), [job])
  const toCheck = products.filter((p) => p.note).length
  const updates = products.filter((p) => picked.has(p.id) && existingNames.has(p.name.toLowerCase())).length

  const run = async (failed: string, action: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try { await action() } catch (err: any) { setError(problem(err, failed)) } finally { setBusy(false) }
  }

  const start = (e?: FormEvent) => {
    e?.preventDefault()
    run('Couldn’t read this website', async () => show(await startWebsiteImport(userUuid, url)))
  }

  const startOver = () => run('Couldn’t stop the import', async () => {
    await cancelWebsiteImport(userUuid)
    setJob({ state: 'none' })
  })

  const save = () => run('Couldn’t add the products', async () => {
    const quantity = Number(stock)
    if (stock.trim() === '' || !Number.isInteger(quantity) || quantity < 0) throw new Error('Stock must be a whole number, 0 or more')
    const done = await saveWebsiteImport(userUuid, { ids: Array.from(picked), stock: quantity, currency: currency.trim() })
    toast.success(
      [done.imported && `Added ${plural(done.imported, 'product')}`, done.updated && `updated ${done.updated}`].filter(Boolean).join(', ') || 'Nothing changed',
      done.skipped ? `${plural(done.skipped, 'product')} couldn’t be saved.` : undefined
    )
    onSaved()
    onClose()
  })

  const toggle = (id: number) => setPicked((set) => {
    const next = new Set(set)
    if (!next.delete(id)) next.add(id)
    return next
  })

  const state = job?.state
  const ready = state === 'ready' || state === 'saving'
  const missing = !ready || !job ? [] : [
    job.partial && 'We stopped before the end of the website, so some products may be missing.',
    job.failed ? `${plural(job.failed, 'page')} couldn’t be opened.` : null,
    job.unpriced ? `${plural(job.unpriced, 'page')} had a product without a price, so it was left out.` : null,
    job.repeated ? `${plural(job.repeated, 'product')} had the same name as another one and a different price. Only the first was kept.` : null,
  ].filter(Boolean)

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={busy && ready}
      size={ready ? 'lg' : 'md'}
      title={ready ? `${plural(products.length, 'product')} found on ${job?.site}` : state === 'reading' ? 'Import from your website' : 'Import products'}
      description={ready ? 'Nothing is added until you say so. Untick what you don’t want to sell on WhatsApp.' : 'Give your shop’s address and we read the names, prices, photos and descriptions.'}
      footer={
        ready ? (
          <>
            <Button onClick={startOver} disabled={busy} className="sm:mr-auto">Use another website</Button>
            <Button variant="primary" onClick={save} loading={busy} disabled={!picked.size}>Add {plural(picked.size, 'product')}</Button>
          </>
        ) : state === 'reading' ? (
          <>
            <Button onClick={startOver} loading={busy}>Stop</Button>
            <Button variant="primary" onClick={onClose}>Keep going in the background</Button>
          </>
        ) : (
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="primary" onClick={() => start()} loading={busy} disabled={!job || !url.trim()}>Find products</Button>
          </>
        )
      }
    >
      {error && <ErrorAlert problem={error} className="mb-4" />}

      {!job ? (
        <Reveal loading skeleton={<FormSkeleton fields={1} />}>{() => null}</Reveal>
      ) : state === 'reading' ? (
        <div className="flex items-start gap-3 py-3">
          <Spinner label="Reading your website" />
          <div className="min-w-0">
            <p className="font-medium text-ink break-words">Reading {job.address}</p>
            <p className="text-sm text-muted mt-0.5 tabular-nums" aria-live="polite">
              {job.found ? `${plural(job.found, 'product')} found so far` : 'Looking for products'}{job.pages ? `, ${plural(job.pages, 'page')} read` : ''}
            </p>
            <p className="text-sm text-muted mt-2">This can take up to 5 minutes. You can close this window and come back.</p>
          </div>
        </div>
      ) : !ready ? (
        <form onSubmit={start}>
          {state === 'failed' && !error && <Alert tone="danger" title="Couldn’t read this website" className="mb-4">{job.error}</Alert>}
          <Field label="Website address" htmlFor="site-url" hint="Use your own shop, or one you have permission to copy from.">
            <Input id="site-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="www.yourshop.com" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} maxLength={2000} required autoFocus />
          </Field>
          <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
          <p className="mt-5 pt-4 border-t border-line text-sm text-muted">
            Have a CSV file instead? <Link href="/dashboard/upload" className="font-medium text-brand-ink underline underline-offset-2">Upload it in Knowledge base</Link>
          </p>
        </form>
      ) : (
        <>
          {missing.length > 0 && (
            <Alert tone="warn" className="mb-4">{missing.map((m) => <p key={String(m)}>{m}</p>)}</Alert>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Currency" htmlFor="site-cur" hint="Shown before each price.">
              <Input id="site-cur" value={currency} onChange={(e) => setCurrency(e.target.value)} maxLength={8} placeholder="Rs." />
            </Field>
            <Field label="Stock for available products" htmlFor="site-stock" hint="Websites rarely show the number.">
              <Input id="site-stock" value={stock} onChange={(e) => setStock(e.target.value)} type="number" min="0" step="1" inputMode="numeric" />
            </Field>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line-strong pb-2.5 text-sm">
            <label className="flex items-center gap-3 font-medium text-ink cursor-pointer">
              <input
                type="checkbox"
                className="checkbox"
                checked={picked.size === products.length}
                ref={(box) => { if (box) box.indeterminate = picked.size > 0 && picked.size < products.length }}
                onChange={(e) => setPicked(new Set(e.target.checked ? products.map((p) => p.id) : []))}
              />
              {picked.size} of {products.length} chosen
            </label>
            <span className="text-muted">
              {[updates && `${updates} already in your list will be updated`, toCheck && `${toCheck} to check first`].filter(Boolean).join(', ')}
            </span>
          </div>

          <ul className="divide-y divide-line">
            {products.slice(0, visible).map((p) => (
              <li key={p.id}>
                <label className="flex items-center gap-3 py-2.5 cursor-pointer">
                  <input type="checkbox" className="checkbox shrink-0" checked={picked.has(p.id)} onChange={() => toggle(p.id)} />
                  <span className="w-10 h-10 rounded-lg bg-subtle overflow-hidden flex items-center justify-center shrink-0">
                    {p.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.image_url} alt="" className="w-full h-full object-cover" loading="lazy" referrerPolicy="no-referrer" />
                    ) : (
                      <Package className="w-4 h-4 text-faint" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-medium text-ink break-words">{p.name}</span>
                    {p.note ? (
                      <span className="block text-[13px] text-warn-ink">{p.note}</span>
                    ) : (
                      p.description && <span className="block text-[13px] text-muted line-clamp-1">{p.description}</span>
                    )}
                  </span>
                  <span className="text-right text-sm shrink-0">
                    <span className="block font-medium text-ink tabular-nums">{p.price.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>
                    {p.available === false && <span className="block text-[13px] text-danger-ink">Sold out</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {products.length > visible && (
            <Button className="mt-3 w-full" onClick={() => setVisible((n) => n + PAGE)}>Show {Math.min(PAGE, products.length - visible)} more</Button>
          )}
        </>
      )}
    </Modal>
  )
}
