'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import axios from 'axios'
import { ArrowLeft, CalendarClock, Users, User, Clock, Paperclip, Edit, Trash2, RefreshCw, MessageCircle, CheckCircle, XCircle } from '@/components/Icons'
import Toast from '@/components/Toast'

interface Schedule {
  id: string
  user_email: string
  message: string
  attachment_url: string | null
  send_time: string
  send_to_type: 'group' | 'individual'
  send_to_jid: string
  send_to_name: string | null
  status: 'pending' | 'sent' | 'failed'
  created_at: string
  updated_at: string
}

interface ToastState {
  isVisible: boolean
  message: string
  type: 'success' | 'error' | 'info'
}

type FilterStatus = 'all' | 'pending' | 'sent' | 'failed'

export default function MessagesPage() {
  const router = useRouter()
  const [userEmail, setUserEmail] = useState<string>('')
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedSchedule, setSelectedSchedule] = useState<Schedule | null>(null)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [editMessage, setEditMessage] = useState('')
  const [editSendTime, setEditSendTime] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [activeFilter, setActiveFilter] = useState<FilterStatus>('all')
  const [toast, setToast] = useState<ToastState>({
    isVisible: false,
    message: '',
    type: 'info'
  })

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const localUser = localStorage.getItem('user')
      const sessionUser = sessionStorage.getItem('user')
      const userData = localUser ? JSON.parse(localUser) : (sessionUser ? JSON.parse(sessionUser) : null)
      
      if (userData?.email) {
        setUserEmail(userData.email)
        fetchSchedules(userData.email)
      }
    }
  }, [])

  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ isVisible: true, message, type })
    setTimeout(() => setToast(prev => ({ ...prev, isVisible: false })), 5000)
  }

  const fetchSchedules = async (email: string) => {
    try {
      setIsLoading(true)
      const response = await axios.get(`http://localhost:3001/api/schedules?userEmail=${encodeURIComponent(email)}`)
      if (response.data.success) {
        setSchedules(response.data.data)
      }
    } catch (error) {
      console.error('Error fetching schedules:', error)
      showToast('Failed to fetch schedules', 'error')
    } finally {
      setIsLoading(false)
    }
  }

  // Calculate stats
  const stats = useMemo(() => {
    const pending = schedules.filter(s => s.status === 'pending').length
    const sent = schedules.filter(s => s.status === 'sent').length
    const failed = schedules.filter(s => s.status === 'failed').length
    return { total: schedules.length, pending, sent, failed }
  }, [schedules])

  // Filter schedules
  const filteredSchedules = useMemo(() => {
    if (activeFilter === 'all') return schedules
    return schedules.filter(s => s.status === activeFilter)
  }, [schedules, activeFilter])

  const handleRefresh = () => {
    if (userEmail) {
      fetchSchedules(userEmail)
    }
  }

  const handleEdit = (schedule: Schedule) => {
    setSelectedSchedule(schedule)
    setEditMessage(schedule.message)
    setEditSendTime(new Date(schedule.send_time).toISOString().slice(0, 16))
    setIsEditModalOpen(true)
  }

  const handleSaveEdit = async () => {
    if (!selectedSchedule) return

    if (!editMessage.trim()) {
      showToast('Message cannot be empty', 'error')
      return
    }

    const scheduledTime = new Date(editSendTime)
    if (scheduledTime <= new Date()) {
      showToast('Send time must be in the future', 'error')
      return
    }

    setIsSubmitting(true)

    try {
      const response = await axios.put(`http://localhost:3001/api/schedules/${selectedSchedule.id}`, {
        userEmail,
        message: editMessage.trim(),
        sendTime: scheduledTime.toISOString()
      })

      if (response.data.success) {
        showToast('Schedule updated successfully', 'success')
        setIsEditModalOpen(false)
        fetchSchedules(userEmail)
      }
    } catch (error: any) {
      showToast(error.response?.data?.message || 'Failed to update schedule', 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = (schedule: Schedule) => {
    setSelectedSchedule(schedule)
    setIsDeleteModalOpen(true)
  }

  const handleConfirmDelete = async () => {
    if (!selectedSchedule) return

    setIsSubmitting(true)

    try {
      const response = await axios.delete(`http://localhost:3001/api/schedules/${selectedSchedule.id}`, {
        data: { userEmail }
      })

      if (response.data.success) {
        showToast('Schedule deleted successfully', 'success')
        setIsDeleteModalOpen(false)
        fetchSchedules(userEmail)
      }
    } catch (error: any) {
      showToast(error.response?.data?.message || 'Failed to delete schedule', 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">Pending</span>
      case 'sent':
        return <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-whatsapp-light-green/20 text-whatsapp-light-green border border-whatsapp-light-green/30">Sent</span>
      case 'failed':
        return <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-red-500/20 text-red-400 border border-red-500/30">Failed</span>
      default:
        return null
    }
  }

  const getMinDateTime = () => {
    const now = new Date()
    now.setMinutes(now.getMinutes() + 1)
    return now.toISOString().slice(0, 16)
  }

  const getTimeRemaining = (sendTime: string) => {
    const now = new Date()
    const scheduled = new Date(sendTime)
    const diff = scheduled.getTime() - now.getTime()
    
    if (diff <= 0) return null
    
    const hours = Math.floor(diff / (1000 * 60 * 60))
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
    
    if (hours > 24) {
      const days = Math.floor(hours / 24)
      return `${days}d ${hours % 24}h`
    }
    if (hours > 0) return `${hours}h ${minutes}m`
    return `${minutes}m`
  }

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
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            onClick={() => router.back()}
            className="p-2 rounded-lg bg-gray-800 hover:bg-gray-700 transition-colors border border-gray-700"
          >
            <ArrowLeft className="w-5 h-5 text-white" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">Scheduled Messages</h1>
            <p className="text-gray-400 text-sm">Manage and track your scheduled messages</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleRefresh}
            disabled={isLoading}
            className="px-3 py-2 sm:px-4 sm:py-2 bg-gray-700 text-white rounded-lg text-sm font-medium hover:bg-gray-600 transition-colors flex items-center gap-2 border border-gray-600"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            onClick={() => router.push('/dashboard/scheduler/create')}
            className="px-3 py-2 sm:px-4 sm:py-2 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-lg text-sm font-medium hover:shadow-lg transition-all flex items-center gap-2"
          >
            <CalendarClock className="w-4 h-4" />
            <span className="hidden sm:inline">New Schedule</span>
            <span className="sm:hidden">New</span>
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gray-800 rounded-xl p-4 border border-gray-700"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-lg">
              <MessageCircle className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{stats.total}</p>
              <p className="text-xs text-gray-400">Total Messages</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-gray-800 rounded-xl p-4 border border-gray-700"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-yellow-500 to-yellow-600 rounded-lg">
              <Clock className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{stats.pending}</p>
              <p className="text-xs text-gray-400">Pending</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-gray-800 rounded-xl p-4 border border-gray-700"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-whatsapp-light-green to-emerald-500 rounded-lg">
              <CheckCircle className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{stats.sent}</p>
              <p className="text-xs text-gray-400">Sent</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-gray-800 rounded-xl p-4 border border-gray-700"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-red-500 to-red-600 rounded-lg">
              <XCircle className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{stats.failed}</p>
              <p className="text-xs text-gray-400">Failed</p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {[
          { key: 'all', label: 'All', count: stats.total },
          { key: 'pending', label: 'Pending', count: stats.pending },
          { key: 'sent', label: 'Sent', count: stats.sent },
          { key: 'failed', label: 'Failed', count: stats.failed },
        ].map((filter) => (
          <button
            key={filter.key}
            onClick={() => setActiveFilter(filter.key as FilterStatus)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 whitespace-nowrap ${
              activeFilter === filter.key
                ? 'bg-whatsapp-teal text-white'
                : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white border border-gray-700'
            }`}
          >
            {filter.label}
            <span className={`px-1.5 py-0.5 rounded text-xs ${
              activeFilter === filter.key
                ? 'bg-white/20'
                : 'bg-gray-700'
            }`}>
              {filter.count}
            </span>
          </button>
        ))}
      </div>

      {/* Messages List */}
      <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16">
            <RefreshCw className="w-10 h-10 text-whatsapp-teal animate-spin mb-4" />
            <p className="text-gray-400">Loading your messages...</p>
          </div>
        ) : filteredSchedules.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="inline-flex p-4 rounded-full bg-gray-700/50 mb-4">
              <CalendarClock className="w-10 h-10 text-gray-500" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">
              {activeFilter === 'all' ? 'No scheduled messages yet' : `No ${activeFilter} messages`}
            </h3>
            <p className="text-gray-400 mb-6 max-w-md mx-auto">
              {activeFilter === 'all' 
                ? 'Start by creating a new schedule to send messages automatically at your preferred time.'
                : `You don't have any ${activeFilter} messages at the moment.`
              }
            </p>
            {activeFilter === 'all' && (
              <button
                onClick={() => router.push('/dashboard/scheduler/create')}
                className="px-6 py-3 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-lg font-medium hover:shadow-lg transition-all inline-flex items-center gap-2"
              >
                <CalendarClock className="w-5 h-5" />
                Create Your First Schedule
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-gray-700">
            {filteredSchedules.map((schedule, index) => (
              <motion.div
                key={schedule.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="p-4 sm:p-5 hover:bg-gray-700/30 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                  {/* Icon */}
                  <div className={`hidden sm:flex p-3 rounded-xl ${
                    schedule.send_to_type === 'group' 
                      ? 'bg-teal-500/10 text-teal-400' 
                      : 'bg-whatsapp-light-green/10 text-whatsapp-light-green'
                  }`}>
                    {schedule.send_to_type === 'group' ? (
                      <Users className="w-6 h-6" />
                    ) : (
                      <User className="w-6 h-6" />
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <div className="sm:hidden">
                        {schedule.send_to_type === 'group' ? (
                          <Users className="w-4 h-4 text-teal-400" />
                        ) : (
                          <User className="w-4 h-4 text-whatsapp-light-green" />
                        )}
                      </div>
                      <span className="text-white font-semibold truncate">
                        {schedule.send_to_name || schedule.send_to_jid}
                      </span>
                      {getStatusBadge(schedule.status)}
                      {schedule.status === 'pending' && getTimeRemaining(schedule.send_time) && (
                        <span className="px-2 py-0.5 text-xs font-medium rounded bg-whatsapp-teal/20 text-whatsapp-teal">
                          in {getTimeRemaining(schedule.send_time)}
                        </span>
                      )}
                    </div>
                    
                    <div className="bg-gray-900/50 rounded-lg p-3 mb-3">
                      <p className="text-gray-300 text-sm line-clamp-3 break-words whitespace-pre-wrap">
                        {schedule.message}
                      </p>
                    </div>

                    <div className="flex items-center gap-4 text-xs text-gray-500 flex-wrap">
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        {formatDate(schedule.send_time)}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${
                          schedule.send_to_type === 'group' ? 'bg-teal-400' : 'bg-whatsapp-light-green'
                        }`} />
                        {schedule.send_to_type === 'group' ? 'Group' : 'Individual'}
                      </span>
                      {schedule.attachment_url && (
                        <span className="flex items-center gap-1.5 text-whatsapp-teal">
                          <Paperclip className="w-3.5 h-3.5" />
                          Attachment
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  {schedule.status === 'pending' && (
                    <div className="flex gap-2 flex-shrink-0 sm:flex-col">
                      <button
                        onClick={() => handleEdit(schedule)}
                        className="flex-1 sm:flex-none p-2.5 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors flex items-center justify-center gap-2"
                        title="Edit"
                      >
                        <Edit className="w-4 h-4" />
                        <span className="sm:hidden text-sm">Edit</span>
                      </button>
                      <button
                        onClick={() => handleDelete(schedule)}
                        className="flex-1 sm:flex-none p-2.5 bg-red-500/10 text-red-400 rounded-lg hover:bg-red-500/20 transition-colors flex items-center justify-center gap-2 border border-red-500/20"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span className="sm:hidden text-sm">Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Tips */}
      {!isLoading && schedules.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="bg-gradient-to-r from-whatsapp-teal/10 to-whatsapp-light-green/10 rounded-xl p-4 border border-whatsapp-teal/20"
        >
          <h3 className="text-sm font-semibold text-white mb-2">💡 Quick Tips</h3>
          <ul className="text-xs text-gray-400 space-y-1">
            <li>• You can edit or delete pending messages before they are sent</li>
            <li>• Messages are sent automatically at the scheduled time</li>
            <li>• Make sure WhatsApp is connected for successful delivery</li>
          </ul>
        </motion.div>
      )}

      {/* Edit Modal */}
      <AnimatePresence>
        {isEditModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
            onClick={() => setIsEditModalOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-gray-800 rounded-xl p-4 sm:p-6 w-full max-w-lg border border-gray-700"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg sm:text-xl font-bold text-white mb-4">Edit Schedule</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Message</label>
                  <textarea
                    value={editMessage}
                    onChange={(e) => setEditMessage(e.target.value)}
                    rows={4}
                    className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Send Time</label>
                  <input
                    type="datetime-local"
                    value={editSendTime}
                    onChange={(e) => setEditSendTime(e.target.value)}
                    min={getMinDateTime()}
                    className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none"
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setIsEditModalOpen(false)}
                    className="flex-1 px-4 py-3 bg-gray-700 text-white rounded-lg font-medium hover:bg-gray-600 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEdit}
                    disabled={isSubmitting}
                    className="flex-1 px-4 py-3 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-lg font-medium hover:shadow-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      'Save Changes'
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {isDeleteModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
            onClick={() => setIsDeleteModalOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-gray-800 rounded-xl p-4 sm:p-6 w-full max-w-md border border-gray-700"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="p-3 rounded-full bg-red-500/10">
                  <Trash2 className="w-6 h-6 text-red-400" />
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-white">Delete Schedule</h3>
              </div>
              <p className="text-gray-400 mb-6 text-sm">
                Are you sure you want to delete this scheduled message? This action cannot be undone.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="flex-1 px-4 py-3 bg-gray-700 text-white rounded-lg font-medium hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmDelete}
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-3 bg-red-500 text-white rounded-lg font-medium hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    'Delete'
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
