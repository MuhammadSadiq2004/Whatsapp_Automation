'use client'

import { motion } from 'framer-motion'
import { ChartLine, TrendingUp, Users, MessageCircle } from '@/components/Icons'
import type { ComponentType } from 'react'

interface Stat {
  label: string
  value: string
  change: string
  icon: ComponentType<{ className?: string }>
}

export default function AnalyticsPage() {
  const stats: Stat[] = [
    { label: 'Total Messages Sent', value: '12,450', change: '+12%', icon: MessageCircle },
    { label: 'Delivery Rate', value: '98.5%', change: '+2.1%', icon: TrendingUp },
    { label: 'Engagement Rate', value: '45.2%', change: '+5.3%', icon: Users },
    { label: 'Active Campaigns', value: '24', change: '+3', icon: ChartLine },
  ]

  const chartData = [45, 52, 48, 65, 78, 85, 72, 88, 92, 75, 68, 80]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Analytics & Insights</h1>
        <p className="text-gray-400">Track campaign performance and customer engagement</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => {
          const Icon = stat.icon
          return (
            <motion.div
              key={stat.label}
              className="bg-gray-800 rounded-xl p-6 border border-gray-700"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-lg">
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <span className="text-green-400 text-sm font-medium flex items-center gap-1">
                  <TrendingUp className="w-4 h-4" />
                  {stat.change}
                </span>
              </div>
              <p className="text-3xl font-bold text-white mb-1">{stat.value}</p>
              <p className="text-sm text-gray-400">{stat.label}</p>
            </motion.div>
          )
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Engagement Chart */}
        <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
          <h2 className="text-xl font-bold text-white mb-6">Weekly Engagement</h2>
          <div className="h-64 flex items-end justify-between gap-2">
            {chartData.map((height, i) => (
              <motion.div
                key={i}
                className="flex-1 bg-gradient-to-t from-whatsapp-teal to-whatsapp-light-green rounded-t-lg"
                style={{ height: `${height}%` }}
                initial={{ height: 0 }}
                animate={{ height: `${height}%` }}
                transition={{ duration: 0.5, delay: i * 0.05 }}
              />
            ))}
          </div>
          <div className="flex justify-between mt-4 text-xs text-gray-400">
            {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((month) => (
              <span key={month}>{month}</span>
            ))}
          </div>
        </div>

        {/* Message Distribution */}
        <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
          <h2 className="text-xl font-bold text-white mb-6">Message Distribution</h2>
          <div className="space-y-4">
            {[
              { label: 'Groups', value: 65, color: 'from-whatsapp-teal to-whatsapp-light-green' },
              { label: 'Individual', value: 25, color: 'from-blue-500 to-blue-600' },
              { label: 'Broadcast', value: 10, color: 'from-purple-500 to-purple-600' },
            ].map((item, index) => (
              <div key={item.label}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-gray-300">{item.label}</span>
                  <span className="text-white font-semibold">{item.value}%</span>
                </div>
                <div className="h-3 bg-gray-700 rounded-full overflow-hidden">
                  <motion.div
                    className={`h-full bg-gradient-to-r ${item.color}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${item.value}%` }}
                    transition={{ duration: 1, delay: index * 0.2 }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Campaign Performance */}
      <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-6">Top Performing Campaigns</h2>
        <div className="space-y-4">
          {[
            { name: 'Weekend Sale', sent: 1250, delivered: 1230, opened: 890, engagement: 71.2 },
            { name: 'Product Launch', sent: 980, delivered: 965, opened: 720, engagement: 73.5 },
            { name: 'Holiday Special', sent: 1500, delivered: 1480, opened: 1100, engagement: 74.3 },
          ].map((campaign, index) => (
            <div key={index} className="p-4 bg-gray-900 rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-white font-semibold">{campaign.name}</h3>
                <span className="text-whatsapp-light-green font-medium">{campaign.engagement}% Engagement</span>
              </div>
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-gray-400">Sent</p>
                  <p className="text-white font-semibold">{campaign.sent.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-gray-400">Delivered</p>
                  <p className="text-white font-semibold">{campaign.delivered.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-gray-400">Opened</p>
                  <p className="text-white font-semibold">{campaign.opened.toLocaleString()}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

