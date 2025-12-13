'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Package, Check, X, Clock } from '@/components/Icons'

interface Order {
  id: string
  customer: string
  items: string
  total: string
  status: 'New' | 'Confirmed' | 'Processing' | 'Completed'
  date: string
  address: string
}

export default function OrdersPage() {
  const [orders] = useState<Order[]>([
    {
      id: 'ORD-1234',
      customer: 'John Doe',
      items: '2x T-Shirt, 1x Jeans',
      total: '$109.97',
      status: 'New',
      date: '2024-12-07 10:30 AM',
      address: '123 Main St, City',
    },
    {
      id: 'ORD-1233',
      customer: 'Jane Smith',
      items: '1x Sneakers',
      total: '$79.99',
      status: 'Confirmed',
      date: '2024-12-07 09:15 AM',
      address: '456 Oak Ave, City',
    },
    {
      id: 'ORD-1232',
      customer: 'Mike Johnson',
      items: '3x T-Shirt',
      total: '$89.97',
      status: 'Processing',
      date: '2024-12-06 04:20 PM',
      address: '789 Pine Rd, City',
    },
  ])

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'New':
        return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
      case 'Confirmed':
        return 'bg-green-500/20 text-green-400 border-green-500/30'
      case 'Processing':
        return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
      case 'Completed':
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
      default:
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Orders Dashboard</h1>
        <p className="text-gray-400">Manage and process customer orders placed through chatbot</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {[
          { label: 'New Orders', value: '12', color: 'from-blue-500 to-blue-600' },
          { label: 'Processing', value: '8', color: 'from-yellow-500 to-yellow-600' },
          { label: 'Completed', value: '342', color: 'from-green-500 to-green-600' },
          { label: 'Total Revenue', value: '$8,450', color: 'from-whatsapp-teal to-whatsapp-light-green' },
        ].map((stat, index) => (
          <motion.div
            key={stat.label}
            className="bg-gray-800 rounded-xl p-6 border border-gray-700"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.1 }}
          >
            <p className="text-sm text-gray-400 mb-2">{stat.label}</p>
            <p className={`text-3xl font-bold bg-gradient-to-r ${stat.color} bg-clip-text text-transparent`}>
              {stat.value}
            </p>
          </motion.div>
        ))}
      </div>

      {/* Orders List */}
      <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
        <div className="p-6 border-b border-gray-700">
          <h2 className="text-xl font-bold text-white">Recent Orders</h2>
        </div>
        <div className="divide-y divide-gray-700">
          {orders.map((order, index) => (
            <motion.div
              key={order.id}
              className="p-6 hover:bg-gray-900/50 transition-colors"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-4 mb-2">
                    <div className="p-2 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-lg">
                      <Package className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-white">{order.id}</h3>
                      <p className="text-sm text-gray-400">{order.customer}</p>
                    </div>
                  </div>
                  <div className="ml-12 space-y-1">
                    <p className="text-gray-300">{order.items}</p>
                    <div className="flex items-center gap-2 text-sm text-gray-400">
                      <Clock className="w-4 h-4" />
                      <span>{order.date}</span>
                    </div>
                    <p className="text-sm text-gray-400">{order.address}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-white mb-2">{order.total}</p>
                  <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(order.status)}`}>
                    {order.status}
                  </span>
                </div>
              </div>
              <div className="ml-12 flex gap-3">
                {order.status === 'New' && (
                  <>
                    <button className="px-4 py-2 bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30 transition-colors flex items-center gap-2 text-sm">
                      <Check className="w-4 h-4" />
                      Confirm
                    </button>
                    <button className="px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors flex items-center gap-2 text-sm">
                      <X className="w-4 h-4" />
                      Reject
                    </button>
                  </>
                )}
                {order.status === 'Confirmed' && (
                  <button className="px-4 py-2 bg-whatsapp-teal text-white rounded-lg hover:bg-whatsapp-deep-teal transition-colors text-sm">
                    Mark as Processing
                  </button>
                )}
                {order.status === 'Processing' && (
                  <button className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors text-sm">
                    Complete Order
                  </button>
                )}
                <button className="px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors text-sm">
                  View Details
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  )
}

