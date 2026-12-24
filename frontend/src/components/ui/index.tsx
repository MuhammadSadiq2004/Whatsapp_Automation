'use client'

/**
 * Shared UI building blocks. Every dashboard page uses these so spacing,
 * colors and behaviour stay the same everywhere. Colors are semantic tokens
 * (see src/index.css), so light and dark mode come for free.
 */
import Link from 'next/link'
import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type ComponentType,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, CheckCircle, Info, Loader, X, XCircle } from '../Icons'

export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')

type IconType = ComponentType<{ className?: string }>

/* ------------------------------------------------------------------ Button */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft' | 'onBrand'
type Size = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm'

const buttonBase =
  'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors select-none whitespace-nowrap disabled:opacity-50 disabled:pointer-events-none active:opacity-80 tap'

const variants: Record<Variant, string> = {
  primary: 'bg-brand text-white shadow-sm hover:bg-brand-strong',
  secondary: 'bg-surface text-ink border border-line shadow-sm hover:bg-subtle hover:border-line-strong',
  ghost: 'text-muted hover:bg-subtle hover:text-ink',
  danger: 'bg-danger text-white shadow-sm hover:bg-danger/90',
  soft: 'bg-brand-soft text-brand-ink hover:bg-brand-soft/70',
  // For use on a solid green band, in either theme
  onBrand: 'bg-white text-[#0b6a3b] shadow-sm hover:bg-white/90 focus-visible:outline-white',
}

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-9 px-3.5 text-sm',
  lg: 'h-11 px-5 text-[15px]',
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
  href, variant = 'secondary', size = 'md', icon: Icon, className, children, external,
}: { href: string; variant?: Variant; size?: Size; icon?: IconType; className?: string; children?: ReactNode; external?: boolean }) {
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-[18px] h-[18px]'
  const inner = (
    <>
      {Icon && <Icon className={iconSize} />}
      {children}
    </>
  )
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClass(variant, size, className)}>{inner}</a>
  ) : (
    <Link href={href} className={buttonClass(variant, size, className)}>{inner}</Link>
  )
}

/* -------------------------------------------------------------------- Card */

export function Card({ className, children, as: Tag = 'section' }: { className?: string; children: ReactNode; as?: 'section' | 'div' | 'article' | 'li' }) {
  return <Tag className={cn('card', className)}>{children}</Tag>
}

export function CardHeader({
  title, description, action, icon: Icon, className,
}: { title: ReactNode; description?: ReactNode; action?: ReactNode; icon?: IconType; className?: string }) {
  return (
    <div className={cn('flex items-start gap-3 px-5 pt-5 pb-4', className)}>
      {Icon && (
        <span className="mt-0.5 w-8 h-8 shrink-0 rounded-lg bg-subtle text-muted flex items-center justify-center">
          <Icon className="w-[18px] h-[18px]" />
        </span>
      )}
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
  neutral: 'bg-subtle text-muted ring-line',
  brand: 'bg-brand-soft text-brand-ink ring-brand/20',
  ok: 'bg-ok-soft text-ok-ink ring-ok/20',
  warn: 'bg-warn-soft text-warn-ink ring-warn/25',
  danger: 'bg-danger-soft text-danger-ink ring-danger/20',
  info: 'bg-info-soft text-info-ink ring-info/20',
  violet: 'bg-violet-soft text-violet-ink ring-violet/20',
}
const dotClass: Record<Tone, string> = {
  neutral: 'bg-faint', brand: 'bg-brand', ok: 'bg-ok', warn: 'bg-warn', danger: 'bg-danger', info: 'bg-info', violet: 'bg-violet',
}

export function Badge({ tone = 'neutral', dot, children, className }: { tone?: Tone; dot?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap', toneClass[tone], className)}>
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full', dotClass[tone])} />}
      {children}
    </span>
  )
}

export function CountPill({ value, tone = 'neutral', active }: { value: number; tone?: Tone; active?: boolean }) {
  return (
    <span
      className={cn(
        'min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold tabular-nums inline-flex items-center justify-center',
        active ? 'bg-white/20 text-current' : tone === 'danger' ? 'bg-danger text-white' : 'bg-subtle text-muted'
      )}
    >
      {value > 99 ? '99+' : value}
    </span>
  )
}

/* -------------------------------------------------------------- PageHeader */

export function PageHeader({
  title, description, actions, eyebrow,
}: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-6">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1.5">{eyebrow}</div>}
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        {description && <p className="text-sm text-muted mt-1 max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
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
        <span className="w-11 h-11 rounded-xl bg-subtle text-faint flex items-center justify-center mb-3 ring-1 ring-line">
          <Icon className="w-5 h-5" />
        </span>
      )}
      <p className="text-[15px] font-semibold text-ink">{title}</p>
      {children && <div className="text-sm text-muted mt-1 max-w-sm">{children}</div>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}

/* ------------------------------------------------------------------ Fields */

