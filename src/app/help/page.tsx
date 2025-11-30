'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
import Header from '../../components/Header'
import Footer from '../../components/Footer'
import { HelpCircle, Book, Video, MessageCircle } from '../../components/Icons'

export default function HelpPage() {
  const helpSections = [
    {
      title: 'Getting Started',
      items: [
        { name: 'How to create your first campaign', icon: Book },
        { name: 'Setting up your chatbot', icon: MessageCircle },
        { name: 'Importing contacts', icon: Book },
      ],
    },
    {
      title: 'Tutorials',
      items: [
        { name: 'Video: Campaign Management', icon: Video },
        { name: 'Video: Chatbot Configuration', icon: Video },
        { name: 'Video: Bulk Upload Guide', icon: Video },
      ],
    },
    {
      title: 'Support',
      items: [
        { name: 'Contact Support Team', icon: MessageCircle },
        { name: 'FAQ Section', icon: HelpCircle },
        { name: 'API Documentation', icon: Book },
      ],
    },
  ]

  return (
    <div className="App">
      <Header />
      <main className="pt-20 min-h-screen bg-gray-900">
        <section className="py-20">
          <div className="container mx-auto px-4">
            <motion.div
              className="max-w-4xl mx-auto"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="text-center mb-12">
                <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">Help & Support</h1>
                <p className="text-lg text-gray-400">Find answers and learn how to use our platform</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
                {helpSections.map((section, index) => (
                  <motion.div
                    key={section.title}
                    className="bg-gray-800 rounded-xl p-6 border border-gray-700"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.1 }}
                  >
                    <h2 className="text-xl font-bold text-white mb-4">{section.title}</h2>
                    <ul className="space-y-3">
                      {section.items.map((item, itemIndex) => {
                        const Icon = item.icon
                        return (
                          <li key={itemIndex}>
                            <a
                              href="#"
                              className="flex items-center gap-3 text-gray-300 hover:text-whatsapp-light-green transition-colors"
                            >
                              <Icon className="w-5 h-5" />
                              <span>{item.name}</span>
                            </a>
                          </li>
                        )
                      })}
                    </ul>
                  </motion.div>
                ))}
              </div>

              <div className="bg-gray-800 rounded-xl p-8 border border-gray-700">
                <h2 className="text-2xl font-bold text-white mb-4">Still need help?</h2>
                <p className="text-gray-400 mb-6">
                  Our support team is available 24/7 to assist you. Contact us via email or WhatsApp.
                </p>
                <div className="flex flex-col sm:flex-row gap-4">
                  <a
                    href="mailto:mstariq.bese23seecs@seecs.edu.pk"
                    className="px-6 py-3 bg-whatsapp-teal text-white rounded-lg hover:bg-whatsapp-deep-teal transition-colors text-center"
                  >
                    Email Support
                  </a>
                  <a
                    href="https://wa.me/923082952571"
                    className="px-6 py-3 bg-whatsapp-light-green text-whatsapp-deep-teal rounded-lg hover:bg-green-500 transition-colors text-center"
                  >
                    WhatsApp Support
                  </a>
                </div>
              </div>
            </motion.div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}

