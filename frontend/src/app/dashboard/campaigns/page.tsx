'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { CalendarClock, Plus, Users, User, Clock, Image as ImageIcon } from '@/components/Icons'

interface Campaign {
  id: number
  name: string
  type: 'Group' | 'Individual'
  target: string
  message: string
  schedule: string
  status: string
}

export default function CampaignsPage() {
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [campaigns] = useState<Campaign[]>([
    {
      id: 1,
      name: 'Weekend Sale Campaign',
      type: 'Group',
      target: '50 groups',
      message: '🛍 Weekend Sale – 20% Off Everything!',
      schedule: '2024-12-07 10:00 AM',
      status: 'Scheduled',
    },
    {
      id: 2,
      name: 'Membership Renewal Reminder',
      type: 'Individual',
      target: '200 contacts',
      message: 'Reminder: Your membership expires next week.',
      schedule: 'Daily at 9:00 AM',
      status: 'Active',
    },
  ])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Campaigns</h1>
          <p className="text-gray-400">Create and manage your WhatsApp campaigns</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="px-6 py-3 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-lg font-semibold hover:shadow-lg transition-all flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Create Campaign
        </button>
      </div>

      {/* Campaigns List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {campaigns.map((campaign) => (
          <motion.div
            key={campaign.id}
            className="bg-gray-800 rounded-xl p-6 border border-gray-700 hover:border-whatsapp-teal transition-colors"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold text-white mb-1">{campaign.name}</h3>
                <div className="flex items-center gap-2 text-sm text-gray-400">
                  {campaign.type === 'Group' ? (
                    <Users className="w-4 h-4" />
                  ) : (
                    <User className="w-4 h-4" />
                  )}
                  <span>{campaign.target}</span>
                </div>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                campaign.status === 'Active' ? 'bg-green-500/20 text-green-400' :
                'bg-yellow-500/20 text-yellow-400'
              }`}>
                {campaign.status}
              </span>
            </div>

            <p className="text-gray-300 mb-4">{campaign.message}</p>

            <div className="flex items-center gap-2 text-sm text-gray-400 mb-4">
              <Clock className="w-4 h-4" />
              <span>{campaign.schedule}</span>
            </div>

            <div className="flex gap-2">
              <button className="flex-1 px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors">
                Edit
              </button>
              <button className="flex-1 px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors">
                Delete
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Create Campaign Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <motion.div
            className="bg-gray-800 rounded-xl p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <h2 className="text-2xl font-bold text-white mb-6">Create New Campaign</h2>
            <form className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Campaign Name</label>
                <input
                  type="text"
                  className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none"
                  placeholder="e.g., Weekend Sale Campaign"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Campaign Type</label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    type="button"
                    className="p-4 bg-gray-700 border-2 border-gray-600 rounded-lg hover:border-whatsapp-teal transition-colors text-left"
                  >
                    <Users className="w-6 h-6 text-whatsapp-teal mb-2" />
                    <p className="text-white font-medium">Group Campaign</p>
                    <p className="text-sm text-gray-400">Send to multiple groups</p>
                  </button>
                  <button
                    type="button"
                    className="p-4 bg-gray-700 border-2 border-gray-600 rounded-lg hover:border-whatsapp-teal transition-colors text-left"
                  >
                    <User className="w-6 h-6 text-whatsapp-teal mb-2" />
                    <p className="text-white font-medium">Individual Campaign</p>
                    <p className="text-sm text-gray-400">Send to individual contacts</p>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Message</label>
                <textarea
                  rows={4}
                  className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none"
                  placeholder="Enter your message here..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Schedule</label>
                <div className="grid grid-cols-2 gap-4">
                  <input
                    type="date"
                    className="px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none"
                  />
                  <input
                    type="time"
                    className="px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Attach Image (Optional)</label>
                <button
                  type="button"
                  className="w-full p-6 border-2 border-dashed border-gray-600 rounded-lg hover:border-whatsapp-teal transition-colors flex items-center justify-center gap-2 text-gray-400"
                >
                  <ImageIcon className="w-6 h-6" />
                  <span>Click to upload image</span>
                </button>
              </div>

              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 px-6 py-3 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-lg font-semibold hover:shadow-lg transition-all"
                >
                  Create Campaign
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  )
}

