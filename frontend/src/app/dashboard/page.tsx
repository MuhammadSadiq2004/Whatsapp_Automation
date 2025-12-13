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
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Dashboard</h1>
        <p className="text-gray-400">Welcome back! Here's what's happening with your campaigns.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => {
          const Icon = stat.icon
          return (
            <motion.div
              key={stat.name}
              className="bg-gray-800 rounded-xl p-6 border border-gray-700"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
            >
              <div className="flex items-center justify-between mb-4">
                <div className={`p-3 bg-gradient-to-br ${stat.color} rounded-lg`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
              </div>
              <p className="text-3xl font-bold text-white mb-1">{stat.value}</p>
              <p className="text-sm text-gray-400">{stat.name}</p>
            </motion.div>
          )
        })}
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-2xl font-bold text-white mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {quickActions.map((action, index) => {
            const Icon = action.icon
            return (
              <Link
                key={action.name}
                href={action.href}
                className="bg-gray-800 rounded-xl p-6 border border-gray-700 hover:border-whatsapp-teal transition-colors group"
              >
                <div className="flex items-center gap-4 mb-4">
                  <div className="p-3 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-lg group-hover:scale-110 transition-transform">
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">{action.name}</h3>
                </div>
                <p className="text-sm text-gray-400">{action.description}</p>
              </Link>
            )
          })}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
        <h2 className="text-2xl font-bold text-white mb-4">Recent Activity</h2>
        <div className="space-y-4">
          {[
            { type: 'Campaign', name: 'Weekend Sale', status: 'Sent', time: '2 hours ago' },
            { type: 'Order', name: 'Order #1234', status: 'New', time: '5 hours ago' },
            { type: 'Campaign', name: 'Product Launch', status: 'Scheduled', time: '1 day ago' },
          ].map((activity, index) => (
            <div key={index} className="flex items-center justify-between p-4 bg-gray-900 rounded-lg">
              <div>
                <p className="text-white font-medium">{activity.name}</p>
                <p className="text-sm text-gray-400">{activity.type} • {activity.time}</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${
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

