import React from 'react';
import { motion } from 'framer-motion';
import mockData from '../data/mockData.json';
import { TrendingUp } from './Icons';

const CampaignsTeaser = () => {
  const { campaigns } = mockData;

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
            Campaign Dashboard
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Run and compare campaigns, track group vs. individual performance
          </p>
        </motion.div>

        {/* Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
          {/* Campaign Composer */}
          <motion.div
            className="bg-white dark:bg-gray-900 rounded-2xl p-8 shadow-xl"
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
              Campaign Composer
            </h3>

            {/* Subject */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Campaign Name
              </label>
              <div className="px-4 py-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
                <p className="text-gray-900 dark:text-white font-medium">
                  {campaigns.composer.subject}
                </p>
              </div>
            </div>

            {/* Message Preview */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Message Preview
              </label>
              <div className="space-y-2">
                <div className="bg-whatsapp-pale-bubble dark:bg-whatsapp-deep-teal/30 px-4 py-3 rounded-2xl rounded-bl-sm max-w-[85%]">
                  <p className="text-sm text-gray-900 dark:text-white">
                    {campaigns.composer.message}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    10:00 AM
                  </p>
                </div>
              </div>
            </div>

            {/* Schedule */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Schedule
              </label>
              <div className="px-4 py-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
                <p className="text-gray-900 dark:text-white">
                  {new Date(campaigns.composer.schedule).toLocaleString('en-US', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              </div>
            </div>

            {/* Images */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Attachments
              </label>
              <div className="flex gap-2">
                {[...Array(campaigns.composer.images)].map((_, i) => (
                  <div
                    key={i}
                    className="w-16 h-16 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-lg flex items-center justify-center text-white text-xs font-medium"
                  >
                    IMG {i + 1}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Live Stats */}
          <motion.div
            className="bg-white dark:bg-gray-900 rounded-2xl p-8 shadow-xl"
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white">
                Live Stats
              </h3>
              <TrendingUp className="w-6 h-6 text-whatsapp-light-green" />
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-6 mb-8">
              {Object.entries(campaigns.stats).map(([key, value], index) => (
                <motion.div
                  key={key}
                  className="text-center p-6 bg-gradient-to-br from-whatsapp-pale-bubble/30 to-whatsapp-off-white dark:from-gray-800 dark:to-gray-700 rounded-xl"
                  initial={{ opacity: 0, scale: 0.8 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: index * 0.1 }}
                >
                  <p className="text-3xl font-bold text-whatsapp-teal dark:text-whatsapp-light-green mb-2">
                    {value.toLocaleString()}
                  </p>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-400 capitalize">
                    {key}
                  </p>
                </motion.div>
              ))}
            </div>

            {/* Mini Chart */}
            <div className="mt-8">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-4">
                Engagement Over Time
              </p>
              <div className="h-32 flex items-end justify-between gap-2">
                {[45, 52, 48, 65, 78, 85, 72].map((height, i) => (
                  <motion.div
                    key={i}
                    className="flex-1 bg-gradient-to-t from-whatsapp-teal to-whatsapp-light-green rounded-t-lg"
                    style={{ height: `${height}%` }}
                    initial={{ height: 0 }}
                    whileInView={{ height: `${height}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: i * 0.05 }}
                  />
                ))}
              </div>
              <div className="flex justify-between mt-2 text-xs text-gray-500 dark:text-gray-400">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                  <span key={day}>{day}</span>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default CampaignsTeaser;