export function Field({
  label, hint, error, children, htmlFor, optional, className,
}: { label: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; htmlFor?: string; optional?: boolean; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink mb-1.5">
        {label}
        {optional && <span className="ml-1 font-normal text-faint">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-danger-ink mt-1.5" role="alert">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted mt-1.5">{hint}</p>
      ) : null}
    </div>
  )
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn('field', className)} {...rest} />
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn('field', className)} {...rest} />
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cn('field pr-8', className)} {...rest}>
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

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-50',
        checked ? 'bg-brand' : 'bg-line-strong'
      )}
    >
      <span className={cn('absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform', checked && 'translate-x-4')} />
    </button>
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
    <div role="group" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-lg bg-subtle p-1 ring-1 ring-inset ring-line">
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
              active ? 'bg-surface text-ink shadow-sm ring-1 ring-line' : 'text-muted hover:text-ink'
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span
                className={cn(
                  'min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-semibold tabular-nums inline-flex items-center justify-center',
                  item.tone === 'danger' && item.count > 0 ? 'bg-danger text-white' : active ? 'bg-subtle text-ink' : 'bg-line/70 text-muted'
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

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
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
      previous?.focus?.()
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
        {footer && <div className="px-5 py-3.5 border-t border-line bg-subtle/50 rounded-b-2xl flex flex-col-reverse sm:flex-row sm:justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body
  )
}

/* ------------------------------------------------------------------- Stat */

export function Stat({
  label, value, hint, icon: Icon, href, alert, loading,
}: {
  label: ReactNode; value: ReactNode; hint?: ReactNode; icon?: IconType; href?: string; loading?: boolean
  /** Something here needs attention. Color is used only for this. */
  alert?: boolean
}) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] font-medium text-muted">{label}</span>
        {Icon && <Icon className={cn('w-[18px] h-[18px]', alert ? 'text-danger-ink' : 'text-faint')} />}
      </div>
      {loading ? (
        <Skeleton className="h-8 w-20 mt-2" />
      ) : (
        <p className="text-[28px] leading-9 font-semibold tracking-tight text-ink tabular-nums mt-1">{value}</p>
      )}
      {hint && <p className={cn('text-xs mt-1', alert ? 'text-danger-ink font-medium' : 'text-muted')}>{hint}</p>}
    </>
  )
  return href ? (
    <Link href={href} className="card p-4 block transition-colors hover:border-line-strong hover:bg-subtle/50">
      {body}
    </Link>
  ) : (
    <div className="card p-4">{body}</div>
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

export function Skeleton({ className }: { className?: string }) {
  return <span className={cn('block rounded-md bg-subtle animate-pulse', className)} aria-hidden />
}

export function LoadingRows({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-5" role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="w-9 h-9 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ Alert */

export function Alert({
  tone = 'info', title, children, action, onDismiss, className,
}: { tone?: 'info' | 'ok' | 'warn' | 'danger'; title?: ReactNode; children?: ReactNode; action?: ReactNode; onDismiss?: () => void; className?: string }) {
  const Icon = tone === 'ok' ? CheckCircle : tone === 'danger' ? XCircle : tone === 'warn' ? AlertTriangle : Info
  const styles = {
    info: 'bg-info-soft text-info-ink ring-info/20',
    ok: 'bg-ok-soft text-ok-ink ring-ok/20',
    warn: 'bg-warn-soft text-warn-ink ring-warn/25',
    danger: 'bg-danger-soft text-danger-ink ring-danger/20',
  }[tone]
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-xl p-3.5 ring-1 ring-inset text-sm', styles, className)}>
      <Icon className="w-[18px] h-[18px] shrink-0 mt-px" />
      <div className="flex-1 min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(!!title && "mt-0.5", "opacity-90")}>{children}</div>}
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

/* ---------------------------------------------------------- Small helpers */

export function Avatar({ name, size = 'md', className }: { name: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const parts = (name || '?').trim().split(/\s+/).filter(Boolean)
  // Unnamed customers are shown by phone number: use its last two digits
  const letters = /^\+?\d+$/.test(name || '')
    ? name.slice(-2)
    : ((parts[0]?.[0] || '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
  // Stable color per name
  const palette = ['bg-brand-soft text-brand-ink', 'bg-info-soft text-info-ink', 'bg-violet-soft text-violet-ink', 'bg-warn-soft text-warn-ink', 'bg-ok-soft text-ok-ink']
  let h = 0
  for (const c of name || '') h = (h * 31 + c.charCodeAt(0)) >>> 0
  const dims = size === 'sm' ? 'w-7 h-7 text-[11px]' : size === 'lg' ? 'w-11 h-11 text-sm' : 'w-9 h-9 text-xs'
  return (
    <span className={cn('shrink-0 rounded-full font-semibold flex items-center justify-center', dims, palette[h % palette.length], className)} aria-hidden>
      {letters}
    </span>
  )
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cn('border-line', className)} />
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
