'use client'

/**
 * Shared UI building blocks. Every dashboard page uses these so spacing,
 * colors and behaviour stay the same everywhere. Colors are semantic tokens
 * (see src/index.css), so light and dark mode come for free.
 */
import Link from 'next/link'
import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ComponentType,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import type { Problem } from '@/lib/errors'
import { AlertTriangle, ArrowRight, CheckCircle, Info, Loader, X, XCircle } from '../Icons'

export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')

type IconType = ComponentType<{ className?: string }>

/* ------------------------------------------------------------------ Button */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft'
type Size = 'sm' | 'md' | 'lg' | 'xl' | 'icon' | 'icon-sm'

const buttonBase =
  'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors select-none whitespace-nowrap disabled:opacity-50 disabled:pointer-events-none active:opacity-80 tap'

const variants: Record<Variant, string> = {
  primary: 'bg-brand text-on-brand hover:bg-brand-strong',
  secondary: 'bg-surface text-ink border border-line-strong hover:bg-subtle',
  ghost: 'text-muted hover:bg-subtle hover:text-ink',
  danger: 'bg-danger text-white hover:bg-danger/90',
  soft: 'bg-brand-soft text-brand-ink hover:bg-brand-soft/70',
}

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-9 px-3.5 text-sm',
  lg: 'h-11 px-5 text-[15px]',
  xl: 'h-12 px-6 text-base font-semibold', // the main step on a public page
  icon: 'h-9 w-9 tap-icon',
  'icon-sm': 'h-8 w-8 tap-icon',
}

export const buttonClass = (variant: Variant = 'secondary', size: Size = 'md', className?: string) =>
  cn(buttonBase, variants[variant], sizes[size], className)

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: IconType
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', loading, icon: Icon, className, children, disabled, type = 'button', ...rest },
  ref
) {
  const iconSize = size === 'sm' || size === 'icon-sm' ? 'w-4 h-4' : 'w-[18px] h-[18px]'
  return (
    <button ref={ref} type={type} disabled={disabled || loading} className={buttonClass(variant, size, className)} {...rest}>
      {loading ? <Loader className={cn(iconSize, 'animate-spin')} /> : Icon ? <Icon className={iconSize} /> : null}
      {children}
    </button>
  )
})

export function ButtonLink({
  href, variant = 'secondary', size = 'md', icon: Icon, className, children, external, label,
}: {
  href: string; variant?: Variant; size?: Size; icon?: IconType; className?: string; children?: ReactNode; external?: boolean
  /** What it does, for links that show only an icon */
  label?: string
}) {
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-[18px] h-[18px]'
  const inner = (
    <>
      {Icon && <Icon className={iconSize} />}
      {children}
    </>
  )
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className={buttonClass(variant, size, className)}>{inner}</a>
  ) : (
    <Link href={href} aria-label={label} title={label} className={buttonClass(variant, size, className)}>{inner}</Link>
  )
}

/* -------------------------------------------------------------------- Card */

export function Card({ className, children, as: Tag = 'section' }: { className?: string; children: ReactNode; as?: 'section' | 'div' | 'article' | 'li' }) {
  return <Tag className={cn('card', className)}>{children}</Tag>
}

