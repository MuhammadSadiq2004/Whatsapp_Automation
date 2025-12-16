'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import WhatsAppConnection from '@/components/WhatsAppConnection'
import Toast from '@/components/Toast'
import { CalendarClock, MessageCircle, Users, Clock } from '@/components/Icons'

interface ToastState {
  isVisible: boolean
  message: string
  type: 'success' | 'error' | 'info'
}

export default function SchedulerPage() {
  const router = useRouter()
  const [userEmail, setUserEmail] = useState<string>('')
  const [isConnected, setIsConnected] = useState(false)
  const [toast, setToast] = useState<ToastState>({
    isVisible: false,
    message: '',
    type: 'info'
  })

  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ isVisible: true, message, type })
    setTimeout(() => setToast(prev => ({ ...prev, isVisible: false })), 5000)
  }

  useEffect(() => {
    // Get user email from storage
    if (typeof window !== 'undefined') {
      const localUser = localStorage.getItem('user')
      const sessionUser = sessionStorage.getItem('user')
      const userData = localUser ? JSON.parse(localUser) : (sessionUser ? JSON.parse(sessionUser) : null)
      
      if (userData?.email) {
        setUserEmail(userData.email)
      }

      // Check if user has scheduler module type
      if (userData?.moduleType !== 'scheduler') {
        router.push('/dashboard')
      }
    }
  }, [router])

  const handleConnected = () => {
    setIsConnected(true)
    showToast('WhatsApp connected successfully!', 'success')
  }

  const handleDisconnected = () => {
    setIsConnected(false)
    showToast('WhatsApp disconnected', 'info')
  }

  const stats = [
    { name: 'Pending Messages', value: '0', icon: Clock, color: 'from-whatsapp-teal to-whatsapp-light-green' },
    { name: 'Sent Today', value: '0', icon: MessageCircle, color: 'from-whatsapp-light-green to-emerald-500' },
    { name: 'Groups', value: '0', icon: Users, color: 'from-teal-500 to-whatsapp-teal' },
    { name: 'Scheduled', value: '0', icon: CalendarClock, color: 'from-emerald-600 to-whatsapp-light-green' },
  ]

  return (
    <div className="space-y-6">
        <Toast
          message={toast.message}
          type={toast.type}
          isVisible={toast.isVisible}
          onClose={() => setToast(prev => ({ ...prev, isVisible: false }))}
        />

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">Message Scheduler</h1>
            <p className="text-gray-400 text-sm sm:text-base">Schedule WhatsApp messages to groups and individuals</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => router.push('/dashboard/scheduler/create')}
              disabled={!isConnected}
              className={`px-4 sm:px-6 py-2 sm:py-3 rounded-lg font-semibold text-sm sm:text-base transition-all flex items-center gap-2 ${
                isConnected
                  ? 'bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white hover:shadow-lg'
                  : 'bg-gray-700 text-gray-400 cursor-not-allowed'
              }`}
            >
              <CalendarClock className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden sm:inline">Create Schedule</span>
              <span className="sm:hidden">New</span>
            </button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
          {stats.map((stat, index) => {
            const Icon = stat.icon
            return (
              <motion.div
                key={stat.name}
                className="bg-gray-800 rounded-xl p-4 sm:p-6 border border-gray-700"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.1 }}
              >
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <div className={`p-2 sm:p-3 bg-gradient-to-br ${stat.color} rounded-lg`}>
                    <Icon className="w-4 h-4 sm:w-6 sm:h-6 text-white" />
                  </div>
                </div>
                <p className="text-xl sm:text-3xl font-bold text-white mb-1">{stat.value}</p>
                <p className="text-xs sm:text-sm text-gray-400">{stat.name}</p>
              </motion.div>
            )
          })}
        </div>

        {/* WhatsApp Connection - Step 1 */}
        <div className="bg-gray-800 rounded-xl p-4 sm:p-6 border border-gray-700">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-whatsapp-teal text-white font-bold text-sm">
              1
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white">Connect WhatsApp</h2>
          </div>
          <p className="text-gray-400 text-sm mb-4">
            Scan the QR code with your WhatsApp to start scheduling messages.
          </p>
          <WhatsAppConnection 
            userUuid={userEmail} 
            onConnected={handleConnected}
            onDisconnected={handleDisconnected}
          />
        </div>

        {/* Quick Actions */}
        {isConnected && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6"
          >
            <button
              onClick={() => router.push('/dashboard/scheduler/create')}
              className="bg-gray-800 rounded-xl p-4 sm:p-6 border border-gray-700 hover:border-whatsapp-teal transition-colors text-left"
            >
              <div className="flex items-center gap-3 sm:gap-4 mb-3 sm:mb-4">
                <div className="p-2 sm:p-3 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-lg">
                  <CalendarClock className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
                <h3 className="text-base sm:text-lg font-semibold text-white">Create Schedule</h3>
              </div>
              <p className="text-xs sm:text-sm text-gray-400">Schedule a new message to send later</p>
            </button>

            <button
              onClick={() => router.push('/dashboard/scheduler/messages')}
              className="bg-gray-800 rounded-xl p-4 sm:p-6 border border-gray-700 hover:border-whatsapp-teal transition-colors text-left"
            >
              <div className="flex items-center gap-3 sm:gap-4 mb-3 sm:mb-4">
                <div className="p-2 sm:p-3 bg-gradient-to-br from-whatsapp-light-green to-emerald-500 rounded-lg">
                  <MessageCircle className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
                <h3 className="text-base sm:text-lg font-semibold text-white">View Messages</h3>
              </div>
              <p className="text-xs sm:text-sm text-gray-400">See all your scheduled messages</p>
            </button>

            <button
              onClick={() => router.push('/dashboard/scheduler/create?capture=true')}
              className="bg-gray-800 rounded-xl p-4 sm:p-6 border border-gray-700 hover:border-whatsapp-teal transition-colors text-left sm:col-span-2 lg:col-span-1"
            >
              <div className="flex items-center gap-3 sm:gap-4 mb-3 sm:mb-4">
                <div className="p-2 sm:p-3 bg-gradient-to-br from-teal-500 to-whatsapp-teal rounded-lg">
                  <Users className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
                <h3 className="text-base sm:text-lg font-semibold text-white">Capture Group JID</h3>
              </div>
              <p className="text-xs sm:text-sm text-gray-400">Start noting mode to capture group JIDs</p>
            </button>
          </motion.div>
        )}

        {/* Instructions when not connected */}
        {!isConnected && (
          <div className="bg-gray-800/50 rounded-xl p-4 sm:p-6 border border-dashed border-gray-600">
            <h3 className="text-base sm:text-lg font-semibold text-white mb-3">How it works:</h3>
            <ol className="space-y-2 sm:space-y-3 text-sm text-gray-400">
              <li className="flex items-start gap-3">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-whatsapp-teal/20 text-whatsapp-teal flex items-center justify-center text-xs font-bold">1</span>
                <span>Scan the QR code above with WhatsApp on your phone</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-whatsapp-teal/20 text-whatsapp-teal flex items-center justify-center text-xs font-bold">2</span>
                <span>Once connected, click "Create Schedule" to schedule a message</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-whatsapp-teal/20 text-whatsapp-teal flex items-center justify-center text-xs font-bold">3</span>
                <span>Choose to send to a group (capture JID) or individual (enter phone number)</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-whatsapp-teal/20 text-whatsapp-teal flex items-center justify-center text-xs font-bold">4</span>
                <span>Set the time and your message will be sent automatically!</span>
              </li>
            </ol>
          </div>
        )}
    </div>
  )
}
