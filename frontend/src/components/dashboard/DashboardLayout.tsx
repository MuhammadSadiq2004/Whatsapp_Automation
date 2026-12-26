'use client'

import { useSyncExternalStore, useEffect, useRef, useState, type ComponentType, type MouseEvent, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import { clearSession, getStoredUser, type StoredUser } from '@/lib/auth'
import { PLAN_CHANGED } from '@/lib/billingApi'
import { getBadges, type Badges } from '@/lib/overviewApi'
import { turnOffAlerts } from '@/lib/alerts'
import {
  Bell,
  Book,
  Bot,
  ChartLine,
  ChevronDown,
  CreditCard,
  HelpCircle,
  Inbox,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Shield,
  ShoppingBag,
  Users,
  Webhook,
  X,
} from '../Icons'
import { APP_NAME, Logo, LogoMark } from '../Logo'
import { AlertsDialog } from '../OwnerAlerts'
import { planNotice } from '../PlanUsage'
import { Avatar, ButtonLink, cn } from '../ui'
import { FeedbackProvider } from '../ui/feedback'
import { ThemePicker } from '../ui/theme'

interface NavItem {
  name: string
  href: string
  icon: ComponentType<{ className?: string }>
  badge?: 'needs_human' | 'payments_to_approve'
  /** A page opened from this one, so it stays marked in the menu */
  also?: string
}

// Ordered by how often a shop owner needs each page
const sections: { title?: string; items: NavItem[] }[] = [
  {
    items: [
      { name: 'Home', href: '/dashboard', icon: LayoutDashboard },
      { name: 'Inbox', href: '/dashboard/inbox', icon: Inbox, badge: 'needs_human' },
      { name: 'Orders', href: '/dashboard/orders', icon: ShoppingBag },
      { name: 'Support analytics', href: '/dashboard/analytics', icon: ChartLine },
    ],
  },
  {
    title: 'Your bot',
    items: [
      { name: 'WhatsApp & bot', href: '/dashboard/chatbot', icon: Bot },
      { name: 'Products', href: '/dashboard/products', icon: Package },
      { name: 'Knowledge base', href: '/dashboard/upload', icon: Book },
    ],
  },
  {
    title: 'Marketing',
    items: [
      { name: 'Campaigns', href: '/dashboard/campaigns', icon: Megaphone, also: '/dashboard/templates' },
      { name: 'Contacts', href: '/dashboard/bulk-upload', icon: Users },
    ],
  },
]

// Only for the people who run Karoobaat
const ADMIN_SECTION: (typeof sections)[number] = {
  title: 'Karoobaat admin',
  items: [{ name: 'Billing admin', href: '/dashboard/admin', icon: Shield, badge: 'payments_to_approve' }],
}

// Pages outside the menu, for the browser tab
const OTHER_PAGES: Record<string, string> = { '/dashboard/billing': 'Plan and billing', '/dashboard/admin': 'Billing admin', '/dashboard/templates': 'Templates', '/dashboard/webhooks': 'Webhooks' }

const BADGE_REFRESH_MS = 60000

const isActive = (pathname: string, href: string) => (href === '/dashboard' ? pathname === href : pathname.startsWith(href))

/** Is the shop's number online? Links to the page where it is set up. */
function WhatsAppStatus({ whatsapp, className }: { whatsapp?: Badges['whatsapp']; className?: string }) {
  // Keeps its place, so the menu doesn't jump when the answer comes
  if (!whatsapp) return <span className={cn('block min-h-[32px]', className)} />
  const { connected, via, number } = whatsapp
  return (
    <Link
      href="/dashboard/chatbot?view=number"
      className={cn('tap animate-in flex items-center gap-2 min-h-[32px] rounded-lg text-[13px] text-muted hover:text-ink transition-colors', className)}
      title={connected && number ? `Connected as ${number}` : undefined}
    >
      <span className={cn('w-2 h-2 shrink-0 rounded-full', connected ? 'bg-ok' : 'bg-warn')} aria-hidden />
      {connected ? (via === 'baileys' ? 'WhatsApp demo connected' : 'WhatsApp connected') : 'WhatsApp not connected'}
    </Link>
  )
}

/** The trial or plan, with what is left of it. Links to the page where it is changed. */
function PlanStatus({ plan }: { plan?: Badges['plan'] }) {
  if (!plan) return null
  const left = plan.limit - plan.used
  return (
    <Link href="/dashboard/billing" className="tap animate-in flex items-center gap-2.5 min-h-[36px] px-2 mb-1 rounded-lg text-[13px] text-muted hover:bg-subtle hover:text-ink transition-colors">
      <CreditCard className="w-[18px] h-[18px] shrink-0" />
      <span className="flex-1 min-w-0 truncate"><span className="font-medium text-ink">{plan.name}</span>, {plan.status === 'active' ? `${left.toLocaleString('en-US')} messages left` : 'paused'}</span>
    </Link>
  )
}

/** Above every page when the plan is nearly used up or has stopped. */
function PlanBanner({ plan }: { plan?: Badges['plan'] }) {
  const notice = plan && planNotice(plan)
  if (!notice) return null
  return (
    <div role="status" className={cn('unfold shrink-0 text-sm', notice.tone === 'danger' ? 'bg-danger-soft text-danger-ink' : 'bg-warn-soft text-warn-ink')}>
      <div className="min-h-0 overflow-hidden">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 sm:px-6 py-2.5">
          <p className="flex-1 basis-48"><span className="font-semibold">{notice.title}.</span> <span className={notice.tone === 'warn' ? 'hidden sm:inline' : ''}>{notice.text}</span></p>
          <ButtonLink href="/dashboard/billing" size="sm">Choose a plan</ButtonLink>
        </div>
      </div>
    </div>
  )
}

function UserMenu({ user, onLogout, onAlerts }: { user: StoredUser; onLogout: () => void; onAlerts: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  // The menu grows out of the point that was clicked and shrinks back into it
  const [originX, setOriginX] = useState('50%')

  const toggle = (e: MouseEvent<HTMLButtonElement>) => {
    // Opened with the keyboard there is no pointer position, so it grows from the middle
    if (!open) setOriginX(e.detail ? `${Math.round(e.clientX - e.currentTarget.getBoundingClientRect().left)}px` : '50%')
    setOpen(!open)
  }

  useEffect(() => {
    if (!open) return
    const onDown = (e: globalThis.MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      trigger.current?.focus()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const name = user.name || user.email
  return (
    <div ref={ref} className="relative">
      {/* Always on the page, so closing can be animated too. Hidden, it can't be focused or read out. */}
      <div
        className={cn('pop-menu absolute bottom-full left-0 right-0 mb-2 card shadow-pop p-1.5 z-10', open && 'is-open')}
        style={{ transformOrigin: `${originX} calc(100% + 0.5rem)` }}
      >
        <div className="px-2.5 py-2">
          <p className="text-sm font-medium text-ink truncate">{name}</p>
          <p className="text-xs text-muted truncate">{user.email}</p>
        </div>
        <div className="px-2.5 pb-2.5 pt-1">
          <p className="text-[13px] text-muted mb-1.5">Appearance</p>
          <ThemePicker />
        </div>
        <div className="border-t border-line my-1" />
        <Link href="/dashboard/billing" onClick={() => setOpen(false)} className="tap flex items-center gap-2.5 px-2.5 h-9 rounded-lg text-sm text-ink hover:bg-subtle">
          <CreditCard className="w-4 h-4 text-muted" /> Plan and billing
        </Link>
        <button onClick={() => { setOpen(false); trigger.current?.focus(); onAlerts() }} className="tap w-full flex items-center gap-2.5 px-2.5 h-9 rounded-lg text-sm text-ink hover:bg-subtle">
          <Bell className="w-4 h-4 text-muted" /> Alerts on this device
        </button>
        <Link href="/dashboard/webhooks" onClick={() => setOpen(false)} className="tap flex items-center gap-2.5 px-2.5 h-9 rounded-lg text-sm text-ink hover:bg-subtle">
          <Webhook className="w-4 h-4 text-muted" /> Webhooks
        </Link>
        <Link href="/help" className="tap flex items-center gap-2.5 px-2.5 h-9 rounded-lg text-sm text-ink hover:bg-subtle">
          <HelpCircle className="w-4 h-4 text-muted" /> Help & setup guide
        </Link>
        <button onClick={onLogout} className="tap w-full flex items-center gap-2.5 px-2.5 h-9 rounded-lg text-sm text-ink hover:bg-subtle">
          <LogOut className="w-4 h-4 text-muted" /> Log out
        </button>
      </div>
      <button
        ref={trigger}
        onClick={toggle}
        aria-expanded={open}
        className="w-full flex items-center gap-2.5 p-2 rounded-lg hover:bg-subtle text-left transition-colors"
      >
        <Avatar name={name} size="sm" />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-medium text-ink truncate">{name}</span>
          {user.name && <span className="block text-xs text-muted truncate">{user.email}</span>}
        </span>
        <ChevronDown className={cn('w-4 h-4 text-faint transition-transform', open && 'rotate-180')} />
      </button>
    </div>
  )
}

const watchConnection = (changed: () => void) => {
  window.addEventListener('online', changed)
  window.addEventListener('offline', changed)
  return () => {
    window.removeEventListener('online', changed)
    window.removeEventListener('offline', changed)
  }
}

/** Without this, an open page looks up to date while nothing new arrives. */
function OfflineNotice() {
  const online = useSyncExternalStore(watchConnection, () => navigator.onLine, () => true)
  return (
    <div role="status">
      {!online && (
        <p className="px-4 sm:px-6 py-2.5 text-sm bg-warn-soft text-warn-ink animate-in">
          <strong className="font-semibold">You’re offline.</strong> New chats and orders show up once you’re connected again. Check your Wi-Fi or mobile data.
        </p>
      )}
    </div>
  )
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [alertsOpen, setAlertsOpen] = useState(false)
  const drawer = useRef<HTMLElement>(null)
  const [user, setUser] = useState<StoredUser | null>(null)
  const [badges, setBadges] = useState<Badges>({ needs_human: 0 })

  // Dashboard pages need a login token; without one, go to the login page
  useEffect(() => {
    const stored = getStoredUser()
    if (!stored) {
      clearSession()
      router.replace('/login')
    } else {
      setUser(stored)
    }
  }, [router])

  // Inbox count and WhatsApp status, refreshed on navigation and every minute
  useEffect(() => {
    if (!user) return
    const load = () => getBadges(user.email).then(setBadges).catch(() => {})
    load()
    const timer = setInterval(load, BADGE_REFRESH_MS)
    window.addEventListener(PLAN_CHANGED, load)
    return () => {
      clearInterval(timer)
      window.removeEventListener(PLAN_CHANGED, load)
    }
  }, [user, pathname])

  useEffect(() => setDrawerOpen(false), [pathname])

  // Browser tab title, so several open tabs can be told apart
  useEffect(() => {
    const page = OTHER_PAGES[pathname] || sections.flatMap((s) => s.items).find((item) => isActive(pathname, item.href))?.name
    const waiting = badges.needs_human ? `(${badges.needs_human}) ` : ''
    const title = `${waiting}${page ? `${page} · ` : ''}${APP_NAME}`
    const apply = () => { if (document.title !== title) document.title = title }
    apply()
    // Next.js can write the site-wide title after this runs, so put ours back
    const observer = new MutationObserver(apply)
    observer.observe(document.head, { childList: true, subtree: true, characterData: true })
    return () => {
      observer.disconnect()
      document.title = APP_NAME
    }
  }, [pathname, badges.needs_human])

  useEffect(() => {
    if (!drawerOpen) return
    const previous = document.activeElement as HTMLElement | null
    drawer.current?.querySelector<HTMLElement>('button')?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawerOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
  }, [drawerOpen])

  const handleLogout = async () => {
    // Whoever uses this browser next must not get this shop's alerts. Logging out doesn't wait long for it.
    if (user) await Promise.race([turnOffAlerts(user.email).catch(() => {}), new Promise((r) => setTimeout(r, 2000))])
    clearSession()
    router.push('/login')
  }

  if (!user) return <div className="h-dvh bg-surface" />

  // The inbox uses the whole area; other pages get margins
  const fullArea = pathname.startsWith('/dashboard/inbox')

  const nav = (
    <nav className="flex-1 overflow-y-auto px-3 py-2" aria-label="Main">
      {(badges.payments_to_approve == null ? sections : [...sections, ADMIN_SECTION]).map((section, i) => (
        <div key={section.title || i} className={i ? 'mt-5' : ''}>
          {section.title && <p className="px-2.5 mb-1 text-[13px] text-muted">{section.title}</p>}
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const active = isActive(pathname, item.href) || (!!item.also && isActive(pathname, item.also))
              const Icon = item.icon
              const count = item.badge ? badges[item.badge] || 0 : 0
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive(pathname, item.href) ? 'page' : active ? 'true' : undefined}
                    className={cn(
                      'tap group flex items-center gap-2.5 h-9 px-2.5 rounded-lg text-sm font-medium transition-colors',
                      active ? 'bg-brand-soft text-brand-ink' : 'text-ink hover:bg-surface'
                    )}
                  >
                    <Icon className={cn('w-[18px] h-[18px] shrink-0', active ? 'text-brand-ink' : 'text-faint group-hover:text-ink')} />
                    <span className="flex-1 truncate">{item.name}</span>
                    {count > 0 && (
                      <span
                        className="min-w-[20px] h-5 px-1.5 rounded-full bg-danger text-white text-xs font-semibold flex items-center justify-center tabular-nums"
                      >
                        {count > 99 ? '99+' : count}
                        <span className="sr-only">{item.badge === 'needs_human' ? ' waiting for a person' : ' payments to check'}</span>
                      </span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )

  const sidebar = (
    <div className="flex flex-col h-full">
      <div className="px-4 pt-4 pb-2">
        <div className="flex items-center justify-between">
          <Link href="/dashboard" className="rounded-lg"><Logo /></Link>
          <button onClick={() => setDrawerOpen(false)} className="lg:hidden tap-icon flex items-center justify-center p-1.5 -mr-1.5 rounded-lg text-muted hover:bg-subtle" aria-label="Close menu">
            <X className="w-5 h-5" />
          </button>
        </div>
        <WhatsAppStatus whatsapp={badges.whatsapp} className="mt-1.5 pl-2.5" />
      </div>
      {nav}
      <div className="p-3 border-t border-line">
        <PlanStatus plan={badges.plan} />
        <UserMenu user={user} onLogout={handleLogout} onAlerts={() => { setDrawerOpen(false); setAlertsOpen(true) }} />
      </div>
    </div>
  )

  return (
    <FeedbackProvider>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[80] focus:px-3 focus:py-2 focus:rounded-lg focus:bg-surface focus:shadow-pop">
        Skip to content
      </a>
      <div className="flex h-[100dvh] bg-surface">
        {/* Desktop sidebar */}
        <aside className="hidden lg:block w-[240px] shrink-0 deep">{sidebar}</aside>

        {/* Mobile drawer */}
        {drawerOpen && (
          <div className="lg:hidden fixed inset-0 z-50">
            <div className="absolute inset-0 bg-black/50 animate-in" onClick={() => setDrawerOpen(false)} aria-hidden />
            <aside ref={drawer} role="dialog" aria-modal="true" className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] deep shadow-pop animate-in" aria-label="Menu">{sidebar}</aside>
          </div>
        )}

        <div className="flex-1 flex flex-col min-w-0" inert={drawerOpen}>
          {/* Phones and tablets only: on larger screens the sidebar has all of this */}
          <header className="lg:hidden h-14 shrink-0 flex items-center gap-2 px-4 sm:px-6 deep">
            <button onClick={() => setDrawerOpen(true)} className="tap-icon flex items-center justify-center p-2 -ml-2 rounded-lg text-ink hover:bg-subtle" aria-label="Open menu">
              <Menu className="w-5 h-5" />
            </button>
            <Link href="/dashboard" className="tap-icon flex items-center justify-center rounded-lg" aria-label={`${APP_NAME} home`}><LogoMark className="w-7 h-7" /></Link>
            <WhatsAppStatus whatsapp={badges.whatsapp} className="ml-auto" />
          </header>

          <OfflineNotice />
          {pathname !== '/dashboard/billing' && <PlanBanner plan={badges.plan} />}
          <main id="main" className={cn('flex-1 min-h-0 overflow-y-auto', !fullArea && '[scrollbar-gutter:stable]')}>
            {fullArea ? children : (
              <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8">{children}</div>
            )}
          </main>
        </div>
      </div>
      {alertsOpen && <AlertsDialog user={user.email} onClose={() => setAlertsOpen(false)} />}
    </FeedbackProvider>
  )
}
