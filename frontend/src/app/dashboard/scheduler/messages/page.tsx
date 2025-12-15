'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import axios from 'axios'
import { ArrowLeft, CalendarClock, Users, User, Clock, Paperclip, Edit, Trash2, RefreshCw } from '@/components/Icons'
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
        return <span className="px-2 py-1 text-xs font-medium rounded-full bg-yellow-500/20 text-yellow-400">Pending</span>
      case 'sent':
        return <span className="px-2 py-1 text-xs font-medium rounded-full bg-green-500/20 text-green-400">Sent</span>
      case 'failed':
        return <span className="px-2 py-1 text-xs font-medium rounded-full bg-red-500/20 text-red-400">Failed</span>
      default:
        return null
    }
  }

  const getMinDateTime = () => {
    const now = new Date()
    now.setMinutes(now.getMinutes() + 1)
    return now.toISOString().slice(0, 16)
  }

  return (
    <div className="space-y-4 sm:space-y-6">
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
            className="p-2 rounded-lg bg-gray-800 hover:bg-gray-700 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-white" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">Scheduled Messages</h1>
            <p className="text-gray-400 text-sm">Manage your scheduled messages</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleRefresh}
            className="px-3 py-2 sm:px-4 sm:py-2 bg-gray-700 text-white rounded-lg text-sm font-medium hover:bg-gray-600 transition-colors flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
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

      {/* Messages List */}
      <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <RefreshCw className="w-8 h-8 text-whatsapp-teal animate-spin" />
          </div>
        ) : schedules.length === 0 ? (
          <div className="text-center py-12">
            <CalendarClock className="w-12 h-12 mx-auto mb-4 text-gray-500 opacity-50" />
            <p className="text-gray-400 mb-2">No scheduled messages yet</p>
            <button
              onClick={() => router.push('/dashboard/scheduler/create')}
              className="text-whatsapp-teal hover:underline text-sm"
            >
              Create your first schedule
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-700">
            {schedules.map((schedule) => (
              <motion.div
                key={schedule.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-4 sm:p-6 hover:bg-gray-700/30 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      {schedule.send_to_type === 'group' ? (
                        <Users className="w-4 h-4 text-blue-400 flex-shrink-0" />
                      ) : (
                        <User className="w-4 h-4 text-green-400 flex-shrink-0" />
                      )}
                      <span className="text-white font-medium truncate">
                        {schedule.send_to_name || schedule.send_to_jid}
                      </span>
                      {getStatusBadge(schedule.status)}
                    </div>
                    <p className="text-gray-300 text-sm mb-3 line-clamp-2 break-words">
                      {schedule.message}
                    </p>
                    <div className="flex items-center gap-4 text-xs text-gray-500 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDate(schedule.send_time)}
                      </span>
                      {schedule.attachment_url && (
                        <span className="flex items-center gap-1">
                          <Paperclip className="w-3 h-3" />
                          Attachment
                        </span>
                      )}
                    </div>
                  </div>
                  {schedule.status === 'pending' && (
                    <div className="flex gap-2 flex-shrink-0">
                      <button
                        onClick={() => handleEdit(schedule)}
                        className="p-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
                        title="Edit"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(schedule)}
                        className="p-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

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
                    className="flex-1 px-4 py-3 bg-whatsapp-teal text-white rounded-lg font-medium hover:bg-whatsapp-teal/80 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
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
              <h3 className="text-lg sm:text-xl font-bold text-white mb-2">Delete Schedule</h3>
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
