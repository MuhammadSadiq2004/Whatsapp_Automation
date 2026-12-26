'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { getUserEmail } from '@/lib/auth'
import {
  categoryOf,
  createProduct,
  deleteProduct,
  getProducts,
  updateProduct,
  type Product,
  type ProductInput,
} from '@/lib/whatsappApi'
import { getBotSettings, type BotSettings } from '@/lib/botSettingsApi'
import { getShopify, type ShopifyStatus } from '@/lib/shopifyApi'
import ProductCategories from '@/components/ProductCategories'
import ProductSettings from '@/components/ProductSettings'
import ShopifyConnection, { shopifySummary } from '@/components/ShopifyConnection'
import WebsiteImport from '@/components/WebsiteImport'
import { Edit, Image as ImageIcon, Package, Plus, Settings, ShoppingBag, Trash2, Upload } from '@/components/Icons'
import {
  Alert, Badge, Button, EmptyState, Field, Input, ErrorAlert, Reveal, Modal, PageHeader, SearchInput, Segmented, Select, Textarea, cn,
} from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { ProductsSkeleton } from '@/components/ui/skeletons'
import { useConfirm, useToast } from '@/components/ui/feedback'

const PAGE = 100
const NONE = ' none' // can't clash with a real name, those are trimmed
const stockOf = (p: Product) => p.stock_quantity ?? p.stock ?? 0
const fromShopify = (p: Product) => !!p.shopify_variant_id
const soldOut = (p: Product) => stockOf(p) === 0 && !p.always_in_stock
const currencyOf = (p: Product) => (p.metadata && typeof p.metadata.currency === 'string' ? p.metadata.currency : '')
const priceText = (p: Product) =>
  `${currencyOf(p) ? `${currencyOf(p)} ` : ''}${Number(p.price).toLocaleString('en-US', { maximumFractionDigits: 2 })}`

/** Only sold out gets a badge: when many products run low, a column of badges says nothing. */
function StockBadge({ product, onPhoto }: { product: Product; onPhoto?: boolean }) {
  const stock = stockOf(product)
  if (product.always_in_stock) return onPhoto ? <Badge>Always in stock</Badge> : <span className="text-[13px] text-muted whitespace-nowrap">Always in stock</span>
  if (stock === 0) return <Badge tone="danger" dot>Out of stock</Badge>
  if (stock < 10 && !onPhoto) return <span className="text-[13px] font-medium text-warn-ink tabular-nums whitespace-nowrap">{stock} left</span>
  if (onPhoto) return <Badge tone={stock < 10 ? 'warn' : 'neutral'}>{stock} {stock < 10 ? 'left' : 'in stock'}</Badge>
  return <span className="text-[13px] text-muted tabular-nums whitespace-nowrap">{stock} in stock</span>
}

interface FormState {
  name: string
  price: string
  stock: string
  currency: string
  category: string
  description: string
  image_url: string
}

const emptyForm = (currency = ''): FormState => ({ name: '', price: '', stock: '0', currency, category: '', description: '', image_url: '' })

