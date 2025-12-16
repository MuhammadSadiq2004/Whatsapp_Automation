'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import Toast from '@/components/Toast'
import { Package, Check, Clock } from '@/components/Icons'

interface ToastState {
  isVisible: boolean
  message: string
  type: 'success' | 'error' | 'info'
}

interface Order {
  id: string
  user_uuid: string
  contact: string
  quantity: number
  total_price: number
  description: string
  status: 'pending' | 'completed'
  created_at: string
  updated_at: string
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null)
  const [toast, setToast] = useState<ToastState>({
    isVisible: false,
    message: '',
    type: 'info'
  })

  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ isVisible: true, message, type })
    setTimeout(() => setToast(prev => ({ ...prev, isVisible: false })), 5000)
  }

  // Get user email from localStorage or sessionStorage (used as user identifier)
  const getUserEmail = () => {
    if (typeof window !== 'undefined') {
      // Try to get from user object in localStorage
      const localUser = localStorage.getItem('user');
      if (localUser) {
        try {
          const user = JSON.parse(localUser);
          return user.email || '';
        } catch (e) {
          console.error('Error parsing user data from localStorage:', e);
        }
      }

      // Try to get from user object in sessionStorage
      const sessionUser = sessionStorage.getItem('user');
      if (sessionUser) {
        try {
          const user = JSON.parse(sessionUser);
          return user.email || '';
        } catch (e) {
          console.error('Error parsing user data from sessionStorage:', e);
        }
      }
    }
    return '';
  }

  // Fetch orders
  const fetchOrders = async () => {
    try {
      setLoading(true)
      setError(null)
      const userEmail = getUserEmail()

      console.log('User email from storage:', userEmail)

      if (!userEmail) {
        console.error('No user email found in storage')
        setError('User not authenticated. Please login again.')
        setLoading(false)
        return
      }

      console.log('Fetching orders for user:', userEmail)
      const response = await fetch(`http://localhost:3001/api/orders/${userEmail}`)
      
      if (!response.ok) {
        let errorMessage = `HTTP error! status: ${response.status}`
        try {
          const errorData = await response.json()
          errorMessage = errorData.message || errorMessage
        } catch (e) {
          // If response is not JSON, use status code message
        }
        console.error('Error response:', errorMessage)
        throw new Error(errorMessage)
      }
      
      const data = await response.json()
      console.log('Orders response:', data)

      if (data.success) {
        setOrders(data.data || [])
      } else {
        setError(data.message || 'Failed to fetch orders')
      }
    } catch (err: any) {
      console.error('Error fetching orders:', err)
      if (err.message?.includes('Failed to fetch')) {
        setError('Cannot connect to server. Make sure backend is running on port 3001.')
      } else {
        setError(err.message || 'Failed to connect to server')
      }
    } finally {
      setLoading(false)
    }
  }

  // Update order status
  const updateOrderStatus = async (orderId: string, newStatus: 'completed') => {
    try {
      setUpdatingOrderId(orderId)
      
      const response = await fetch(`http://localhost:3001/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      })

      const data = await response.json()

      if (data.success) {
        // Update local state
        setOrders(orders.map(order => 
          order.id === orderId ? { ...order, status: newStatus } : order
        ))
        showToast('Order status updated successfully!', 'success')
      } else {
        showToast('Failed to update order status: ' + data.message, 'error')
      }
    } catch (err) {
      console.error('Error updating order:', err)
      showToast('Failed to update order status', 'error')
    } finally {
      setUpdatingOrderId(null)
    }
  }

  useEffect(() => {
    fetchOrders()
  }, [])

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
      case 'completed':
        return 'bg-green-500/20 text-green-400 border-green-500/30'
      default:
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const pendingOrders = orders.filter(o => o.status === 'pending')
  const completedOrders = orders.filter(o => o.status === 'completed')
  const totalRevenue = orders.reduce((sum, o) => sum + o.total_price, 0)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-white text-xl">Loading orders...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Orders Dashboard</h1>
          <p className="text-gray-400">Manage customer orders placed through chatbot</p>
        </div>
        <div className="bg-red-500/20 border border-red-500/30 rounded-xl p-6">
          <p className="text-red-400">{error}</p>
          <button 
            onClick={fetchOrders}
            className="mt-4 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={() => setToast(prev => ({ ...prev, isVisible: false }))}
      />

      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Orders Dashboard</h1>
        <p className="text-gray-400">Manage customer orders placed through chatbot</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: 'Pending Orders', value: pendingOrders.length.toString(), color: 'from-yellow-500 to-yellow-600' },
          { label: 'Completed Orders', value: completedOrders.length.toString(), color: 'from-green-500 to-green-600' },
          { label: 'Total Revenue', value: `Rs. ${totalRevenue.toFixed(2)}`, color: 'from-whatsapp-teal to-whatsapp-light-green' },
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
        <div className="p-6 border-b border-gray-700 flex justify-between items-center">
          <h2 className="text-xl font-bold text-white">Recent Orders</h2>
          <button 
            onClick={fetchOrders}
            className="px-4 py-2 bg-whatsapp-teal text-white rounded-lg hover:bg-whatsapp-deep-teal transition-colors text-sm"
          >
            Refresh
          </button>
        </div>
        
        {orders.length === 0 ? (
          <div className="p-12 text-center">
            <Package className="w-16 h-16 text-gray-600 mx-auto mb-4" />
            <p className="text-gray-400 text-lg">No orders yet</p>
            <p className="text-gray-500 text-sm mt-2">Orders from your chatbot will appear here</p>
          </div>
        ) : (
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
                        <h3 className="text-lg font-bold text-white">Order #{order.id.slice(0, 8)}</h3>
                        <p className="text-sm text-gray-400">Contact: {order.contact}</p>
                      </div>
                    </div>
                    <div className="ml-12 space-y-1">
                      <p className="text-gray-300">{order.description}</p>
                      <p className="text-sm text-gray-400">Quantity: {order.quantity}</p>
                      <div className="flex items-center gap-2 text-sm text-gray-400">
                        <Clock className="w-4 h-4" />
                        <span>{formatDate(order.created_at)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-white mb-2">Rs. {order.total_price.toFixed(2)}</p>
                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(order.status)}`}>
                      {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                    </span>
                  </div>
                </div>
                <div className="ml-12 flex gap-3">
                  {order.status === 'pending' && (
                    <button 
                      onClick={() => updateOrderStatus(order.id, 'completed')}
                      disabled={updatingOrderId === order.id}
                      className="px-4 py-2 bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30 transition-colors flex items-center gap-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Check className="w-4 h-4" />
                      {updatingOrderId === order.id ? 'Updating...' : 'Mark as Completed'}
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

