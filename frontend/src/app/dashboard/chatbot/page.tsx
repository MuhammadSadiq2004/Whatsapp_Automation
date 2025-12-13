'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Bot, Plus, Settings, MessageCircle } from '@/components/Icons'
import WhatsAppConnection from '@/components/WhatsAppConnection'
import { getChatbots, createChatbot, type Chatbot } from '@/lib/whatsappApi'

interface Product {
  id: number
  name: string
  price: string
  stock: number
  description: string
}

interface Response {
  trigger: string
  response: string
}

export default function ChatbotPage() {
  const [chatbots, setChatbots] = useState<Chatbot[]>([])
  const [selectedChatbotId, setSelectedChatbotId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)

  const [products] = useState<Product[]>([
    { id: 1, name: 'T-Shirt', price: '$29.99', stock: 50, description: 'Cotton t-shirt in various colors' },
    { id: 2, name: 'Jeans', price: '$49.99', stock: 30, description: 'Classic blue jeans' },
    { id: 3, name: 'Sneakers', price: '$79.99', stock: 25, description: 'Comfortable running shoes' },
  ])

  const [responses] = useState<Response[]>([
    { trigger: 'hello', response: 'Hello! How can I help you today?' },
    { trigger: 'price', response: 'Our prices start from $29.99. Would you like to see our catalog?' },
    { trigger: 'order', response: 'I can help you place an order! What would you like to buy?' },
  ])

  // Fetch chatbots on mount
  useEffect(() => {
    loadChatbots()
  }, [])

  const loadChatbots = async () => {
    try {
      setLoading(true)
      setError(null)
      // TODO: Get user_id from auth context or localStorage
      const userId = 1 // Replace with actual user ID
      const response = await getChatbots(userId)
      if (response.success) {
        setChatbots(response.data)
        // Auto-select first chatbot if available
        if (response.data.length > 0 && !selectedChatbotId) {
          setSelectedChatbotId(response.data[0].id)
        }
      }
    } catch (err: any) {
      console.error('Error loading chatbots:', err)
      setError(err.message || 'Failed to load chatbots')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateChatbot = async () => {
    try {
      setIsCreating(true)
      setError(null)
      const userId = 1 // Replace with actual user ID
      const response = await createChatbot('My Chatbot', userId)
      if (response.success) {
        await loadChatbots()
        setSelectedChatbotId(response.data.id)
      }
    } catch (err: any) {
      console.error('Error creating chatbot:', err)
      setError(err.message || 'Failed to create chatbot')
    } finally {
      setIsCreating(false)
    }
  }

  const selectedChatbot = chatbots.find(c => c.id === selectedChatbotId)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Chatbot Assistant</h1>
          <p className="text-gray-400">Configure automated responses and product recommendations</p>
        </div>
        <div className="flex gap-3">
          <button className="px-6 py-3 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Settings
          </button>
          <button className="px-6 py-3 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-lg font-semibold hover:shadow-lg transition-all flex items-center gap-2">
            <Plus className="w-5 h-5" />
            Add Response
          </button>
        </div>
      </div>

      {/* Chatbot Selection */}
      {chatbots.length > 0 && (
        <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Select Chatbot
          </label>
          <select
            value={selectedChatbotId || ''}
            onChange={(e) => setSelectedChatbotId(e.target.value)}
            className="w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-whatsapp-teal"
          >
            {chatbots.map((chatbot) => (
              <option key={chatbot.id} value={chatbot.id}>
                {chatbot.name} {chatbot.whatsapp_number ? `(${chatbot.whatsapp_number})` : ''}
              </option>
            ))}
          </select>
            </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
          <p className="text-red-400 text-sm">{error}</p>
            </div>
      )}

      {/* WhatsApp Connection */}
      {selectedChatbotId ? (
        <WhatsAppConnection
          chatbotId={selectedChatbotId}
          onConnected={() => {
            loadChatbots() // Refresh chatbot list to show updated status
          }}
          onDisconnected={() => {
            loadChatbots() // Refresh chatbot list
          }}
        />
      ) : (
        <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
          <div className="text-center py-8">
            <Bot className="w-16 h-16 text-gray-600 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-white mb-2">No Chatbot Selected</h3>
            <p className="text-gray-400 mb-6">
              {chatbots.length === 0
                ? 'Create your first chatbot to get started'
                : 'Please select a chatbot from the dropdown above'}
            </p>
            {chatbots.length === 0 && (
              <button
                onClick={handleCreateChatbot}
                disabled={isCreating}
                className="px-6 py-3 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-lg font-semibold hover:shadow-lg transition-all flex items-center gap-2 mx-auto disabled:opacity-50"
              >
                <Plus className="w-5 h-5" />
                {isCreating ? 'Creating...' : 'Create Chatbot'}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Product Catalog */}
        <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
          <h2 className="text-xl font-bold text-white mb-4">Product Catalog</h2>
          <div className="space-y-3">
            {products.map((product) => (
              <div key={product.id} className="p-4 bg-gray-900 rounded-lg flex items-center justify-between">
                <div>
                  <p className="text-white font-medium">{product.name}</p>
                  <p className="text-sm text-gray-400">{product.description}</p>
                  <p className="text-sm text-whatsapp-light-green mt-1">{product.price} • Stock: {product.stock}</p>
                </div>
                <button className="px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors text-sm">
                  Edit
                </button>
              </div>
            ))}
          </div>
          <button className="w-full mt-4 px-4 py-3 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors flex items-center justify-center gap-2">
            <Plus className="w-5 h-5" />
            Add Product
          </button>
        </div>

        {/* Automated Responses */}
        <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
          <h2 className="text-xl font-bold text-white mb-4">Automated Responses</h2>
          <div className="space-y-3">
            {responses.map((item, index) => (
              <div key={index} className="p-4 bg-gray-900 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <MessageCircle className="w-4 h-4 text-whatsapp-teal" />
                  <span className="text-sm font-medium text-whatsapp-light-green">Trigger: "{item.trigger}"</span>
                </div>
                <p className="text-gray-300 text-sm">{item.response}</p>
                <div className="flex gap-2 mt-3">
                  <button className="flex-1 px-3 py-1.5 bg-gray-700 text-white rounded text-xs hover:bg-gray-600 transition-colors">
                    Edit
                  </button>
                  <button className="flex-1 px-3 py-1.5 bg-red-500/20 text-red-400 rounded text-xs hover:bg-red-500/30 transition-colors">
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Order Placement Flow */}
      <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Order Placement Flow</h2>
        <div className="space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-8 h-8 bg-whatsapp-teal rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">
              1
            </div>
            <div>
              <h3 className="text-white font-medium mb-1">Customer selects product</h3>
              <p className="text-gray-400 text-sm">Chatbot shows product catalog when customer asks about products</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="w-8 h-8 bg-whatsapp-teal rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">
              2
            </div>
            <div>
              <h3 className="text-white font-medium mb-1">Collect quantity and details</h3>
              <p className="text-gray-400 text-sm">Chatbot asks for quantity, delivery address, and contact information</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="w-8 h-8 bg-whatsapp-teal rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">
              3
            </div>
            <div>
              <h3 className="text-white font-medium mb-1">Order confirmation</h3>
              <p className="text-gray-400 text-sm">Order is placed and appears in Orders Dashboard for processing</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