function ProductDialog({ open, initial, title, tracksStock, linked, categories, onClose, onSave }: {
  open: boolean
  /** Comes from Shopify, so only the category can be set */
  linked: boolean
  initial: FormState
  title: string
  tracksStock: boolean
  categories: string[]
  onClose: () => void
  onSave: (input: ProductInput | Pick<ProductInput, 'category'>) => Promise<void>
}) {
  const [form, setForm] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<Problem | null>(null)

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
      await onSave(linked ? { category: form.category.trim() } : {
        name: form.name.trim(),
        price: Number(form.price),
        stock_quantity: form.stock === '' ? 0 : Number(form.stock),
        currency: form.currency.trim(),
        category: form.category.trim(),
        description: form.description.trim(),
        image_url: form.image_url.trim(),
      })
    } catch (err: any) {
      setError(problem(err, 'Couldn’t save the product'))
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={saving}
      title={title}
      description={linked ? 'This product comes from Shopify. Change its name, price, stock and photo there; only the category is set here.' : 'Customers order by name, and the bot always uses the price you set here.'}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button variant="primary" loading={saving} onClick={() => submit()}>{linked ? 'Save category' : 'Save product'}</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {!linked && <>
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
          <Field label="In stock" htmlFor="p-stock" hint={tracksStock ? 'At 0 the bot says it’s sold out and takes no orders for it.' : 'The bot still takes orders at 0. To stop that, turn on Track stock in Settings.'}>
            <Input id="p-stock" value={form.stock} onChange={set('stock')} type="number" min="0" step="1" inputMode="numeric" />
          </Field>
        </>}
        <Field label="Category" htmlFor="p-cat" optional hint="With 9 or more products in at least 2 categories, the bot offers the categories first.">
          <Input id="p-cat" list="p-cats" value={form.category} onChange={set('category')} maxLength={40} placeholder="e.g. Shirts" autoFocus={linked} />
        </Field>
        <datalist id="p-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        {!linked && <>
          <Field label="Description" htmlFor="p-desc" optional hint="Material, sizes, colours… The bot uses this to answer questions.">
            <Textarea id="p-desc" value={form.description} onChange={set('description')} rows={3} maxLength={2000} />
          </Field>
          <Field label="Image link" htmlFor="p-img" optional>
            <Input id="p-img" value={form.image_url} onChange={set('image_url')} type="url" placeholder="https://…" />
          </Field>
        </>}
        {error && <ErrorAlert problem={error} />}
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
  const [error, setError] = useState<Problem | null>(null)
  const [search, setSearch] = useState('')
  const [view, setView] = useState<'grid' | 'table'>('table')
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [settings, setSettings] = useState<BotSettings | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [visible, setVisible] = useState(PAGE)
  const [category, setCategory] = useState('') // '' all, NONE without one
  const [showCategories, setShowCategories] = useState(false)
  const [shopify, setShopify] = useState<ShopifyStatus | null>(null)
  const [shopifyFor, setShopifyFor] = useState<string | null>(null) // open when not null: the address to start with

  const load = useCallback(async (): Promise<void> => {
    if (!userUuid) return
    try {
      const response = await getProducts(userUuid)
      setProducts(response.data)
      setLoading(false)
      setError(null)
    } catch (err: any) {
      setError(problem(err, 'Couldn’t load your products', load))
    }
  }, [userUuid])

  useEffect(() => {
    load()
    const saved = localStorage.getItem('products-view')
    if (saved === 'table' || saved === 'grid') setView(saved)
  }, [load])

  // The list works without these, so a failure only shows when Settings is opened
  const loadSettings = useCallback(() => getBotSettings(userUuid).then((s) => { setSettings(s); return s }), [userUuid])
  useEffect(() => { if (userUuid) loadSettings().catch(() => {}) }, [userUuid, loadSettings])

  // Like the settings: the list works without it
  useEffect(() => { if (userUuid) getShopify(userUuid).then(setShopify).catch(() => {}) }, [userUuid])

  // While Shopify is being read, look again every 2 seconds and show the products as soon as it is done
  const syncing = !!shopify?.store?.syncing
  useEffect(() => {
    if (!syncing) return
    const timer = setInterval(() => {
      getShopify(userUuid).then((next) => {
        setShopify(next)
        if (!next.store?.syncing) { load(); loadSettings().catch(() => {}) }
      }).catch(() => {})
    }, 2000)
    return () => clearInterval(timer)
  }, [syncing, userUuid, load, loadSettings])

  const openShopify = useCallback(async (shop = '') => {
    try {
      setShopify(await getShopify(userUuid))
      setShopifyFor(shop)
    } catch (err: any) {
      toast.error('Couldn’t check the Shopify connection', err.message)
    }
  }, [userUuid, toast])

  // Coming back from Shopify: /dashboard/products?shopify=<shop address>
  useEffect(() => {
    const shop = new URLSearchParams(window.location.search).get('shopify')
    if (shop === null || !userUuid) return
    window.history.replaceState(null, '', window.location.pathname)
    openShopify(shop)
  }, [userUuid, openShopify])

  const openSettings = async () => {
    try {
      // Read again: they may have been changed in another tab
      await loadSettings()
      setShowSettings(true)
    } catch (err: any) {
      toast.error('Couldn’t load the settings', err.message)
    }
  }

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
    return products.filter((p) =>
      (!category || categoryOf(p) === (category === NONE ? '' : category)) &&
      (!q || p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q)))
  }, [products, search, category])

  const categories = useMemo(() => Array.from(new Set(products.map(categoryOf).filter(Boolean))).sort((a, b) => a.localeCompare(b)), [products])
  // The chosen one may be gone after a rename
  useEffect(() => { if (category && category !== NONE && !categories.includes(category)) setCategory('') }, [category, categories])

  const names = useMemo(() => new Set(products.map((p) => p.name.trim().toLowerCase())), [products])

  // Without any pictures, compact cards beat a wall of empty picture boxes
  const showPictures = products.some((p) => p.image_url)
  const outOfStock = products.filter(soldOut).length

  const save = async (input: ProductInput | Pick<ProductInput, 'category'>) => {
    if (editing === 'new') {
      const added = input as ProductInput
      await createProduct(userUuid, added)
      toast.success(`Added ${added.name}`)
    } else if (editing) {
      const { name } = await updateProduct(userUuid, editing.id, input)
      toast.success(`Saved ${name}`)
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
          category: categoryOf(editing),
          description: editing.description || '',
          image_url: editing.image_url || '',
        }
      : emptyForm(usualCurrency)

  const actions = (p: Product) => (
    <div className="flex gap-1">
      <Button size="icon-sm" variant="ghost" onClick={() => setEditing(p)} aria-label={`${fromShopify(p) ? 'Set the category of' : 'Edit'} ${p.name}`}><Edit className="w-4 h-4" /></Button>
      {!fromShopify(p) && <Button size="icon-sm" variant="ghost" loading={deleting === p.id} onClick={() => remove(p)} aria-label={`Delete ${p.name}`} className="hover:text-danger-ink">
        {deleting !== p.id && <Trash2 className="w-4 h-4" />}
      </Button>}
    </div>
  )

  return (
    <div>
      <PageHeader
        title="Products"
        description="What the bot can sell. Order prices always come from this list."
        actions={
          <>
            <Button icon={Settings} onClick={openSettings}>Settings</Button>
            <Button icon={ShoppingBag} onClick={() => openShopify()}>Shopify</Button>
            <Button icon={Upload} onClick={() => setImporting(true)}>Import</Button>
            <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>Add product</Button>
          </>
        }
      />

      {error && <ErrorAlert problem={error} className="mb-4" />}

      {shopify?.store?.status === 'needs_reconnect' ? (
        <Alert tone="warn" className="mb-4" title="Your Shopify shop needs to be connected again" action={<Button size="sm" onClick={() => openShopify()}>Connect again</Button>}>
          Prices and stock aren’t updated, and new orders wait until you do.
        </Alert>
      ) : shopify?.store ? (
        <p className="mb-4 text-sm text-muted" role="status">{shopifySummary(shopify)}</p>
      ) : null}

      <Reveal loading={loading} failed={!!error} skeleton={<ProductsSkeleton cards={view === 'grid'} />}>
        {() => (
          <>
      {products.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <SearchInput value={search} onChange={setSearch} placeholder={`Search ${products.length} products`} className="w-full sm:w-72" />
          <p className="text-sm text-muted">
            {products.length} product{products.length === 1 ? '' : 's'}
            {outOfStock > 0 && <>, <span className="text-danger-ink">{outOfStock} out of stock</span></>}
          </p>
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            {categories.length > 0 && (
              <Select aria-label="Category" value={category} onChange={(e) => { setCategory(e.target.value); setVisible(PAGE) }} className="w-full sm:w-44">
                <option value="">All categories</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                <option value={NONE}>No category</option>
              </Select>
            )}
            <Button onClick={() => setShowCategories(true)}>Categories</Button>
            <Segmented
              size="sm"
              label="View"
              value={view}
              onChange={changeView}
              items={[
                { value: 'table', label: 'Table' },
                { value: 'grid', label: 'Cards' },
              ]}
            />
          </div>
        </div>
      )}

      {products.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products yet"
          action={
            <>
              <Button variant="primary" icon={Upload} onClick={() => setImporting(true)}>Import products</Button>
              <Button icon={ShoppingBag} onClick={() => openShopify()}>Connect Shopify</Button>
              <Button icon={Plus} onClick={() => setEditing('new')}>Add a product</Button>
            </>
          }
        >
          Add what you sell so the bot can quote prices and take orders.
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState icon={Package} title="No matches" compact>{search ? <>No products match “{search}”.</> : 'No products here.'}</EmptyState>
      ) : view === 'table' ? (
        <div className="relative overflow-x-auto border-t border-line">
          <table className="w-full text-sm">
            <thead className="text-left text-[13px] text-muted border-b border-line">
              <tr>
                <th className="py-2.5 pr-3 font-medium sm:w-[44%]">Product</th>
                {categories.length > 0 && <th className="px-3 py-2.5 font-medium hidden md:table-cell">Category</th>}
                <th className="px-3 py-2.5 font-medium hidden sm:table-cell">Stock</th>
                <th className="px-3 py-2.5 font-medium text-right">Price</th>
                <th className="pl-3 py-2.5"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.slice(0, visible).map((p) => (
                <tr key={p.id} className="hover:bg-subtle/60">
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-3">
                      {showPictures && <span className="w-10 h-10 rounded-lg bg-subtle overflow-hidden flex items-center justify-center shrink-0">
                        {p.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.image_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                        ) : (
                          <Package className="w-4 h-4 text-faint" />
                        )}
                      </span>}
                      <span className="min-w-0">
                        <button onClick={() => setEditing(p)} className="tap block text-left font-medium text-ink break-words underline-offset-4 decoration-line-strong hover:underline">{p.name}</button>
                        {(categoryOf(p) || p.description) && <span className="block text-[13px] text-muted line-clamp-1">{categoryOf(p) && <span className="md:hidden">{categoryOf(p)}{p.description && ': '}</span>}{p.description}</span>}
                        <span className="sm:hidden block mt-1"><StockBadge product={p} /></span>
                      </span>
                    </div>
                  </td>
                  {categories.length > 0 && <td className="px-3 py-3 hidden md:table-cell text-muted">{categoryOf(p) || '–'}</td>}
                  <td className="px-3 py-3 hidden sm:table-cell"><StockBadge product={p} /></td>
                  <td className="px-3 py-3 text-right text-[15px] font-semibold text-ink tabular-nums whitespace-nowrap">{priceText(p)}</td>
                  <td className="pl-3 py-3"><div className="flex justify-end">{actions(p)}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
          {shown.slice(0, visible).map((p) => {
            return (
              <li key={p.id} className="card overflow-hidden flex flex-col group">
                {showPictures && <button onClick={() => setEditing(p)} className="relative aspect-[4/3] bg-subtle flex items-center justify-center overflow-hidden" aria-label={`Edit ${p.name}`}>
                  {p.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <ImageIcon className="w-8 h-8 text-faint" />
                  )}
                  <span className="absolute top-2.5 left-2.5"><StockBadge product={p} onPhoto /></span>
                </button>}
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-[15px] font-semibold text-ink break-words pt-1">{p.name}</h2>
                    {actions(p)}
                  </div>
                  {p.description && <p className="text-sm text-muted mt-1 line-clamp-2">{p.description}</p>}
                  <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                    <p className={cn('text-lg font-semibold tabular-nums', soldOut(p) ? 'text-muted' : 'text-ink')}>{priceText(p)}</p>
                    {!showPictures && <StockBadge product={p} />}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
          </>
        )}
      </Reveal>

      {!loading && shown.length > visible && (
        <div className="mt-4 text-center">
          <Button onClick={() => setVisible((n) => n + PAGE)}>Show {Math.min(PAGE, shown.length - visible)} more</Button>
        </div>
      )}

      <WebsiteImport open={importing} userUuid={userUuid} existingNames={names} onClose={() => setImporting(false)} onSaved={load} />
      {showSettings && settings && (
        <ProductSettings userUuid={userUuid} settings={settings} outOfStock={outOfStock} onClose={() => setShowSettings(false)} onSaved={setSettings} />
      )}
      {shopifyFor !== null && shopify && (
        <ShopifyConnection
          userUuid={userUuid}
          status={shopify}
          shop={shopifyFor}
          onClose={() => setShopifyFor(null)}
          onChange={(next) => { setShopify(next); if (!next.store) load() }}
        />
      )}
      {showCategories && (
        <ProductCategories userUuid={userUuid} products={products} onClose={() => setShowCategories(false)} onSaved={load} />
      )}
      <ProductDialog
        open={!!editing}
        tracksStock={!!settings?.track_stock}
        linked={!!editing && editing !== 'new' && fromShopify(editing)}
        categories={categories}
        title={editing === 'new' ? 'Add a product' : editing ? `Edit ${editing.name}` : ''}
        initial={initial}
        onClose={() => setEditing(null)}
        onSave={save}
      />
    </div>
  )
}
