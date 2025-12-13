'use client'

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Check } from './Icons';

const DemoPreview = () => {
  const [isPlaying, setIsPlaying] = useState(false);

  const features = [
    'Bulk message scheduling',
    'Automated chatbot responses',
    'Campaign analytics dashboard',
    'Template management',
    'Contact import/export',
    'Real-time notifications',
  ];

  return (
    <section id="demo" className="py-20 bg-[#1a252f] dark:bg-gray-900">
      <div className="container mx-auto px-4">
        <motion.div
          className="text-center mb-16"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-3xl md:text-5xl font-bold text-white mb-4">
            See It In Action
          </h2>
          <p className="text-lg text-gray-300 max-w-2xl mx-auto">
            Watch how easy it is to automate your WhatsApp communications
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
          {/* Video/Demo Preview */}
          <motion.div
            className="relative bg-gray-800 rounded-2xl overflow-hidden shadow-2xl"
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <div className="aspect-video bg-gradient-to-br from-whatsapp-deep-teal to-whatsapp-teal flex items-center justify-center">
              {!isPlaying ? (
                <motion.button
                  className="w-20 h-20 bg-white/90 hover:bg-white rounded-full flex items-center justify-center group transition-all duration-200"
                  onClick={() => setIsPlaying(true)}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                >
                  <Play className="w-10 h-10 text-whatsapp-deep-teal ml-1" />
                </motion.button>
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <div className="text-white text-center">
                    <p className="text-xl mb-4">Demo Video</p>
                    <p className="text-gray-300">Video player would be embedded here</p>
                  </div>
                </div>
              )}
            </div>
          </motion.div>

          {/* Features List */}
          <motion.div
            className="bg-white dark:bg-gray-900 rounded-2xl p-8 shadow-xl"
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
              What You'll See
            </h3>
            <ul className="space-y-4">
              {features.map((feature, index) => (
                <motion.li
                  key={feature}
                  className="flex items-start gap-3"
                  initial={{ opacity: 0, x: -10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: index * 0.1 }}
                >
                  <div className="flex-shrink-0 w-6 h-6 bg-whatsapp-light-green rounded-full flex items-center justify-center mt-0.5">
                    <Check className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-gray-700 dark:text-gray-300">{feature}</span>
                </motion.li>
              ))}
            </ul>

            <motion.a
              href="/signup"
              className="mt-8 inline-block w-full text-center px-6 py-4 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-xl font-semibold hover:shadow-lg transition-all duration-200 focus-ring"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              Start Free Trial
            </motion.a>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default DemoPreview;

