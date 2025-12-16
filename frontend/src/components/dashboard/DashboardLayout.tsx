'use client'

import { useState, useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  LayoutDashboard,
  CalendarClock,
  Bot,
  ChartLine,
  Sparkles,
  Upload,
  Package,
  HelpCircle,
  LogOut,
  Menu,
  X,
  MessageCircle,
  Users,
  Clock,
  Info,
  DollarSign,
} from '../Icons'

const chatbotBaseNavigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Campaigns', href: '/dashboard/campaigns', icon: CalendarClock },
  { name: 'Chatbot', href: '/dashboard/chatbot', icon: Bot },
  { name: 'Orders', href: '/dashboard/orders', icon: Package },
  { name: 'Templates', href: '/dashboard/templates', icon: Sparkles },
  { name: 'Analytics', href: '/dashboard/analytics', icon: ChartLine },
  { name: 'Products', href: '/dashboard/products', icon: Package },
  { name: 'Bulk Upload', href: '/dashboard/bulk-upload', icon: Upload },
]

const schedulerBaseNavigation = [
  { name: 'Dashboard', href: '/dashboard/scheduler', icon: LayoutDashboard },
  { name: 'Create Schedule', href: '/dashboard/scheduler/create', icon: CalendarClock },
  { name: 'Scheduled Messages', href: '/dashboard/scheduler/messages', icon: MessageCircle },
]

const extraNavigation = [
  { name: 'Pricing', href: '/dashboard/pricing', icon: DollarSign },
  { name: 'About Us', href: '/dashboard/about', icon: Info },
]

interface DashboardLayoutProps {
  children: React.ReactNode
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [moduleType, setModuleType] = useState<'chatbot' | 'scheduler'>('chatbot')
  const [userName, setUserName] = useState('User')

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const localUser = localStorage.getItem('user')
      const sessionUser = sessionStorage.getItem('user')
      const userData = localUser ? JSON.parse(localUser) : (sessionUser ? JSON.parse(sessionUser) : null)
      
      if (userData) {
        setModuleType(userData.moduleType || 'chatbot')
        setUserName(userData.name || 'User')
      }
    }
  }, [])

  // Show Pricing and About Us only on scheduler pages, chatbot page, pricing page, or about page - not main dashboard
  const isSchedulerPage = pathname.startsWith('/dashboard/scheduler')
  const isChatbotPage = pathname === '/dashboard/chatbot'
  const isPricingPage = pathname === '/dashboard/pricing'
  const isAboutPage = pathname === '/dashboard/about'
  const showExtraNav = isSchedulerPage || isChatbotPage || isPricingPage || isAboutPage

  const baseNavigation = moduleType === 'scheduler' ? schedulerBaseNavigation : chatbotBaseNavigation
  const navigation = showExtraNav ? [...baseNavigation, ...extraNavigation] : baseNavigation

  const handleLogout = () => {
    localStorage.removeItem('user')
    sessionStorage.removeItem('user')
    router.push('/login')
  }

  return (
    <div className="flex h-screen bg-gray-900">
      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-56 xs:w-60 sm:w-64 bg-gray-800 border-r border-gray-700 transform ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } transition-transform duration-300 ease-in-out`}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-between h-14 sm:h-16 px-3 xs:px-4 sm:px-6 border-b border-gray-700">
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-whatsapp-light-green rounded-lg sm:rounded-xl flex items-center justify-center flex-shrink-0">
                <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
              </div>
              <span className="text-base sm:text-lg md:text-xl font-bold text-white truncate">WhatsApp Auto</span>
            </Link>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-gray-400 hover:text-white touch-target flex items-center justify-center"
            >
              <X className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-2 xs:px-3 sm:px-4 py-4 sm:py-6 space-y-1 sm:space-y-2 overflow-y-auto scrollbar-hide">
            {navigation.map((item) => {
              const isActive = pathname === item.href
              const Icon = item.icon
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg transition-colors touch-target ${
                    isActive
                      ? 'bg-whatsapp-teal text-white'
                      : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                  }`}
                  onClick={() => setSidebarOpen(false)}
                >
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
                  <span className="text-sm sm:text-base font-medium truncate">{item.name}</span>
                </Link>
              )
            })}
          </nav>

          {/* Help & Logout */}
          <div className="px-2 xs:px-3 sm:px-4 py-3 sm:py-4 border-t border-gray-700 space-y-1 sm:space-y-2">
            <Link
              href="/help"
              className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg text-gray-300 hover:bg-gray-700 hover:text-white transition-colors touch-target"
            >
              <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
              <span className="text-sm sm:text-base font-medium">Help & Support</span>
            </Link>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg text-gray-300 hover:bg-gray-700 hover:text-white transition-colors touch-target"
            >
              <LogOut className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
              <span className="text-sm sm:text-base font-medium">Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Top bar */}
        <header className="h-14 sm:h-16 bg-gray-800 border-b border-gray-700 flex items-center px-3 xs:px-4 sm:px-6">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden text-gray-400 hover:text-white touch-target flex items-center justify-center mr-3"
          >
            <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-whatsapp-light-green rounded-full flex items-center justify-center text-white font-bold text-xs sm:text-sm flex-shrink-0">
              {userName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
            </div>
            <div className="hidden xs:block">
              <p className="text-xs sm:text-sm font-medium text-white truncate max-w-24 sm:max-w-none">{userName}</p>
              <p className="text-[10px] sm:text-xs text-gray-400">{moduleType === 'scheduler' ? 'Scheduler' : 'Business'}</p>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto bg-gray-900 p-3 xs:p-4 sm:p-5 md:p-6">{children}</main>
      </div>
    </div>
  )
}

