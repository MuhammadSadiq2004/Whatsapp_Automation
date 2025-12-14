'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  getQRCode, 
  initializeWhatsApp, 
  getSessionStatus,
  type WhatsAppSession 
} from '@/lib/whatsappApi'
import { QrCode, CheckCircle, XCircle, Loader, RefreshCw } from './Icons'

interface WhatsAppConnectionProps {
  userUuid: string
  onConnected?: () => void
  onDisconnected?: () => void
}

type ConnectionStatus = 'disconnected' | 'initializing' | 'connecting' | 'connected' | 'error'

export default function WhatsAppConnection({ 
  userUuid, 
  onConnected,
  onDisconnected 
}: WhatsAppConnectionProps) {
  const [status, setStatus] = useState<ConnectionStatus>('disconnected')
  const [qrCode, setQrCode] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [session, setSession] = useState<WhatsAppSession | null>(null)
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const statusCheckIntervalRef = useRef<NodeJS.Timeout | null>(null)

  // Check session status
  const checkSessionStatus = async () => {
    try {
      const response = await getSessionStatus(userUuid)
      if (response.success && response.data) {
        setSession(response.data)
        
        // Update status based on WhatsApp number presence
        if (response.data.whatsapp_number) {
          setStatus((currentStatus) => {
            if (currentStatus !== 'connected') {
              setQrCode(null) // Clear QR code when connected
              if (onConnected) onConnected()
            }
            return 'connected'
          })
        } else {
          // Check if we were connected but now disconnected
          setStatus((currentStatus) => {
            if (currentStatus === 'connected') {
              if (onDisconnected) onDisconnected()
              return 'disconnected'
            }
            return currentStatus
          })
        }
      }
    } catch (err) {
      console.error('Error checking session status:', err)
    }
  }

  // Poll for QR code
  const pollQRCode = async () => {
    try {
      const response = await getQRCode(userUuid)
      
      // Check if already connected
      if (response.alreadyConnected && response.data?.whatsapp_number) {
        setSession({
          user_uuid: userUuid,
          whatsapp_number: response.data.whatsapp_number,
          status: 'connected'
        })
        setStatus('connected')
        setQrCode(null)
        if (onConnected) onConnected()
        
        // Stop polling
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current)
          pollingIntervalRef.current = null
        }
        return
      }
      
      if (response.success && response.data?.qr_code) {
        setQrCode(response.data.qr_code)
        setStatus('connecting')
        setError(null)
      } else {
        // No QR code yet, but transition to connecting state if still initializing
        setStatus((currentStatus) => {
          if (currentStatus === 'initializing') {
            return 'connecting'
          }
          return currentStatus
        })
      }
    } catch (err: any) {
      // QR code might not be available yet, this is normal
      if (err.message && !err.message.includes('404') && !err.message.includes('timeout')) {
        console.error('Error polling QR code:', err)
      }
      // Transition to connecting state even if QR code isn't available yet
      setStatus((currentStatus) => {
        if (currentStatus === 'initializing') {
          return 'connecting'
        }
        return currentStatus
      })
    }
  }

  // Initialize WhatsApp connection
  const handleInitialize = async () => {
    try {
      setStatus('initializing')
      setError(null)
      setQrCode(null)

      // Initialize WhatsApp client
      await initializeWhatsApp(userUuid)

      // Check if already connected after initialization
      const statusResponse = await getSessionStatus(userUuid)
      if (statusResponse.success && statusResponse.data?.whatsapp_number) {
        // Already connected
        setSession(statusResponse.data)
        setStatus('connected')
        if (onConnected) onConnected()
        return
      }

      // Not connected, start polling for QR code
      // Start polling for QR code
      pollingIntervalRef.current = setInterval(pollQRCode, 3000)
      
      // Poll immediately
      await pollQRCode()

      // Set a timeout to transition from initializing to connecting
      // If no QR code after 10 seconds, assume we're waiting for QR
      setTimeout(() => {
        setStatus((currentStatus) => {
          if (currentStatus === 'initializing') {
            return 'connecting'
          }
          return currentStatus
        })
      }, 10000)

      // Check status periodically
      statusCheckIntervalRef.current = setInterval(checkSessionStatus, 5000)
      
    } catch (err: any) {
      console.error('Error initializing WhatsApp:', err)
      setError(err.message || 'Failed to initialize WhatsApp')
      setStatus('error')
    }
  }

  // Refresh QR code
  const handleRefresh = async () => {
    setQrCode(null)
    setError(null)
    await pollQRCode()
  }

  // Check initial status and auto-initialize if needed
  useEffect(() => {
    // Immediately check if already connected
    const checkInitialConnection = async () => {
      try {
        console.log(`🔍 [${userUuid}] Checking initial connection status...`);
        const response = await getSessionStatus(userUuid)
        if (response.success && response.data?.whatsapp_number) {
          console.log(`✅ [${userUuid}] Already connected!`);
          setSession(response.data)
          setStatus('connected')
          setQrCode(null)
          if (onConnected) onConnected()
          return
        }
      } catch (err) {
        console.log(`ℹ️ [${userUuid}] Not connected yet, initializing...`)
      }
      
      // Try to auto-initialize if auth state exists
      try {
        console.log(`🔄 [${userUuid}] Auto-initializing WhatsApp...`);
        await initializeWhatsApp(userUuid)
        
        // After initialization, check status
        await new Promise(resolve => setTimeout(resolve, 2000))
        const statusResponse = await getSessionStatus(userUuid)
        if (statusResponse.success && statusResponse.data?.whatsapp_number) {
          console.log(`✅ [${userUuid}] Auto-init successful, already connected!`);
          setSession(statusResponse.data)
          setStatus('connected')
          setQrCode(null)
          if (onConnected) onConnected()
          return
        }
        
        // Not connected, start polling for QR code
        console.log(`📱 [${userUuid}] Waiting for QR code...`);
        setStatus('initializing')
        pollingIntervalRef.current = setInterval(pollQRCode, 2000)
        await pollQRCode()
        
      } catch (err) {
        console.warn(`⚠️ [${userUuid}] Auto-init failed, will wait for manual init`);
        setStatus('disconnected')
      }
    }
    
    checkInitialConnection()
    
    // Set up periodic status check
    statusCheckIntervalRef.current = setInterval(checkSessionStatus, 8000)

    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
      }
      if (statusCheckIntervalRef.current) {
        clearInterval(statusCheckIntervalRef.current)
      }
    }
  }, [userUuid])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
      }
      if (statusCheckIntervalRef.current) {
        clearInterval(statusCheckIntervalRef.current)
      }
    }
  }, [])

  const getStatusIcon = () => {
    switch (status) {
      case 'connected':
        return <CheckCircle className="w-5 h-5 text-green-400" />
      case 'initializing':
      case 'connecting':
        return <Loader className="w-5 h-5 text-yellow-400 animate-spin" />
      case 'error':
        return <XCircle className="w-5 h-5 text-red-400" />
      default:
        return <XCircle className="w-5 h-5 text-gray-400" />
    }
  }

  const getStatusText = () => {
    switch (status) {
      case 'connected':
        return 'Connected'
      case 'initializing':
        return 'Initializing...'
      case 'connecting':
        return 'Waiting for QR scan...'
      case 'error':
        return 'Connection Error'
      default:
        return 'Not Connected'
    }
  }

  const getStatusColor = () => {
    switch (status) {
      case 'connected':
        return 'bg-green-500'
      case 'initializing':
      case 'connecting':
        return 'bg-yellow-500 animate-pulse'
      case 'error':
        return 'bg-red-500'
      default:
        return 'bg-gray-500'
    }
  }

  return (
    <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <div className="p-4 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-xl">
            <QrCode className="w-8 h-8 text-white" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-white">WhatsApp Connection</h3>
            <p className="text-gray-400">Connect your WhatsApp account to enable chatbot</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className={`w-3 h-3 rounded-full ${getStatusColor()}`}></div>
          <div className="flex items-center gap-2">
            {getStatusIcon()}
            <span className={`font-medium ${
              status === 'connected' ? 'text-green-400' :
              status === 'error' ? 'text-red-400' :
              status === 'connecting' || status === 'initializing' ? 'text-yellow-400' :
              'text-gray-400'
            }`}>
              {getStatusText()}
            </span>
          </div>
        </div>
      </div>

      {status === 'disconnected' && (
        <div className="text-center py-8">
          <p className="text-gray-400 mb-6">
            Click the button below to initialize WhatsApp connection and get a QR code to scan.
          </p>
          <button
            onClick={handleInitialize}
            className="px-6 py-3 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-lg font-semibold hover:shadow-lg transition-all flex items-center gap-2 mx-auto"
          >
            <QrCode className="w-5 h-5" />
            Connect WhatsApp
          </button>
        </div>
      )}

      {status === 'initializing' && (
        <div className="text-center py-8">
          <Loader className="w-12 h-12 text-yellow-400 animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Initializing WhatsApp client...</p>
        </div>
      )}

      {status === 'connecting' && !qrCode && (
        <div className="text-center py-8">
          <Loader className="w-12 h-12 text-yellow-400 animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Waiting for QR code to be generated...</p>
          <p className="text-sm text-gray-500 mt-2">This may take a few moments</p>
        </div>
      )}

      <AnimatePresence>
        {status === 'connecting' && qrCode && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="text-center py-6"
          >
            <div className="mb-4">
              <p className="text-white font-medium mb-2">Scan this QR code with WhatsApp</p>
              <p className="text-sm text-gray-400 mb-4">
                Open WhatsApp on your phone → Settings → Linked Devices → Link a Device
              </p>
            </div>
            <div className="flex justify-center mb-4">
              <div className="bg-white p-4 rounded-lg inline-block">
                <img 
                  src={qrCode} 
                  alt="WhatsApp QR Code" 
                  className="w-64 h-64"
                />
              </div>
            </div>
            <button
              onClick={handleRefresh}
              className="px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors flex items-center gap-2 mx-auto"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh QR Code
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {status === 'connected' && session?.whatsapp_number && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center py-6"
        >
          <CheckCircle className="w-16 h-16 text-green-400 mx-auto mb-4" />
          <p className="text-white font-medium mb-2">WhatsApp Connected Successfully!</p>
          <p className="text-sm text-gray-400">
            Connected to: {session.whatsapp_number}
          </p>
        </motion.div>
      )}

      {status === 'error' && error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 mb-4">
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      {status === 'error' && (
        <div className="text-center">
          <button
            onClick={handleInitialize}
            className="px-6 py-3 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-lg font-semibold hover:shadow-lg transition-all flex items-center gap-2 mx-auto"
          >
            <RefreshCw className="w-5 h-5" />
            Try Again
          </button>
        </div>
      )}
    </div>
  )
}
