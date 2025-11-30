'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Upload, ExternalLink, FileSpreadsheet } from '@/components/Icons'

export default function BulkUploadPage() {
  const [isDragging, setIsDragging] = useState(false)

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = () => {
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    // Handle file upload
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Bulk Contact Upload</h1>
        <p className="text-gray-400">Import groups and contacts via Excel or Google Sheets</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* File Upload */}
        <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
          <h2 className="text-xl font-bold text-white mb-4">Upload Excel/CSV File</h2>
          <div
            className={`border-2 border-dashed rounded-xl p-12 text-center transition-all ${
              isDragging
                ? 'border-whatsapp-light-green bg-whatsapp-light-green/10'
                : 'border-gray-600 hover:border-whatsapp-teal'
            }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-2xl flex items-center justify-center">
              <Upload className="w-8 h-8 text-white" />
            </div>
            <p className="text-lg font-semibold text-white mb-2">Drop your file here</p>
            <p className="text-sm text-gray-400 mb-4">or click to browse</p>
            <button className="px-6 py-3 bg-whatsapp-teal hover:bg-whatsapp-deep-teal text-white rounded-lg font-semibold transition-colors">
              Choose File
            </button>
            <p className="text-xs text-gray-500 mt-4">Supports: XLSX, CSV (max 10MB)</p>
          </div>
        </div>

        {/* Google Sheets Integration */}
        <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
          <h2 className="text-xl font-bold text-white mb-4">Import from Google Sheets</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Google Sheets URL</label>
              <div className="flex gap-2">
                <input
                  type="url"
                  placeholder="Paste Google Sheets URL"
                  className="flex-1 px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none text-white"
                />
                <button className="px-6 py-3 bg-whatsapp-accent-blue hover:bg-blue-600 text-white rounded-lg font-semibold transition-colors flex items-center gap-2">
                  <ExternalLink className="w-4 h-4" />
                  Import
                </button>
              </div>
            </div>

            <div className="p-4 bg-gray-900 rounded-lg">
              <div className="flex items-center gap-3 mb-3">
                <FileSpreadsheet className="w-6 h-6 text-whatsapp-light-green" />
                <span className="text-white font-medium">Sample Format</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-gray-700">
                      <th className="text-left py-2 px-2 text-gray-400">Name</th>
                      <th className="text-left py-2 px-2 text-gray-400">Phone</th>
                      <th className="text-left py-2 px-2 text-gray-400">Group</th>
                    </tr>
                  </thead>
                  <tbody className="text-gray-300">
                    <tr className="border-b border-gray-700">
                      <td className="py-2 px-2">John Doe</td>
                      <td className="py-2 px-2">+1234567890</td>
                      <td className="py-2 px-2">Customers</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-2">Jane Smith</td>
                      <td className="py-2 px-2">+0987654321</td>
                      <td className="py-2 px-2">VIP</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <a
                href="#"
                className="inline-flex items-center gap-1 mt-3 text-xs text-whatsapp-accent-blue hover:underline"
              >
                Download sample file
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Imports */}
      <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Recent Imports</h2>
        <div className="space-y-3">
          {[
            { file: 'contacts_dec_2024.xlsx', contacts: 250, date: '2024-12-07', status: 'Success' },
            { file: 'groups_list.csv', contacts: 45, date: '2024-12-05', status: 'Success' },
            { file: 'customers.xlsx', contacts: 180, date: '2024-12-03', status: 'Success' },
          ].map((import_, index) => (
            <div key={index} className="p-4 bg-gray-900 rounded-lg flex items-center justify-between">
              <div className="flex items-center gap-4">
                <FileSpreadsheet className="w-6 h-6 text-whatsapp-teal" />
                <div>
                  <p className="text-white font-medium">{import_.file}</p>
                  <p className="text-sm text-gray-400">{import_.contacts} contacts • {import_.date}</p>
                </div>
              </div>
              <span className="px-3 py-1 bg-green-500/20 text-green-400 rounded-full text-xs font-medium">
                {import_.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