export function CardHeader({
  title, description, action, className,
}: { title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start gap-3 px-5 pt-5 pb-4', className)}>
      <div className="flex-1 min-w-0">
        <h2 className="text-[15px] font-semibold text-ink leading-6">{title}</h2>
        {description && <p className="text-sm text-muted mt-0.5">{description}</p>}
      </div>
      {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
    </div>
  )
}

/* ------------------------------------------------------------------- Badge */

export type Tone = 'neutral' | 'brand' | 'ok' | 'warn' | 'danger' | 'info' | 'violet'

const toneClass: Record<Tone, string> = {
  neutral: 'bg-subtle text-muted',
  brand: 'bg-brand-soft text-brand-ink',
  ok: 'bg-ok-soft text-ok-ink',
  warn: 'bg-warn-soft text-warn-ink',
  danger: 'bg-danger-soft text-danger-ink',
  info: 'bg-info-soft text-info-ink',
  violet: 'bg-violet-soft text-violet-ink',
}
const dotClass: Record<Tone, string> = {
  neutral: 'bg-faint', brand: 'bg-brand', ok: 'bg-ok', warn: 'bg-warn', danger: 'bg-danger', info: 'bg-info', violet: 'bg-violet',
}

export function Badge({ tone = 'neutral', dot, children, className }: { tone?: Tone; dot?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', toneClass[tone], className)}>
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full', dotClass[tone])} />}
      {children}
    </span>
  )
}

/* -------------------------------------------------------------- PageHeader */

export function PageHeader({
  title, description, actions, back,
}: { title: ReactNode; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 mb-6">
      <div className="min-w-0 flex-1 basis-56">
        {back && (
          <Link href={back.href} className="tap inline-flex items-center gap-1 mb-1 text-sm text-muted hover:text-ink transition-colors">
            <ArrowRight className="w-4 h-4 rotate-180" /> {back.label}
          </Link>
        )}
        <h1 className="display text-[1.75rem] leading-tight sm:text-[2rem]">{title}</h1>
        {description && <p className="text-sm text-muted mt-1 max-w-2xl text-pretty">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 max-w-full">{actions}</div>}
    </header>
  )
}

/* -------------------------------------------------------------- EmptyState */

export function EmptyState({
  icon: Icon, title, children, action, className, compact,
}: { icon?: IconType; title: ReactNode; children?: ReactNode; action?: ReactNode; className?: string; compact?: boolean }) {
  return (
    <div className={cn('flex flex-col items-center text-center', compact ? 'py-8 px-4' : 'py-14 px-6', className)}>
      {Icon && (
        <div className="slip-shadow paper-white -rotate-3 mb-5" aria-hidden>
          <div className="slip flex items-center justify-center w-14 h-[4.25rem] pb-2 bg-surface text-brand-ink"><Icon className="w-6 h-6" /></div>
        </div>
      )}
      <p className="text-[15px] font-semibold text-ink">{title}</p>
      {children && <div className="text-sm text-muted mt-1 max-w-sm text-balance">{children}</div>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}

/* ------------------------------------------------------------------ Fields */

// Tells the control inside a <Field> which hint or error belongs to it
const FieldContext = createContext<{ describedBy?: string; invalid?: boolean }>({})

/** Accessibility props every form control picks up from its <Field>. */
export function useFieldProps() {
  const { describedBy, invalid } = useContext(FieldContext)
  return { 'aria-describedby': describedBy, 'aria-invalid': invalid || undefined }
}

export function Field({
  label, hint, error, children, htmlFor, optional, className,
}: { label: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; htmlFor?: string; optional?: boolean; className?: string }) {
  const noteId = useId()
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink mb-1.5">
        {label}
        {optional && <span className="ml-1 font-normal text-faint">(optional)</span>}
      </label>
      <FieldContext.Provider value={{ describedBy: error || hint ? noteId : undefined, invalid: !!error }}>
        {children}
      </FieldContext.Provider>
      {error ? (
        <p id={noteId} className="text-[13px] text-danger-ink mt-1.5" role="alert">{error}</p>
      ) : hint ? (
        <p id={noteId} className="text-[13px] text-muted mt-1.5">{hint}</p>
      ) : null}
    </div>
  )
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn('field', className)} {...useFieldProps()} {...rest} />
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn('field', className)} {...useFieldProps()} {...rest} />
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cn('field pr-8', className)} {...useFieldProps()} {...rest}>
      {children}
    </select>
  )
})

export function SearchInput({ value, onChange, placeholder = 'Search…', className, label }: {
  value: string; onChange: (v: string) => void; placeholder?: string; className?: string; label?: string
}) {
  return (
    <div className={cn('relative', className)}>
      <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-faint pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
        <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label || placeholder}
        className="field pl-9 h-9"
      />
    </div>
  )
}

