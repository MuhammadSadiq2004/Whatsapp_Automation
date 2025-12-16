'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
import { CalendarClock, Bot, Package, Sparkles, ChartLine, Upload, TrendingUp, Users } from '@/components/Icons'
import type { ComponentType } from 'react'

interface Stat {
  name: string
  value: string
  icon: ComponentType<{ className?: string }>
  color: string
}

interface QuickAction {
  name: string
  href: string
  icon: ComponentType<{ className?: string }>
  description: string
}

const stats: Stat[] = [
  { name: 'Active Campaigns', value: '12', icon: CalendarClock, color: 'from-whatsapp-teal to-whatsapp-light-green' },
  { name: 'Total Orders', value: '342', icon: Package, color: 'from-blue-500 to-blue-600' },
  { name: 'Messages Sent', value: '8.2K', icon: TrendingUp, color: 'from-green-500 to-green-600' },
  { name: 'Active Groups', value: '45', icon: Users, color: 'from-purple-500 to-purple-600' },
]

const quickActions: QuickAction[] = [
  { name: 'Create Campaign', href: '/dashboard/campaigns', icon: CalendarClock, description: 'Schedule messages to groups or individuals' },
  { name: 'Manage Chatbot', href: '/dashboard/chatbot', icon: Bot, description: 'Configure automated responses' },
  { name: 'View Orders', href: '/dashboard/orders', icon: Package, description: 'Process customer orders' },
  { name: 'Use Templates', href: '/dashboard/templates', icon: Sparkles, description: 'Browse ready-to-use templates' },
]

export default function DashboardPage() {
  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="px-1">
        <h1 className="text-xl xs:text-2xl sm:text-3xl font-bold text-white mb-1 sm:mb-2">Dashboard</h1>
        <p className="text-xs xs:text-sm sm:text-base text-gray-400">Welcome back! Here's what's happening with your campaigns.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
        {stats.map((stat, index) => {
          const Icon = stat.icon
          return (
            <motion.div
              key={stat.name}
              className="bg-gray-800 rounded-lg sm:rounded-xl p-3 xs:p-4 sm:p-5 md:p-6 border border-gray-700"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
            >
              <div className="flex items-center justify-between mb-2 sm:mb-4">
                <div className={`p-2 sm:p-3 bg-gradient-to-br ${stat.color} rounded-md sm:rounded-lg`}>
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-white" />
                </div>
              </div>
              <p className="text-xl xs:text-2xl sm:text-3xl font-bold text-white mb-0.5 sm:mb-1">{stat.value}</p>
              <p className="text-xs sm:text-sm text-gray-400 truncate">{stat.name}</p>
            </motion.div>
          )
        })}
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-lg xs:text-xl sm:text-2xl font-bold text-white mb-3 sm:mb-4 px-1">Quick Actions</h2>
        <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
          {quickActions.map((action, index) => {
            const Icon = action.icon
            return (
              <Link
                key={action.name}
                href={action.href}
                className="bg-gray-800 rounded-lg sm:rounded-xl p-3 xs:p-4 sm:p-5 md:p-6 border border-gray-700 hover:border-whatsapp-teal transition-colors group touch-target"
              >
                <div className="flex items-center gap-2 sm:gap-3 md:gap-4 mb-2 sm:mb-4">
                  <div className="p-2 sm:p-3 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-md sm:rounded-lg group-hover:scale-110 transition-transform flex-shrink-0">
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-white" />
                  </div>
                  <h3 className="text-sm xs:text-base sm:text-lg font-semibold text-white truncate">{action.name}</h3>
                </div>
                <p className="text-xs sm:text-sm text-gray-400 line-clamp-2">{action.description}</p>
              </Link>
            )
          })}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-gray-800 rounded-lg sm:rounded-xl p-3 xs:p-4 sm:p-5 md:p-6 border border-gray-700">
        <h2 className="text-lg xs:text-xl sm:text-2xl font-bold text-white mb-3 sm:mb-4">Recent Activity</h2>
        <div className="space-y-2 sm:space-y-4">
          {[
            { type: 'Campaign', name: 'Weekend Sale', status: 'Sent', time: '2 hours ago' },
            { type: 'Order', name: 'Order #1234', status: 'New', time: '5 hours ago' },
            { type: 'Campaign', name: 'Product Launch', status: 'Scheduled', time: '1 day ago' },
          ].map((activity, index) => (
            <div key={index} className="flex items-center justify-between p-2.5 xs:p-3 sm:p-4 bg-gray-900 rounded-lg gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm sm:text-base text-white font-medium truncate">{activity.name}</p>
                <p className="text-xs sm:text-sm text-gray-400 truncate">{activity.type} • {activity.time}</p>
              </div>
              <span className={`px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-xs font-medium flex-shrink-0 ${
                activity.status === 'Sent' ? 'bg-green-500/20 text-green-400' :
                activity.status === 'New' ? 'bg-blue-500/20 text-blue-400' :
                'bg-yellow-500/20 text-yellow-400'
              }`}>
                {activity.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

