'use client'

import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import { clearSession, getStoredUser, type StoredUser } from '@/lib/auth'
import { getBadges, type Badges } from '@/lib/overviewApi'
import {
  Book,
  Bot,
  ChartLine,
  ChevronDown,
  HelpCircle,
  Inbox,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Package,
  ShoppingBag,
  Sparkles,
  Users,
  Webhook,
  X,
} from '../Icons'
import { Avatar, cn } from '../ui'
import { FeedbackProvider } from '../ui/feedback'
import { ThemePicker, ThemeToggle } from '../ui/theme'

interface NavItem {
  name: string
  href: string
  icon: ComponentType<{ className?: string }>
  badge?: 'needs_human'
}

// Ordered by how often a shop owner needs each page
const sections: { title?: string; items: NavItem[] }[] = [
  {
    items: [
      { name: 'Home', href: '/dashboard', icon: LayoutDashboard },
      { name: 'Inbox', href: '/dashboard/inbox', icon: Inbox, badge: 'needs_human' },
      { name: 'Orders', href: '/dashboard/orders', icon: ShoppingBag },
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
      { name: 'Campaigns', href: '/dashboard/campaigns', icon: Megaphone },
      { name: 'Contacts', href: '/dashboard/bulk-upload', icon: Users },
      { name: 'Templates', href: '/dashboard/templates', icon: Sparkles },
    ],
  },
  {
    title: 'Insights & settings',
    items: [
      { name: 'Support analytics', href: '/dashboard/analytics', icon: ChartLine },
      { name: 'Webhooks', href: '/dashboard/webhooks', icon: Webhook },
    ],
  },
]

const BADGE_REFRESH_MS = 60000

const isActive = (pathname: string, href: string) => (href === '/dashboard' ? pathname === href : pathname.startsWith(href))

function Logo() {
  return (
    <span className="w-8 h-8 bg-brand rounded-lg flex items-center justify-center shadow-sm">
      <svg className="w-[18px] h-[18px] text-white" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
      </svg>
    </span>
  )
}

function WhatsAppStatus({ whatsapp }: { whatsapp?: Badges['whatsapp'] }) {
  if (!whatsapp) return null
  const connected = whatsapp.connected
  return (
    <Link
      href="/dashboard/chatbot"
      className={cn(
        'tap inline-flex items-center gap-2 h-8 px-3 rounded-full text-xs font-medium ring-1 ring-inset transition-colors',
        connected ? 'bg-ok-soft text-ok-ink ring-ok/20 hover:bg-ok-soft/70' : 'bg-warn-soft text-warn-ink ring-warn/25 hover:bg-warn-soft/70'
      )}
      title={connected ? `Connected${whatsapp.number ? ` as ${whatsapp.number}` : ''}` : 'Connect your WhatsApp number'}
    >
      <span className="relative flex w-2 h-2">
        <span className={cn('relative w-2 h-2 rounded-full', connected ? 'bg-ok' : 'bg-warn')} />
      </span>
      <span className="hidden sm:inline">
        {connected ? (whatsapp.via === 'baileys' ? 'WhatsApp (demo) on' : 'WhatsApp connected') : 'WhatsApp not connected'}
      </span>
      <span className="sm:hidden">{connected ? 'Live' : 'Offline'}</span>
    </Link>
  )
}

