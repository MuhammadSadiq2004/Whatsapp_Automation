'use client'

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import { Shield, CheckCircle, MessageCircle, Mail, Phone, MapPin } from '../../components/Icons';

export default function AboutPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const faqs = [
    {
      id: 1,
      question: 'What is WhatsApp Automation?',
      answer: "It helps shops run their WhatsApp. A chatbot answers customer questions and takes orders, complaints are recorded for your team, and you can send campaigns to customers who agreed to hear from you.",
    },
    {
      id: 2,
      question: 'How does the platform work?',
      answer: "You connect your WhatsApp Business number through Meta's official Cloud API, then add your products and policies. The bot answers customers from that information. Orders, complaints and chats that need a person appear in your dashboard.",
    },
    {
      id: 3,
      question: 'Is it safe to use?',
      answer: "Your dashboard needs a login, and each business can only see its own data. Your WhatsApp access token is stored encrypted and never shown again. To write its replies, the bot sends customer messages, along with relevant product and policy text, to Google's Gemini AI service. Messages travel through WhatsApp, which is run by Meta.",
    },
    {
      id: 4,
      question: 'What features are included?',
      answer: "The chatbot, orders, complaint tickets, a shared inbox, products, a knowledge base, contacts, campaigns with approved templates, support analytics and webhooks. Every account has all of them.",
    },
    {
      id: 5,
      question: 'Can I integrate with other tools?',
      answer: "Yes, with webhooks. The app can send events such as new orders, complaints and opt-outs to any web address you choose. There are no ready-made integrations for specific CRM or shop systems.",
    },
    {
      id: 6,
      question: 'What kind of support do you provide?',
      answer: "You can contact us by email or WhatsApp using the details on this page. The Help page has a step-by-step setup guide.",
    },
  ];

  const contactDetails = [
    {
      icon: <Mail className="w-6 h-6" />,
      label: 'Email',
      value: 'mstariq.bese23seecs@seecs.edu.pk',
      link: 'mailto:mstariq.bese23seecs@seecs.edu.pk',
    },
    {
      icon: <Mail className="w-6 h-6" />,
      label: 'Email',
      value: 'msfaisal.bese23seecs@seecs.edu.pk',
      link: 'mailto:msfaisal.bese23seecs@seecs.edu.pk',
    },
    {
      icon: <Phone className="w-6 h-6" />,
      label: 'Phone',
      value: '+923082952571',
      link: 'tel:+923082952571',
    },
    {
      icon: <MessageCircle className="w-6 h-6" />,
      label: 'WhatsApp',
      value: '+923082952571',
      link: 'https://wa.me/923082952571',
    },
    {
      icon: <MapPin className="w-6 h-6" />,
      label: 'Address',
      value: 'Seecs, Nust, Islamabad',
      link: null,
    },
  ];

  return (
    <div className="App">
      <Header />
      <main className="pt-16">
        <section className="pt-16 pb-6 bg-canvas">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-ink">About WhatsApp Automation</h1>
            <p className="text-lg text-muted mt-4 text-pretty">
              Helping shops answer customers, take orders and handle complaints on WhatsApp
            </p>
          </div>
        </section>

        {/* Application Details */}
        <section className="py-20 bg-subtle">
          <div className="container mx-auto px-4">
            <motion.div
              className="max-w-4xl mx-auto"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
            >
              <h2 className="text-3xl md:text-4xl font-bold text-ink mb-8 text-center">
                About Our Application
              </h2>
              <div className="prose prose-lg max-w-none">
                <p className="text-muted leading-relaxed mb-6">
                  WhatsApp Automation helps businesses look after customers on WhatsApp. With it you can:
                </p>
                <ul className="list-disc list-inside space-y-3 text-muted mb-8">
                  <li>Answer customer questions with a chatbot that uses your products and policies</li>
                  <li>Take orders in the chat, at the prices you set</li>
                  <li>Record complaints and send the serious ones to a person</li>
                  <li>Reply to customers yourself from one inbox</li>
                  <li>Send campaigns to customers who agreed to hear from you</li>
                  <li>See common issues and how many complaints were resolved</li>
                  <li>Import products and contacts from a file</li>
                </ul>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Core Values */}
        <section className="py-20 bg-surface">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl md:text-4xl font-bold text-ink mb-12 text-center">
              Our Core Values
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
              {[
                {
                  title: 'Privacy First',
                  description: 'Each business can only see its own customers, chats and orders.',
                  icon: <Shield className="w-5 h-5" />,
                },
                {
                  title: 'Reliability',
                  description: 'Failed deliveries are shown with the reason, so nothing gets lost quietly.',
                  icon: <CheckCircle className="w-5 h-5" />,
                },
                {
                  title: 'People in Control',
                  description: 'The bot hands complaints and tricky chats to your team, and you can take over any chat.',
                  icon: <MessageCircle className="w-5 h-5" />,
                },
              ].map((value, index) => (
                <motion.div
                  key={value.title}
                  className="border-t border-line-strong pt-5"
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: index * 0.1 }}
                >
                  <div className="text-brand-ink mb-3">
                    {value.icon}
                  </div>
                  <h3 className="font-semibold text-ink mb-1.5">
                    {value.title}
                  </h3>
                  <p className="text-muted">
                    {value.description}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQs */}
        <section className="py-20 bg-subtle">
          <div className="container mx-auto px-4">
            <motion.div
              className="max-w-4xl mx-auto"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
            >
              <h2 className="text-3xl md:text-4xl font-bold text-ink mb-12 text-center">
                Frequently Asked Questions
              </h2>
              <div className="space-y-4">
                {faqs.map((faq) => (
                  <motion.div
                    key={faq.id}
                    className="bg-surface rounded-xl overflow-hidden"
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.3 }}
                  >
                    <button
                      className="w-full px-6 py-4 text-left flex items-center justify-between focus-ring rounded-xl"
                      onClick={() => setOpenFaq(openFaq === faq.id ? null : faq.id)}
                    >
                      <span className="font-semibold text-ink">
                        {faq.question}
                      </span>
                      <svg
                        className={`w-5 h-5 text-brand-ink transition-transform duration-200 ${
                          openFaq === faq.id ? 'rotate-180' : ''
                        }`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                    {openFaq === faq.id && (
                      <motion.div
                        className="px-6 pb-4 text-muted"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.3 }}
                      >
                        {faq.answer}
                      </motion.div>
                    )}
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </div>
        </section>

        {/* Contact Details */}
        <section className="py-20 bg-surface">
          <div className="container mx-auto px-4">
            <motion.div
              className="max-w-4xl mx-auto"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
            >
              <h2 className="text-3xl md:text-4xl font-bold text-ink mb-12 text-center">
                Get In Touch
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {contactDetails.map((contact, index) => (
                  <motion.a
                    key={contact.link || contact.label}
                    href={contact.link || '#'}
                    className="rounded-xl p-6 ring-1 ring-line hover:bg-subtle transition-colors focus-ring"
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.3, delay: index * 0.1 }}
                  >
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-brand-soft rounded-lg text-brand-ink">
                        {contact.icon}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-ink mb-1">
                          {contact.label}
                        </h3>
                        <p className="text-muted break-words">
                          {contact.value}
                        </p>
                      </div>
                    </div>
                  </motion.a>
                ))}
              </div>
            </motion.div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
