'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { getUserEmail } from '@/lib/auth'
import {
  createProduct,
  deleteProduct,
  getProducts,
  updateProduct,
  type Product,
  type ProductInput,
} from '@/lib/whatsappApi'
import { Edit, FileSpreadsheet, Image as ImageIcon, LayoutDashboard, Menu, Package, Plus, Trash2 } from '@/components/Icons'
import {
  Alert, Badge, Button, ButtonLink, EmptyState, Field, Input, LoadingRows, Modal, PageHeader, SearchInput, Segmented, Textarea, cn,
} from '@/components/ui'
import { useConfirm, useToast } from '@/components/ui/feedback'

const stockOf = (p: Product) => p.stock_quantity ?? p.stock ?? 0
const currencyOf = (p: Product) => (p.metadata && typeof p.metadata.currency === 'string' ? p.metadata.currency : '')
const priceText = (p: Product) =>
  `${currencyOf(p) ? `${currencyOf(p)} ` : ''}${Number(p.price).toLocaleString('en-US', { maximumFractionDigits: 2 })}`

function StockBadge({ stock }: { stock: number }) {
  if (stock === 0) return <Badge tone="danger" dot>Out of stock</Badge>
  if (stock < 10) return <Badge tone="warn" dot>{stock} left</Badge>
  return <Badge tone="ok" dot>{stock} in stock</Badge>
}

interface FormState {
  name: string
  price: string
  stock: string
  currency: string
  description: string
  image_url: string
}

const emptyForm = (currency = ''): FormState => ({ name: '', price: '', stock: '0', currency, description: '', image_url: '' })

