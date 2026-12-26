'use client'

import { useMemo, useState } from 'react'
import { categoryOf, saveCategories, suggestCategories, type Product } from '@/lib/whatsappApi'
import { Alert, ErrorAlert, Button, Input, Modal, plural } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { useToast } from '@/components/ui/feedback'

interface Row { key: string; name: string; ids: string[] }

const rowsFrom = (products: Product[]): Row[] => {
  const byName = new Map<string, string[]>()
  for (const p of products) {
    const name = categoryOf(p)
    if (name) byName.set(name, [...(byName.get(name) || []), p.id])
  }
  return Array.from(byName, ([name, ids]) => ({ key: name, name, ids })).sort((a, b) => b.ids.length - a.ids.length)
}

/** Rename, merge and fill categories. Mounted only while open, so it always starts from what is saved. */
export default function ProductCategories({ userUuid, products, onClose, onSaved }: {
  userUuid: string; products: Product[]; onClose: () => void; onSaved: () => Promise<void>
}) {
  const toast = useToast()
  const [rows, setRows] = useState(() => rowsFrom(products))
  const [busy, setBusy] = useState<'sorting' | 'saving' | null>(null)
  const [error, setError] = useState<Problem | null>(null)
  const [sorted, setSorted] = useState(false)

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])
  const placed = useMemo(() => new Set(rows.flatMap((r) => r.ids)), [rows])
  const left = products.filter((p) => !placed.has(p.id))

  // Only what differs from the saved list is sent
  const changes = rows
    .map((r) => ({ name: r.name.trim(), ids: r.ids.filter((id) => byId.has(id) && categoryOf(byId.get(id)!) !== r.name.trim()) }))
    .filter((r) => r.ids.length)

  const sort = async () => {
    setBusy('sorting')
    setError(null)
    try {
      const found = await suggestCategories(userUuid)
      setRows((current) => {
        const next = current.map((r) => ({ ...r }))
        for (const c of found) {
          const ids = c.ids.filter((id) => !placed.has(id))
          const row = next.find((r) => r.name.trim().toLowerCase() === c.name.toLowerCase())
          if (row) row.ids = [...row.ids, ...ids]
          else if (ids.length) next.push({ key: `new-${c.name}`, name: c.name, ids })
        }
        return next.sort((a, b) => b.ids.length - a.ids.length)
      })
      setSorted(true)
    } catch (err: any) {
      setError(problem(err, 'Couldn’t sort the products'))
    } finally {
      setBusy(null)
    }
  }

  const save = async () => {
    setBusy('saving')
    setError(null)
    try {
      const changed = await saveCategories(userUuid, changes)
      await onSaved()
      toast.success('Categories saved', `${plural(changed, 'product')} updated.`)
      onClose()
    } catch (err: any) {
      setError(problem(err, 'Couldn’t save the categories'))
      setBusy(null)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      busy={!!busy}
      title="Categories"
      description="When someone asks what you sell, the bot offers these first instead of the whole list."
      footer={
        <>
          <Button onClick={onClose} disabled={!!busy}>Cancel</Button>
          <Button variant="primary" onClick={save} loading={busy === 'saving'} disabled={!changes.length || !!busy}>Save</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <ErrorAlert problem={error} />}

        {left.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {sorted
                ? `${plural(left.length, 'product')} didn’t clearly fit. The bot lists ${left.length === 1 ? 'it' : 'them'} under “Other”, or you can edit ${left.length === 1 ? 'it' : 'each one'}.`
                : `${plural(left.length, 'product')} without a category.`}
            </p>
            {!sorted && <Button variant={rows.length ? 'secondary' : 'primary'} onClick={sort} loading={busy === 'sorting'} disabled={!!busy}>Sort with AI</Button>}
          </div>
        )}
        <p role="status" className={busy === 'sorting' ? 'text-[13px] text-muted' : 'sr-only'}>
          {busy === 'sorting' ? 'Reading your product names. This can take a minute.' : sorted ? 'Sorted. Check the categories, then save.' : ''}
        </p>
        {sorted && changes.length > 0 && <Alert tone="info">Nothing is saved yet. Check the products in each category, then save.</Alert>}

        {rows.length > 0 && (
          <div>
            <p className="text-[13px] text-muted mb-2">Give two categories the same name to join them. Clear a name to remove the category; its products stay.</p>
            <ul className="divide-y divide-line border-y border-line">
              {rows.map((r) => (
                <li key={r.key} className="py-2.5">
                  <Input
                    value={r.name}
                    maxLength={40}
                    disabled={!!busy}
                    aria-label={`Name of category ${r.key.replace(/^new-/, '')}`}
                    onChange={(e) => setRows(rows.map((x) => (x.key === r.key ? { ...x, name: e.target.value } : x)))}
                  />
                  <details className="mt-1.5">
                    <summary className="text-[13px] text-muted cursor-pointer w-fit">{plural(r.ids.length, 'product')}</summary>
                    <ul className="mt-1.5 max-h-48 overflow-y-auto text-[13px] text-ink space-y-1" tabIndex={0} aria-label={`Products in ${r.name || 'this category'}`}>
                      {r.ids.map((id) => <li key={id} className="break-words">{byId.get(id)?.name}</li>)}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  )
}
