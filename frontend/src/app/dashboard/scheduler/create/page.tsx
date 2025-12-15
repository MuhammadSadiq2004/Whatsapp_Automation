'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import axios from 'axios'
import { ArrowLeft, Users, User, Clock, Paperclip, Send, RefreshCw } from '@/components/Icons'
import Toast from '@/components/Toast'

interface CapturedGroup {
  jid: string
  name: string
  capturedAt: string
}

interface ToastState {
  isVisible: boolean
  message: string
  type: 'success' | 'error' | 'info'
}

export default function CreateSchedulePage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const startCapture = searchParams.get('capture') === 'true'

  const [userEmail, setUserEmail] = useState<string>('')
  const [message, setMessage] = useState('')
  const [sendToType, setSendToType] = useState<'group' | 'individual'>('group')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [selectedJid, setSelectedJid] = useState('')
  const [selectedName, setSelectedName] = useState('')
  const [sendTime, setSendTime] = useState('')
  const [attachment, setAttachment] = useState<File | null>(null)
  const [attachmentUrl, setAttachmentUrl] = useState('')
  const [isNotingMode, setIsNotingMode] = useState(startCapture)
  const [capturedGroups, setCapturedGroups] = useState<CapturedGroup[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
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
        fetchCapturedGroups(userData.email)
      }
    }
  }, [])

  useEffect(() => {
    if (startCapture && userEmail) {
      handleStartNotingMode()
    }
  }, [startCapture, userEmail])

  // Poll for captured groups when in noting mode
  useEffect(() => {
    let interval: NodeJS.Timeout
    if (isNotingMode && userEmail) {
      interval = setInterval(() => {
        fetchCapturedGroups(userEmail)
      }, 3000)
    }
    return () => {
      if (interval) clearInterval(interval)
    }
  }, [isNotingMode, userEmail])

  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ isVisible: true, message, type })
    setTimeout(() => setToast(prev => ({ ...prev, isVisible: false })), 5000)
  }

  const fetchCapturedGroups = async (email: string) => {
    try {
      const response = await axios.get(`http://localhost:3001/api/scheduler/groups?userEmail=${encodeURIComponent(email)}`)
      if (response.data.success) {
        setCapturedGroups(response.data.data)
      }
    } catch (error) {
      console.error('Error fetching captured groups:', error)
    }
  }

  const handleStartNotingMode = async () => {
    try {
      await axios.post('http://localhost:3001/api/scheduler/noting/start', { userEmail })
      setIsNotingMode(true)
      showToast('Noting mode started! Send "get jid" to any group to capture its JID.', 'info')
    } catch (error: any) {
      showToast(error.response?.data?.message || 'Failed to start noting mode', 'error')
    }
  }

  const handleStopNotingMode = async () => {
    try {
      await axios.post('http://localhost:3001/api/scheduler/noting/stop', { userEmail })
      setIsNotingMode(false)
      showToast('Noting mode stopped', 'info')
    } catch (error: any) {
      showToast(error.response?.data?.message || 'Failed to stop noting mode', 'error')
    }
  }

  const handleClearGroups = async () => {
    try {
      await axios.post('http://localhost:3001/api/scheduler/groups/clear', { userEmail })
      setCapturedGroups([])
      setSelectedJid('')
      setSelectedName('')
      showToast('Captured groups cleared', 'info')
    } catch (error: any) {
      showToast(error.response?.data?.message || 'Failed to clear groups', 'error')
    }
  }

  const handleSelectGroup = (group: CapturedGroup) => {
    setSelectedJid(group.jid)
    setSelectedName(group.name)
  }

  const handlePhoneToJid = async () => {
    if (!phoneNumber.trim()) {
      showToast('Please enter a phone number', 'error')
      return
    }
    try {
      const response = await axios.post('http://localhost:3001/api/scheduler/phone-to-jid', { 
        phoneNumber: phoneNumber.trim() 
      })
      if (response.data.success) {
        setSelectedJid(response.data.data.jid)
        setSelectedName(phoneNumber.trim())
        showToast('Phone number converted to JID', 'success')
      }
    } catch (error: any) {
      showToast(error.response?.data?.message || 'Failed to convert phone number', 'error')
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setAttachment(file)
    setIsUploading(true)

    try {
      const formData = new FormData()
      formData.append('attachment', file)
      formData.append('userEmail', userEmail)

      const response = await axios.post('http://localhost:3001/api/scheduler/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })

      if (response.data.success) {
        setAttachmentUrl(response.data.data.url)
        showToast('File uploaded successfully', 'success')
      }
    } catch (error: any) {
      showToast(error.response?.data?.message || 'Failed to upload file', 'error')
      setAttachment(null)
    } finally {
      setIsUploading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!message.trim()) {
      showToast('Please enter a message', 'error')
      return
    }

    if (!selectedJid) {
      showToast('Please select a recipient', 'error')
      return
    }

    if (!sendTime) {
      showToast('Please select a send time', 'error')
      return
    }

    const scheduledTime = new Date(sendTime)
    if (scheduledTime <= new Date()) {
      showToast('Send time must be in the future', 'error')
      return
    }

    setIsLoading(true)

    try {
      const response = await axios.post('http://localhost:3001/api/schedules', {
        userEmail,
        message: message.trim(),
        attachmentUrl: attachmentUrl || null,
        sendTime: scheduledTime.toISOString(),
        sendToType,
        sendToJid: selectedJid,
        sendToName: selectedName
      })

      if (response.data.success) {
        showToast('Message scheduled successfully!', 'success')
        setTimeout(() => {
          router.push('/dashboard/scheduler/messages')
        }, 1500)
      }
    } catch (error: any) {
      showToast(error.response?.data?.message || 'Failed to create schedule', 'error')
    } finally {
      setIsLoading(false)
    }
  }

  // Get minimum datetime (now + 1 minute)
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
      <div className="flex items-center gap-3 sm:gap-4">
        <button
          onClick={() => router.back()}
          className="p-2 rounded-lg bg-gray-800 hover:bg-gray-700 transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-white" />
        </button>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">Create Schedule</h1>
          <p className="text-gray-400 text-sm">Schedule a message to send later</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
        {/* Send To Type */}
        <div className="bg-gray-800 rounded-xl p-4 sm:p-6 border border-gray-700">
          <label className="block text-sm font-medium text-gray-300 mb-3">
            Send To <span className="text-red-500">*</span>
          </label>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setSendToType('group')}
              className={`flex flex-col items-center p-4 sm:p-6 rounded-xl border-2 transition-all ${
                sendToType === 'group'
                  ? 'border-whatsapp-teal bg-whatsapp-teal/10'
                  : 'border-gray-600 hover:border-gray-500'
              }`}
            >
              <Users className={`w-6 h-6 sm:w-8 sm:h-8 mb-2 ${sendToType === 'group' ? 'text-whatsapp-teal' : 'text-gray-400'}`} />
              <span className={`font-medium text-sm sm:text-base ${sendToType === 'group' ? 'text-white' : 'text-gray-400'}`}>
                Group
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSendToType('individual')}
              className={`flex flex-col items-center p-4 sm:p-6 rounded-xl border-2 transition-all ${
                sendToType === 'individual'
                  ? 'border-whatsapp-teal bg-whatsapp-teal/10'
                  : 'border-gray-600 hover:border-gray-500'
              }`}
            >
              <User className={`w-6 h-6 sm:w-8 sm:h-8 mb-2 ${sendToType === 'individual' ? 'text-whatsapp-teal' : 'text-gray-400'}`} />
              <span className={`font-medium text-sm sm:text-base ${sendToType === 'individual' ? 'text-white' : 'text-gray-400'}`}>
                Individual
              </span>
            </button>
          </div>
        </div>

        {/* Group Selection */}
        {sendToType === 'group' && (
          <div className="bg-gray-800 rounded-xl p-4 sm:p-6 border border-gray-700">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <label className="block text-sm font-medium text-gray-300">
                Select Group <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2 flex-wrap">
                {!isNotingMode ? (
                  <button
                    type="button"
                    onClick={handleStartNotingMode}
                    className="px-3 py-1.5 sm:px-4 sm:py-2 bg-whatsapp-teal text-white rounded-lg text-xs sm:text-sm font-medium hover:bg-whatsapp-teal/80 transition-colors"
                  >
                    Start Noting
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopNotingMode}
                    className="px-3 py-1.5 sm:px-4 sm:py-2 bg-red-500 text-white rounded-lg text-xs sm:text-sm font-medium hover:bg-red-600 transition-colors flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3 sm:w-4 sm:h-4 animate-spin" />
                    Stop Noting
                  </button>
                )}
                {capturedGroups.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearGroups}
                    className="px-3 py-1.5 sm:px-4 sm:py-2 bg-gray-700 text-white rounded-lg text-xs sm:text-sm font-medium hover:bg-gray-600 transition-colors"
                  >
                    Clear All
                  </button>
                )}
              </div>
            </div>

            {isNotingMode && (
              <div className="mb-4 p-3 sm:p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                <p className="text-yellow-400 text-xs sm:text-sm">
                  📝 Noting mode is active! Send "<strong>get jid</strong>" to any WhatsApp group to capture its JID.
                </p>
              </div>
            )}

            {capturedGroups.length > 0 ? (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {capturedGroups.map((group) => (
                  <button
                    key={group.jid}
                    type="button"
                    onClick={() => handleSelectGroup(group)}
                    className={`w-full flex items-center justify-between p-3 sm:p-4 rounded-lg border transition-all ${
                      selectedJid === group.jid
                        ? 'border-whatsapp-teal bg-whatsapp-teal/10'
                        : 'border-gray-600 hover:border-gray-500'
                    }`}
                  >
                    <div className="flex items-center gap-3 text-left">
                      <Users className={`w-5 h-5 ${selectedJid === group.jid ? 'text-whatsapp-teal' : 'text-gray-400'}`} />
                      <div>
                        <p className={`font-medium text-sm sm:text-base ${selectedJid === group.jid ? 'text-white' : 'text-gray-300'}`}>
                          {group.name}
                        </p>
                        <p className="text-xs text-gray-500 truncate max-w-[150px] sm:max-w-xs">{group.jid}</p>
                      </div>
                    </div>
                    {selectedJid === group.jid && (
                      <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-whatsapp-teal flex items-center justify-center flex-shrink-0">
                        <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-center py-6 sm:py-8 text-gray-500">
                <Users className="w-10 h-10 sm:w-12 sm:h-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No groups captured yet</p>
                <p className="text-xs mt-1">Click "Start Noting" and send "get jid" to a group</p>
              </div>
            )}
          </div>
        )}

        {/* Individual Selection */}
        {sendToType === 'individual' && (
          <div className="bg-gray-800 rounded-xl p-4 sm:p-6 border border-gray-700">
            <label className="block text-sm font-medium text-gray-300 mb-3">
              Phone Number <span className="text-red-500">*</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="e.g., 923001234567"
                className="flex-1 px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none"
              />
              <button
                type="button"
                onClick={handlePhoneToJid}
                className="px-4 py-3 bg-whatsapp-teal text-white rounded-lg font-medium hover:bg-whatsapp-teal/80 transition-colors whitespace-nowrap"
              >
                Convert to JID
              </button>
            </div>
            {selectedJid && sendToType === 'individual' && (
              <div className="mt-3 p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
                <p className="text-green-400 text-sm">
                  ✓ JID: <span className="font-mono text-xs">{selectedJid}</span>
                </p>
              </div>
            )}
          </div>
        )}

        {/* Message */}
        <div className="bg-gray-800 rounded-xl p-4 sm:p-6 border border-gray-700">
          <label className="block text-sm font-medium text-gray-300 mb-3">
            Message <span className="text-red-500">*</span>
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            placeholder="Type your message here..."
            className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none resize-none"
          />
          <p className="text-xs text-gray-500 mt-2">{message.length} characters</p>
        </div>

        {/* Send Time */}
        <div className="bg-gray-800 rounded-xl p-4 sm:p-6 border border-gray-700">
          <label className="block text-sm font-medium text-gray-300 mb-3">
            <Clock className="w-4 h-4 inline mr-2" />
            Send Time <span className="text-red-500">*</span>
          </label>
          <input
            type="datetime-local"
            value={sendTime}
            onChange={(e) => setSendTime(e.target.value)}
            min={getMinDateTime()}
            className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none"
          />
        </div>

        {/* Attachment */}
        <div className="bg-gray-800 rounded-xl p-4 sm:p-6 border border-gray-700">
          <label className="block text-sm font-medium text-gray-300 mb-3">
            <Paperclip className="w-4 h-4 inline mr-2" />
            Attachment (Optional)
          </label>
          <div className="flex items-center gap-4">
            <label className="flex-1 cursor-pointer">
              <input
                type="file"
                onChange={handleFileChange}
                className="hidden"
                accept="image/*,.pdf,.doc,.docx"
              />
              <div className="px-4 py-3 bg-gray-700 border border-dashed border-gray-500 rounded-lg text-center hover:border-whatsapp-teal transition-colors">
                {isUploading ? (
                  <span className="text-gray-400 text-sm">Uploading...</span>
                ) : attachment ? (
                  <span className="text-whatsapp-teal text-sm">{attachment.name}</span>
                ) : (
                  <span className="text-gray-400 text-sm">Click to upload file</span>
                )}
              </div>
            </label>
            {attachment && (
              <button
                type="button"
                onClick={() => {
                  setAttachment(null)
                  setAttachmentUrl('')
                }}
                className="px-3 py-2 bg-red-500/20 text-red-400 rounded-lg text-sm hover:bg-red-500/30 transition-colors"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        {/* Submit Button */}
        <motion.button
          type="submit"
          disabled={isLoading || !message || !selectedJid || !sendTime}
          className="w-full px-6 py-4 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-xl font-semibold text-lg hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          whileHover={{ scale: isLoading ? 1 : 1.02 }}
          whileTap={{ scale: isLoading ? 1 : 0.98 }}
        >
          {isLoading ? (
            <>
              <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Scheduling...
            </>
          ) : (
            <>
              <Send className="w-5 h-5" />
              Schedule Message
            </>
          )}
        </motion.button>
      </form>
    </div>
  )
}
