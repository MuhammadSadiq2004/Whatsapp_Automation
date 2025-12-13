'use client'

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import mockData from '../data/mockData.json';
import { Check } from './Icons';

interface ChatMessage {
  id: number;
  type: string;
  text: string;
  time: string;
  highlight?: boolean;
}

interface Order {
  id: string;
  items: string;
  total: string;
  status: string;
}

const ChatbotOrders = () => {
  const { chatMessages, orders } = mockData;
  const [displayedMessages, setDisplayedMessages] = useState<ChatMessage[]>([]);
  const [displayedOrders, setDisplayedOrders] = useState<Order[]>([]);
  const [currentMessageIndex, setCurrentMessageIndex] = useState(0);

  useEffect(() => {
    if (currentMessageIndex < chatMessages.length) {
      const timer = setTimeout(() => {
        setDisplayedMessages((prev) => [...prev, chatMessages[currentMessageIndex]]);
        
        // Add order when the "Add to cart" message appears
        if (chatMessages[currentMessageIndex].highlight && currentMessageIndex === 3) {
          setTimeout(() => {
            setDisplayedOrders([orders[0]]);
          }, 500);
        }
        
        setCurrentMessageIndex((prev) => prev + 1);
      }, 1500);

      return () => clearTimeout(timer);
    }
  }, [currentMessageIndex, chatMessages, orders]);

  return (
    <section className="py-20 bg-white dark:bg-gray-900">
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
            Chatbot & Orders
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Answer queries, recommend products, and place orders automatically
          </p>
          <div className="inline-flex items-center gap-2 mt-4 px-4 py-2 bg-whatsapp-light-green/10 dark:bg-whatsapp-light-green/20 rounded-full">
            <Check className="w-5 h-5 text-whatsapp-light-green" />
            <span className="text-sm font-medium text-whatsapp-deep-teal dark:text-whatsapp-light-green">
              Order via WhatsApp
            </span>
          </div>
        </motion.div>

        {/* Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
          {/* Chat Mock */}
          <motion.div
            className="bg-whatsapp-off-white dark:bg-gray-800 rounded-3xl p-6 shadow-xl"
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            {/* Phone Header */}
            <div className="bg-whatsapp-deep-teal rounded-t-2xl px-6 py-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-whatsapp-light-green rounded-full flex items-center justify-center text-white font-bold">
                  B
                </div>
                <div>
                  <p className="text-white font-semibold">Bot Assistant</p>
                  <p className="text-whatsapp-pale-bubble text-xs">Online</p>
                </div>
              </div>
            </div>

            {/* Messages */}
            <div className="space-y-4 min-h-[400px] p-4">
              <AnimatePresence>
                {displayedMessages.map((message) => (
                  <motion.div
                    key={message.id}
                    className={`flex ${message.type === 'sent' ? 'justify-end' : 'justify-start'}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3 }}
                  >
                    <div
                      className={`max-w-[75%] px-4 py-3 rounded-2xl ${
                        message.type === 'sent'
                          ? 'bg-whatsapp-pale-bubble dark:bg-whatsapp-deep-teal rounded-br-sm'
                          : 'bg-white dark:bg-gray-700 rounded-bl-sm'
                      } ${message.highlight ? 'ring-2 ring-whatsapp-light-green' : ''}`}
                    >
                      <p className="text-sm text-gray-900 dark:text-white">{message.text}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 text-right">
                        {message.time}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </motion.div>

          {/* Orders Dashboard */}
          <motion.div
            className="bg-white dark:bg-gray-900 rounded-2xl p-8 shadow-xl border border-gray-100 dark:border-gray-800"
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
              Orders Dashboard
            </h3>

            <div className="space-y-4">
              <AnimatePresence>
                {displayedOrders.map((order) => (
                  <motion.div
                    key={order.id}
                    className="p-6 bg-gradient-to-br from-whatsapp-pale-bubble/20 to-whatsapp-off-white dark:from-gray-800 dark:to-gray-700 rounded-xl border border-whatsapp-light-green/20"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <p className="font-bold text-gray-900 dark:text-white">{order.id}</p>
                        <p className="text-sm text-gray-600 dark:text-gray-400">{order.items}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-whatsapp-teal dark:text-whatsapp-light-green">
                          {order.total}
                        </p>
                        <span
                          className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                            order.status === 'confirmed'
                              ? 'bg-whatsapp-light-green/20 text-whatsapp-deep-teal dark:text-whatsapp-light-green'
                              : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                          }`}
                        >
                          {order.status}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* Placeholder Orders */}
              {orders.slice(1).map((order, index) => (
                <motion.div
                  key={order.id}
                  className="p-6 bg-gray-50 dark:bg-gray-800 rounded-xl opacity-50"
                  initial={{ opacity: 0 }}
                  whileInView={{ opacity: 0.5 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: index * 0.1 }}
                >
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <p className="font-bold text-gray-900 dark:text-white">{order.id}</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">{order.items}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-gray-700 dark:text-gray-300">{order.total}</p>
                      <span className="inline-block px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">
                        {order.status}
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Stats */}
            <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center">
                  <p className="text-2xl font-bold text-whatsapp-teal dark:text-whatsapp-light-green">
                    342
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Total Orders</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-whatsapp-teal dark:text-whatsapp-light-green">
                    $8,450
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Revenue</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default ChatbotOrders;