function UserMenu({ user, onLogout }: { user: StoredUser; onLogout: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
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
      {open && (
        <div className="absolute bottom-full left-0 right-0 mb-2 card shadow-pop p-1.5 animate-in z-10">
          <div className="px-2.5 py-2">
            <p className="text-sm font-medium text-ink truncate">{name}</p>
            <p className="text-xs text-muted truncate">{user.email}</p>
          </div>
          <div className="px-2.5 pb-2.5 pt-1">
            <p className="text-xs font-medium text-faint mb-1.5">Appearance</p>
            <ThemePicker />
          </div>
          <div className="border-t border-line my-1" />
          <Link href="/help" className="tap flex items-center gap-2.5 px-2.5 h-9 rounded-lg text-sm text-ink hover:bg-subtle">
            <HelpCircle className="w-4 h-4 text-muted" /> Help & setup guide
          </Link>
          <button onClick={onLogout} className="tap w-full flex items-center gap-2.5 px-2.5 h-9 rounded-lg text-sm text-ink hover:bg-subtle">
            <LogOut className="w-4 h-4 text-muted" /> Log out
          </button>
        </div>
      )}
      <button
        onClick={() => setOpen((v) => !v)}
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

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [drawerOpen, setDrawerOpen] = useState(false)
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
    return () => clearInterval(timer)
  }, [user, pathname])

  useEffect(() => setDrawerOpen(false), [pathname])

  // Browser tab title, so several open tabs can be told apart
  useEffect(() => {
    const page = sections.flatMap((s) => s.items).find((item) => isActive(pathname, item.href))
    const waiting = badges.needs_human ? `(${badges.needs_human}) ` : ''
    const title = `${waiting}${page ? `${page.name} · ` : ''}WhatsApp Auto`
    const apply = () => { if (document.title !== title) document.title = title }
    apply()
    // Next.js can write the site-wide title after this runs, so put ours back
    const observer = new MutationObserver(apply)
    observer.observe(document.head, { childList: true, subtree: true, characterData: true })
    return () => {
      observer.disconnect()
      document.title = 'WhatsApp Auto'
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

  const handleLogout = () => {
    clearSession()
    router.push('/login')
  }

  if (!user) return <div className="h-screen bg-canvas" />

  const nav = (
    <nav className="flex-1 overflow-y-auto px-3 py-2" aria-label="Main">
      {sections.map((section, i) => (
        <div key={section.title || i} className={i ? 'mt-6' : ''}>
          {section.title && <p className="px-2.5 mb-1.5 text-xs font-medium text-faint">{section.title}</p>}
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const active = isActive(pathname, item.href)
              const Icon = item.icon
              const count = item.badge ? badges[item.badge] || 0 : 0
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'tap group relative flex items-center gap-2.5 h-9 px-2.5 rounded-lg text-sm font-medium transition-colors',
                      active ? 'bg-brand-soft text-brand-ink' : 'text-muted hover:bg-subtle hover:text-ink'
                    )}
                  >
                    {active && <span className="absolute -left-3 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-brand" aria-hidden />}
                    <Icon className={cn('w-[18px] h-[18px] shrink-0', active ? 'text-brand-ink' : 'text-faint group-hover:text-muted')} />
                    <span className="flex-1 truncate">{item.name}</span>
                    {count > 0 && (
                      <span
                        className="min-w-[20px] h-5 px-1.5 rounded-full bg-danger text-white text-[11px] font-semibold flex items-center justify-center tabular-nums"
                        title={`${count} waiting for a person`}
                      >
                        {count > 99 ? '99+' : count}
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
      <div className="flex items-center justify-between h-14 px-4">
        <Link href="/dashboard" className="flex items-center gap-2.5 rounded-lg">
          <Logo />
          <span className="text-[15px] font-semibold tracking-tight text-ink">WhatsApp Auto</span>
        </Link>
        <button onClick={() => setDrawerOpen(false)} className="lg:hidden tap-icon flex items-center justify-center p-1.5 -mr-1.5 rounded-lg text-muted hover:bg-subtle" aria-label="Close menu">
          <X className="w-5 h-5" />
        </button>
      </div>
      {nav}
      <div className="p-3 border-t border-line">
        <UserMenu user={user} onLogout={handleLogout} />
      </div>
    </div>
  )

  return (
    <FeedbackProvider>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[80] focus:px-3 focus:py-2 focus:rounded-lg focus:bg-surface focus:shadow-pop">
        Skip to content
      </a>
      <div className="flex h-[100dvh] bg-canvas">
        {/* Desktop sidebar */}
        <aside className="hidden lg:block w-[248px] shrink-0 bg-surface border-r border-line">{sidebar}</aside>

        {/* Mobile drawer */}
        {drawerOpen && (
          <div className="lg:hidden fixed inset-0 z-50">
            <div className="absolute inset-0 bg-black/50 animate-in" onClick={() => setDrawerOpen(false)} aria-hidden />
            <aside ref={drawer} role="dialog" aria-modal="true" className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] bg-surface shadow-pop animate-in" aria-label="Menu">{sidebar}</aside>
          </div>
        )}

        <div className="flex-1 flex flex-col min-w-0" inert={drawerOpen}>
          <header className="h-14 shrink-0 flex items-center gap-2 px-4 sm:px-6 border-b border-line bg-surface/80 backdrop-blur supports-[backdrop-filter]:bg-surface/70">
            <button onClick={() => setDrawerOpen(true)} className="lg:hidden tap-icon flex items-center justify-center p-2 -ml-2 rounded-lg text-muted hover:bg-subtle" aria-label="Open menu">
              <Menu className="w-5 h-5" />
            </button>
            <Link href="/dashboard" className="lg:hidden flex items-center gap-2 mr-auto" aria-label="Home">
              <Logo />
            </Link>
            <div className="hidden lg:block flex-1" />
            <WhatsAppStatus whatsapp={badges.whatsapp} />
            <ThemeToggle />
          </header>

          <main id="main" className="flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8">{children}</div>
          </main>
        </div>
      </div>
    </FeedbackProvider>
  )
}