function ProductDialog({ open, initial, title, onClose, onSave }: {
  open: boolean
  initial: FormState
  title: string
  onClose: () => void
  onSave: (input: ProductInput) => Promise<void>
}) {
  const [form, setForm] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setForm(initial)
      setError(null)
      setSaving(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await onSave({
        name: form.name.trim(),
        price: Number(form.price),
        stock_quantity: form.stock === '' ? 0 : Number(form.stock),
        currency: form.currency.trim(),
        description: form.description.trim(),
        image_url: form.image_url.trim(),
      })
    } catch (err: any) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={saving}
      title={title}
      description="Customers order by name, and the bot always uses the price you set here."
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button variant="primary" loading={saving} onClick={() => submit()}>Save product</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name" htmlFor="p-name">
          <Input id="p-name" value={form.name} onChange={set('name')} required maxLength={200} placeholder="e.g. Classic Tee" autoFocus />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Price" htmlFor="p-price" className="col-span-2">
            <Input id="p-price" value={form.price} onChange={set('price')} required type="number" min="0" step="0.01" inputMode="decimal" placeholder="1500" />
          </Field>
          <Field label="Currency" htmlFor="p-cur">
            <Input id="p-cur" value={form.currency} onChange={set('currency')} maxLength={8} placeholder="Rs." />
          </Field>
        </div>
        <Field label="In stock" htmlFor="p-stock" hint="At 0 the bot tells customers it's sold out.">
          <Input id="p-stock" value={form.stock} onChange={set('stock')} type="number" min="0" step="1" inputMode="numeric" />
        </Field>
        <Field label="Description" htmlFor="p-desc" optional hint="Material, sizes, colours… The bot uses this to answer questions.">
          <Textarea id="p-desc" value={form.description} onChange={set('description')} rows={3} maxLength={2000} />
        </Field>
        <Field label="Image link" htmlFor="p-img" optional>
          <Input id="p-img" value={form.image_url} onChange={set('image_url')} type="url" placeholder="https://…" />
        </Field>
        {error && <Alert tone="danger">{error}</Alert>}
        {/* Enter in a field submits */}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

export default function ProductsPage() {
  const toast = useToast()
  const confirm = useConfirm()
  const [userUuid] = useState(() => getUserEmail())
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [view, setView] = useState<'grid' | 'table'>('grid')
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!userUuid) return
    try {
      const response = await getProducts(userUuid)
      if (response.success) setProducts(response.data)
      setError(null)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [userUuid])

  useEffect(() => {
    load()
    const saved = localStorage.getItem('products-view')
    if (saved === 'table' || saved === 'grid') setView(saved)
  }, [load])

  const changeView = (v: 'grid' | 'table') => {
    setView(v)
    localStorage.setItem('products-view', v)
  }

  // New products default to the currency most products already use
  const usualCurrency = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of products) if (currencyOf(p)) counts.set(currencyOf(p), (counts.get(currencyOf(p)) || 0) + 1)
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || ''
  }, [products])

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return q ? products.filter((p) => p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q)) : products
  }, [products, search])

  // Without any pictures, compact cards beat a wall of empty picture boxes
  const showPictures = products.some((p) => p.image_url)
  const outOfStock = products.filter((p) => stockOf(p) === 0).length

  const save = async (input: ProductInput) => {
    if (editing === 'new') {
      await createProduct(userUuid, input)
      toast.success(`Added ${input.name}`)
    } else if (editing) {
      await updateProduct(userUuid, editing.id, input)
      toast.success(`Saved ${input.name}`)
    }
    setEditing(null)
    await load()
  }

  const remove = async (p: Product) => {
    const ok = await confirm({
      title: `Delete ${p.name}?`,
      description: "Customers won't be able to order it any more. Past orders keep their details.",
      confirmLabel: 'Delete product',
      danger: true,
    })
    if (!ok) return
    setDeleting(p.id)
    try {
      await deleteProduct(userUuid, p.id)
      setProducts((list) => list.filter((x) => x.id !== p.id))
      toast.success(`Deleted ${p.name}`)
    } catch (err: any) {
      toast.error('Couldn’t delete the product', err.message)
    } finally {
      setDeleting(null)
    }
  }

  const initial: FormState =
    editing && editing !== 'new'
      ? {
          name: editing.name,
          price: String(editing.price),
          stock: String(stockOf(editing)),
          currency: currencyOf(editing),
          description: editing.description || '',
          image_url: editing.image_url || '',
        }
      : emptyForm(usualCurrency)

  const actions = (p: Product) => (
    <div className="flex gap-1">
      <Button size="icon-sm" variant="ghost" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}><Edit className="w-4 h-4" /></Button>
      <Button size="icon-sm" variant="ghost" loading={deleting === p.id} onClick={() => remove(p)} aria-label={`Delete ${p.name}`} className="hover:text-danger-ink">
        {deleting !== p.id && <Trash2 className="w-4 h-4" />}
      </Button>
    </div>
  )

  return (
    <div>
      <PageHeader
        title="Products"
        description="What the bot can sell. Prices always come from here, never from the AI."
        actions={
          <>
            <ButtonLink href="/dashboard/upload" icon={FileSpreadsheet}>Import a spreadsheet</ButtonLink>
            <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>Add product</Button>
          </>
        }
      />

      {error && <Alert tone="danger" className="mb-4" onDismiss={() => setError(null)}>{error}</Alert>}

      {products.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <SearchInput value={search} onChange={setSearch} placeholder={`Search ${products.length} products`} className="w-full sm:w-72" />
          <p className="text-sm text-muted">
            {products.length} product{products.length === 1 ? '' : 's'}
            {outOfStock > 0 && <> · <span className="text-danger-ink">{outOfStock} out of stock</span></>}
          </p>
          <div className="sm:ml-auto">
            <Segmented
              size="sm"
              label="View"
              value={view}
              onChange={changeView}
              items={[
                { value: 'grid', label: <span className="flex items-center gap-1.5"><LayoutDashboard className="w-3.5 h-3.5" /> Cards</span> },
                { value: 'table', label: <span className="flex items-center gap-1.5"><Menu className="w-3.5 h-3.5" /> Table</span> },
              ]}
            />
          </div>
        </div>
      )}

      {loading ? (
        <div className="card"><LoadingRows rows={4} /></div>
      ) : products.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Package}
            title="No products yet"
            action={
              <>
                <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>Add a product</Button>
                <ButtonLink href="/dashboard/upload" icon={FileSpreadsheet}>Import a CSV file</ButtonLink>
              </>
            }
          >
            Add what you sell so the bot can quote prices and take orders.
          </EmptyState>
        </div>
      ) : shown.length === 0 ? (
        <div className="card"><EmptyState icon={Package} title="No matches" compact>No products match “{search}”.</EmptyState></div>
      ) : view === 'table' ? (
        <div className="card relative overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs font-medium text-muted border-b border-line">
              <tr>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium text-right">Price</th>
                <th className="px-4 py-3 font-medium">Stock</th>
                <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((p) => (
                <tr key={p.id} className="hover:bg-subtle/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="w-9 h-9 rounded-lg bg-subtle ring-1 ring-inset ring-line overflow-hidden flex items-center justify-center shrink-0">
                        {p.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.image_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                        ) : (
                          <Package className="w-4 h-4 text-faint" />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-medium text-ink truncate max-w-xs">{p.name}</span>
                        {p.description && <span className="block text-xs text-muted truncate max-w-xs">{p.description}</span>}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-ink tabular-nums whitespace-nowrap">{priceText(p)}</td>
                  <td className="px-4 py-3"><StockBadge stock={stockOf(p)} /></td>
                  <td className="px-4 py-3 text-right">{actions(p)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
          {shown.map((p) => {
            const stock = stockOf(p)
            return (
              <li key={p.id} className="card overflow-hidden flex flex-col group">
                {showPictures && <button onClick={() => setEditing(p)} className="relative aspect-[4/3] bg-subtle flex items-center justify-center overflow-hidden" aria-label={`Edit ${p.name}`}>
                  {p.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image_url} alt="" className="w-full h-full object-cover transition-transform group-hover:scale-[1.02]" loading="lazy" />
                  ) : (
                    <ImageIcon className="w-8 h-8 text-faint" />
                  )}
                  <span className="absolute top-2.5 left-2.5"><StockBadge stock={stock} /></span>
                </button>}
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-[15px] font-semibold text-ink break-words pt-1">{p.name}</h2>
                    {actions(p)}
                  </div>
                  {p.description && <p className="text-sm text-muted mt-1 line-clamp-2">{p.description}</p>}
                  <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                    <p className={cn('text-lg font-semibold tabular-nums', stock === 0 ? 'text-muted' : 'text-ink')}>{priceText(p)}</p>
                    {!showPictures && <StockBadge stock={stock} />}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <ProductDialog
        open={!!editing}
        title={editing === 'new' ? 'Add a product' : editing ? `Edit ${editing.name}` : ''}
        initial={initial}
        onClose={() => setEditing(null)}
        onSave={save}
      />
    </div>
  )
}