/* -------------------------------------------------------------- Segmented */

export interface SegmentItem<T extends string> {
  value: T
  label: ReactNode
  count?: number
  tone?: Tone
}

export function Segmented<T extends string>({
  items, value, onChange, label, size = 'md',
}: { items: SegmentItem<T>[]; value: T; onChange: (v: T) => void; label: string; size?: 'sm' | 'md' }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full overflow-x-auto [scrollbar-width:none] rounded-lg bg-subtle p-0.5">
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'tap inline-flex items-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors focus-visible:-outline-offset-2',
              size === 'sm' ? 'px-2.5 h-7 text-xs' : 'px-3 h-8 text-[13px]',
              active ? 'bg-surface text-ink ring-1 ring-inset ring-line-strong' : 'text-muted hover:text-ink'
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span
                className={cn(
                  'min-w-[18px] h-[18px] px-1 rounded-full text-xs font-semibold tabular-nums inline-flex items-center justify-center',
                  item.tone === 'danger' && item.count > 0 ? 'bg-danger text-white' : 'bg-line text-ink'
                )}
              >
                {item.count > 99 ? '99+' : item.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ Modal */

export function Modal({
  open, onClose, title, description, children, footer, size = 'md', busy,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  /** While true, Esc and clicking outside don't close it */
  busy?: boolean
}) {
  const panel = useRef<HTMLDivElement>(null)
  const titleId = useId()
  // Kept in a ref: parents pass a new onClose on every render, and re-running
  // the effect below would move the cursor back to the first field while typing
  const latest = useRef({ onClose, busy })
  useEffect(() => { latest.current = { onClose, busy } })

  // Remember what opened the dialog, to focus it again on close. Done while rendering,
  // because autoFocus inside the dialog has already moved the focus when effects run.
  const opener = useRef<Element | null>(null)
  const wasOpen = useRef(false)
  if (open !== wasOpen.current && typeof document !== 'undefined') {
    if (open) opener.current = document.activeElement
    wasOpen.current = open
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      // With a confirm box on top of a form, only the top one reacts
      const dialogs = document.querySelectorAll('[role="dialog"]')
      if (dialogs[dialogs.length - 1] !== panel.current) return
      if (e.key === 'Escape' && !latest.current.busy) latest.current.onClose()
      if (e.key === 'Tab' && panel.current) {
        // Keep keyboard focus inside the dialog
        const nodes = panel.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')
        if (!nodes.length) return
        const first = nodes[0], last = nodes[nodes.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // Focus the first field, or the dialog itself, unless autoFocus already chose one
    requestAnimationFrame(() => {
      if (panel.current?.contains(document.activeElement)) return
      const target = panel.current?.querySelector<HTMLElement>('input:not([disabled]),select,textarea') || panel.current
      target?.focus()
    })
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      if (opener.current instanceof HTMLElement) opener.current.focus()
    }
  }, [open])

  if (!open || typeof document === 'undefined') return null
  const width = size === 'sm' ? 'max-w-md' : size === 'lg' ? 'max-w-2xl' : 'max-w-lg'

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-black/50 animate-in" onClick={() => !busy && onClose()} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn('relative w-full bg-surface rounded-t-2xl sm:rounded-2xl shadow-pop ring-1 ring-line flex flex-col max-h-[92vh] animate-in focus:outline-none', width)}
      >
        <div className="flex items-start gap-3 px-5 pt-5 pb-3">
          <div className="flex-1 min-w-0">
            <h2 id={titleId} className="text-base font-semibold text-ink">{title}</h2>
            {description && <p className="text-sm text-muted mt-1">{description}</p>}
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose} disabled={busy} aria-label="Close" className="-mr-1.5 -mt-1">
            <X className="w-4 h-4" />
          </Button>
        </div>
        {children && <div className="px-5 pb-4 overflow-y-auto">{children}</div>}
        {footer && <div className="px-5 py-3.5 border-t border-line flex flex-col-reverse sm:flex-row sm:justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body
  )
}

/* ------------------------------------------------------------------- Stat */

/** Figures side by side in one panel, so they read as a set. */
export function StatRow({ children, label }: { children: ReactNode; label: string }) {
  return (
    <section aria-label={label} className="grid grid-cols-2 xl:grid-cols-4 gap-px rounded-xl border border-line bg-line overflow-hidden">
      {children}
    </section>
  )
}

export function Stat({
  label, value, hint, href, alert, loading,
}: {
  label: ReactNode; value: ReactNode; hint?: ReactNode; href?: string; loading?: boolean
  /** Something here needs attention. Color is used only for this. */
  alert?: boolean
}) {
  const body = (
    <>
      <p className="text-[13px] text-muted">{label}</p>
      {loading ? <><Skeleton className="h-7 w-20 my-1.5" /><Skeleton className="h-3.5 w-28 max-w-full mt-2 mb-[3.5px]" /></> : (
        <>
          <p className="display text-2xl sm:text-[1.75rem] leading-9 tabular-nums mt-0.5">{value}</p>
          {hint && <p className={cn('text-[13px] mt-0.5', alert ? 'text-danger-ink font-medium' : 'text-muted')}>{hint}</p>}
        </>
      )}
    </>
  )
  return href ? (
    <Link href={href} className="block bg-surface px-4 py-4 transition-colors hover:bg-subtle focus-visible:-outline-offset-2">{body}</Link>
  ) : (
    <div className="bg-surface px-4 py-4">{body}</div>
  )
}

/* ------------------------------------------------------- Loading pieces */

export function Spinner({ className, label = 'Loading' }: { className?: string; label?: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-sm text-muted">
      <Loader className={cn('w-4 h-4 animate-spin', className)} />
      <span className="sr-only">{label}</span>
    </span>
  )
}

/** One placeholder block. Shapes that match real content are in ./skeletons. */
export function Skeleton({ className }: { className?: string }) {
  return <span className={cn('bone block rounded-md', className)} aria-hidden />
}

const NOTICED_MS = 200 // anything faster was never seen as loading
const SLOW_MS = 8000
const REVEAL_MS = 1200 // a little longer than .reveal-edge in index.css

/**
 * Shows `skeleton` while loading. When the content is ready, a wide, soft edge passes over it
 * and turns the skeleton into the content. Use one for a whole page, so it all appears in one movement. With `failed` it shows neither: the error is on the page.
 */
export function Reveal({
  loading, failed, skeleton, children, className, fill,
}: {
  loading: boolean
  failed?: boolean
  skeleton: ReactNode
  children: () => ReactNode
  className?: string
  /** Takes the height that is left in a column, like an open chat */
  fill?: boolean
}) {
  const [phase, setPhase] = useState<'loading' | 'reveal' | 'still'>(loading ? 'loading' : 'still')
  const [slow, setSlow] = useState(false)
  const since = useRef(0)
  const waiting = loading && !failed
  const column = fill && 'flex-1 min-h-0 flex flex-col'

  if (loading && phase !== 'loading') setPhase('loading')
  if (!loading && phase === 'loading') setPhase(since.current && Date.now() - since.current > NOTICED_MS ? 'reveal' : 'still')

  useEffect(() => {
    if (!waiting) return
    since.current = Date.now()
    const timer = setTimeout(() => setSlow(true), SLOW_MS)
    return () => {
      since.current = 0
      setSlow(false)
      clearTimeout(timer)
    }
  }, [waiting])

  // By the clock, not by the end of the animation: a browser that skips it must not leave the page covered
  useEffect(() => {
    if (phase !== 'reveal') return
    const timer = setTimeout(() => setPhase('still'), REVEAL_MS)
    return () => clearTimeout(timer)
  }, [phase])

  if (loading) {
    if (failed) return null
    return (
      <div role="status" className={cn(column)}>
        <span className="sr-only">Loading</span>
        <div className={cn('skeleton', column, className)}>{skeleton}</div>
        {slow && <p className="py-4 text-sm text-muted animate-in">Still loading. Your internet may be slow, so give it a few more seconds.</p>}
      </div>
    )
  }
  return (
    <div className={cn(column, phase === 'reveal' && 'reveal')}>
      <div className={cn(column, className, phase === 'reveal' && 'reveal-in')}>{children()}</div>
      {phase === 'reveal' && (
        <div className={cn('reveal-cover', fill && 'h-full')} aria-hidden>
          <div className="reveal-edge">
            <div className="reveal-still"><div className={cn(fill && 'h-full', className)}>{skeleton}</div></div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ Alert */

export function Alert({
  tone = 'info', title, children, action, onDismiss, className,
}: { tone?: 'info' | 'ok' | 'warn' | 'danger'; title?: ReactNode; children?: ReactNode; action?: ReactNode; onDismiss?: () => void; className?: string }) {
  const Icon = tone === 'ok' ? CheckCircle : tone === 'danger' ? XCircle : tone === 'warn' ? AlertTriangle : Info
  const styles = {
    info: 'bg-info-soft text-info-ink',
    ok: 'bg-ok-soft text-ok-ink',
    warn: 'bg-warn-soft text-warn-ink',
    danger: 'bg-danger-soft text-danger-ink',
  }[tone]
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-xl p-3.5 text-sm', styles, className)}>
      <Icon className="w-[18px] h-[18px] shrink-0 mt-px" />
      <div className="flex-1 min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(!!title && "mt-0.5")}>{children}</div>}
        {action && <div className="mt-2.5 flex flex-wrap gap-2">{action}</div>}
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="shrink-0 -m-1.5 p-1.5 h-fit rounded-md hover:bg-black/5 dark:hover:bg-white/10" aria-label="Dismiss">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}

/** What failed, why, and what to do about it. Loads again by itself when the internet is back. */
export function ErrorAlert({ problem, onDismiss, className }: { problem: Problem; onDismiss?: () => void; className?: string }) {
  const { title, why, fix, retry, connection } = problem
  const [busy, setBusy] = useState(false)
  const again = useCallback(async () => {
    setBusy(true)
    try { await retry?.() } finally { setBusy(false) }
  }, [retry])

  useEffect(() => {
    if (!retry || !connection) return
    window.addEventListener('online', again)
    return () => window.removeEventListener('online', again)
  }, [retry, connection, again])

  return (
    <Alert
      tone="danger"
      title={title}
      className={className}
      // Without the content there is nothing to go back to
      onDismiss={retry ? undefined : onDismiss}
      action={retry && <Button size="sm" loading={busy} onClick={again}>Try again</Button>}
    >
      <p className="break-words">{why}</p>
      {fix && <p className="mt-1 font-medium">{fix}</p>}
    </Alert>
  )
}

/* ---------------------------------------------------------- Small helpers */

export function Avatar({ name, size = 'md', className }: { name: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const parts = (name || '?').trim().split(/\s+/).filter(Boolean)
  // Unnamed customers are shown by phone number: use its last two digits
  const letters = /^\+?\d+$/.test(name || '')
    ? name.slice(-2)
    : ((parts[0]?.[0] || '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
  const dims = size === 'sm' ? 'w-7 h-7 text-xs' : size === 'lg' ? 'w-11 h-11 text-sm' : 'w-9 h-9 text-xs'
  return (
    <span className={cn('shrink-0 rounded-full bg-subtle text-muted font-semibold flex items-center justify-center', dims, className)} aria-hidden>
      {letters}
    </span>
  )
}

/** "3 minutes ago" style text */
export function timeAgo(iso: string | number | Date) {
  const then = new Date(iso).getTime()
  const s = Math.round((Date.now() - then) / 1000)
  if (s < 45) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  if (d < 7) return `${d} d ago`
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`
