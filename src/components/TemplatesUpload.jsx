import React, { useState } from 'react';
import { motion } from 'framer-motion';
import mockData from '../data/mockData.json';
import { ExternalLink } from './Icons';

const TemplatesUpload = () => {
  const { templates } = mockData;
  const [activeTemplate, setActiveTemplate] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    // Handle file upload logic here
  };

  return (
    <section className="py-20 bg-whatsapp-off-white dark:bg-gray-800">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <motion.div
          className="text-center mb-16"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-3xl md:text-5xl font-bold text-gray-900 dark:text-white mb-4">
            Smart Templates & Bulk Upload
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Ready-made templates and instant contact imports
          </p>
        </motion.div>

        {/* Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
          {/* Template Gallery */}
          <motion.div
            className="bg-white dark:bg-gray-900 rounded-2xl p-8 shadow-xl"
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
              Template Gallery
            </h3>

            {/* Template List */}
            <div className="space-y-3 mb-6">
              {templates.map((template, index) => (
                <motion.button
                  key={template.id}
                  className={`w-full text-left p-4 rounded-xl transition-all duration-200 ${
                    activeTemplate === index
                      ? 'bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white shadow-lg'
                      : 'bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                  onClick={() => setActiveTemplate(index)}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <p className="font-semibold">{template.name}</p>
                </motion.button>
              ))}
            </div>

            {/* Preview */}
            <div className="bg-whatsapp-off-white dark:bg-gray-800 rounded-2xl p-6">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-4">
                Preview
              </p>
              <motion.div
                key={activeTemplate}
                className="bg-whatsapp-pale-bubble dark:bg-whatsapp-deep-teal/30 px-4 py-3 rounded-2xl rounded-bl-sm max-w-[85%]"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3 }}
              >
                <p className="text-sm text-gray-900 dark:text-white">
                  {templates[activeTemplate].preview}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">10:00 AM</p>
              </motion.div>

              {/* Merge Fields Info */}
              <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                <p className="text-xs text-blue-900 dark:text-blue-300">
                  <span className="font-semibold">Merge fields:</span> Use{' '}
                  <code className="bg-blue-100 dark:bg-blue-900/50 px-1 rounded">
                    {'{{name}}'}
                  </code>
                  ,{' '}
                  <code className="bg-blue-100 dark:bg-blue-900/50 px-1 rounded">
                    {'{{order_id}}'}
                  </code>
                  , etc.
                </p>
              </div>
            </div>
          </motion.div>

          {/* Bulk Upload */}
          <motion.div
            className="bg-white dark:bg-gray-900 rounded-2xl p-8 shadow-xl"
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
              Bulk Contact Upload
            </h3>

            {/* Drag & Drop Zone */}
            <div
              className={`border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-200 ${
                isDragging
                  ? 'border-whatsapp-light-green bg-whatsapp-light-green/10'
                  : 'border-gray-300 dark:border-gray-600 hover:border-whatsapp-teal dark:hover:border-whatsapp-light-green'
              }`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-2xl flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-white"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  viewBox="0 0 24 24"
                >
                  <path d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>

              <p className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                Drop your file here
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                or click to browse
              </p>

              <button className="px-6 py-3 bg-whatsapp-teal hover:bg-whatsapp-deep-teal text-white rounded-lg font-semibold transition-colors duration-200 focus-ring">
                Choose File
              </button>

              <p className="text-xs text-gray-500 dark:text-gray-400 mt-4">
                Supports: XLSX, CSV (max 10MB)
              </p>
            </div>

            {/* Google Sheets Integration */}
            <div className="mt-6">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                Or import from Google Sheets
              </p>
              <div className="flex gap-2">
                <input
                  type="url"
                  placeholder="Paste Google Sheets URL"
                  className="flex-1 px-4 py-3 bg-gray-50 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-whatsapp-accent-blue focus:border-transparent outline-none text-gray-900 dark:text-white"
                />
                <button className="px-6 py-3 bg-whatsapp-accent-blue hover:bg-blue-600 text-white rounded-lg font-semibold transition-colors duration-200 focus-ring flex items-center gap-2">
                  <ExternalLink className="w-4 h-4" />
                  Import
                </button>
              </div>
            </div>

            {/* Sample Format */}
            <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-800 rounded-xl">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                Sample Format
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th className="text-left py-2 px-2 text-gray-600 dark:text-gray-400">Name</th>
                      <th className="text-left py-2 px-2 text-gray-600 dark:text-gray-400">Phone</th>
                      <th className="text-left py-2 px-2 text-gray-600 dark:text-gray-400">Group</th>
                    </tr>
                  </thead>
                  <tbody className="text-gray-900 dark:text-white">
                    <tr className="border-b border-gray-200 dark:border-gray-700">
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
                href="#sample"
                className="inline-flex items-center gap-1 mt-3 text-xs text-whatsapp-accent-blue hover:underline"
              >
                Download sample file
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default TemplatesUpload;
