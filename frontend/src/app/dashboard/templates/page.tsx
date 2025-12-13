'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Sparkles, Plus, Copy } from '@/components/Icons'

interface Template {
  id: number
  name: string
  category: string
  preview: string
}

export default function TemplatesPage() {
  const [templates] = useState<Template[]>([
    {
      id: 1,
      name: 'Promotional Sale',
      category: 'Marketing',
      preview: '🛍️ Big Sale! Get 20% off on all items. Use code SALE20. Shop now!',
    },
    {
      id: 2,
      name: 'Welcome Message',
      category: 'Greeting',
      preview: '👋 Welcome! Thank you for joining us. How can we help you today?',
    },
    {
      id: 3,
      name: 'Order Confirmation',
      category: 'Order',
      preview: '✅ Your order #{{order_id}} has been confirmed. We will deliver it soon!',
    },
    {
      id: 4,
      name: 'Reminder',
      category: 'Reminder',
      preview: '⏰ Reminder: Your appointment is scheduled for {{date}} at {{time}}.',
    },
  ])

  const [selectedCategory, setSelectedCategory] = useState<string>('All')

  const categories = ['All', 'Marketing', 'Greeting', 'Order', 'Reminder']

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Smart Templates</h1>
          <p className="text-gray-400">Pre-built message templates for quick campaign creation</p>
        </div>
        <button className="px-6 py-3 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-lg font-semibold hover:shadow-lg transition-all flex items-center gap-2">
          <Plus className="w-5 h-5" />
          Create Template
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex gap-2 flex-wrap">
        {categories.map((category) => (
          <button
            key={category}
            onClick={() => setSelectedCategory(category)}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              selectedCategory === category
                ? 'bg-whatsapp-teal text-white'
                : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {/* Templates Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {templates
          .filter((template) => selectedCategory === 'All' || template.category === selectedCategory)
          .map((template, index) => (
            <motion.div
              key={template.id}
              className="bg-gray-800 rounded-xl p-6 border border-gray-700 hover:border-whatsapp-teal transition-colors"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-lg">
                    <Sparkles className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">{template.name}</h3>
                    <span className="text-xs text-gray-400">{template.category}</span>
                  </div>
                </div>
              </div>

              <div className="bg-gray-900 rounded-lg p-4 mb-4">
                <p className="text-gray-300 text-sm">{template.preview}</p>
              </div>

              <div className="flex gap-2">
                <button className="flex-1 px-4 py-2 bg-whatsapp-teal text-white rounded-lg hover:bg-whatsapp-deep-teal transition-colors flex items-center justify-center gap-2 text-sm">
                  <Copy className="w-4 h-4" />
                  Use Template
                </button>
                <button className="px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors text-sm">
                  Edit
                </button>
              </div>
            </motion.div>
          ))}
      </div>
    </div>
  )
}

