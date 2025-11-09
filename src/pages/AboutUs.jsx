import React, { useState } from 'react';
import { motion } from 'framer-motion';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { Shield, Zap, Globe, MessageCircle, Mail, Phone, MapPin } from '../components/Icons';

const AboutUs = () => {
  const [openFaq, setOpenFaq] = useState(null);

  const faqs = [
    {
      id: 1,
      question: 'What is WhatsApp Automation?',
      answer: 'WhatsApp Automation is a platform that helps businesses automate their WhatsApp communications, including bulk messaging, chatbot responses, campaign management, and analytics. It enables businesses to scale their customer communications efficiently while maintaining privacy and compliance.',
    },
    {
      id: 2,
      question: 'How does the platform work?',
      answer: 'Our platform connects to your WhatsApp Business account via secure APIs. You can create campaigns, schedule messages, set up automated chatbot responses, and track performance through our intuitive dashboard. All communications are encrypted and comply with WhatsApp\'s policies.',
    },
    {
      id: 3,
      question: 'Is it safe to use?',
      answer: 'Yes, absolutely. We prioritize security and privacy. All data is encrypted in transit and at rest. We comply with GDPR, CCPA, and other data protection regulations. Your customer data is never shared with third parties without explicit consent.',
    },
    {
      id: 4,
      question: 'What features are included?',
      answer: 'Our platform includes bulk messaging, campaign management, chatbot automation, template management, contact import/export, analytics dashboard, scheduling, and real-time notifications. Advanced features are available in higher-tier plans.',
    },
    {
      id: 5,
      question: 'Can I integrate with other tools?',
      answer: 'Yes, we offer API access and integrations with popular CRM systems, e-commerce platforms, and marketing tools. Our API documentation is available for developers to build custom integrations.',
    },
    {
      id: 6,
      question: 'What kind of support do you provide?',
      answer: 'We offer 24/7 customer support via email and chat. Enterprise customers get dedicated account managers and priority support. We also provide comprehensive documentation, video tutorials, and webinars.',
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
      <main className="pt-20">
        {/* Hero Section */}
        <section className="py-20 bg-gradient-to-br from-whatsapp-deep-teal to-whatsapp-teal text-white">
          <div className="container mx-auto px-4">
            <motion.div
              className="max-w-3xl mx-auto text-center"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <h1 className="text-4xl md:text-6xl font-bold mb-6">
                About WhatsApp Automation
              </h1>
              <p className="text-xl text-whatsapp-pale-bubble">
                Empowering businesses to communicate at scale with privacy, reliability, and innovation
              </p>
            </motion.div>
          </div>
        </section>

        {/* Application Details */}
        <section className="py-20 bg-white dark:bg-gray-900">
          <div className="container mx-auto px-4">
            <motion.div
              className="max-w-4xl mx-auto"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
            >
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-8 text-center">
                About Our Application
              </h2>
              <div className="prose prose-lg dark:prose-invert max-w-none">
                <p className="text-gray-600 dark:text-gray-400 leading-relaxed mb-6">
                  WhatsApp Automation is a comprehensive platform designed to help businesses of all sizes automate and scale their WhatsApp communications. Built with privacy and security at its core, our platform enables you to:
                </p>
                <ul className="list-disc list-inside space-y-3 text-gray-600 dark:text-gray-400 mb-8">
                  <li>Send bulk messages to multiple contacts and groups simultaneously</li>
                  <li>Schedule campaigns in advance for optimal engagement</li>
                  <li>Automate customer interactions with intelligent chatbots</li>
                  <li>Track and analyze campaign performance with detailed analytics</li>
                  <li>Manage message templates for consistent branding</li>
                  <li>Import and organize contacts efficiently</li>
                  <li>Process orders and handle customer queries automatically</li>
                </ul>
                <p className="text-gray-600 dark:text-gray-400 leading-relaxed">
                  Our platform is trusted by over 10,000 businesses worldwide, from startups to enterprise organizations. We maintain a 99.9% uptime guarantee and provide 24/7 support to ensure your communications never stop.
                </p>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Core Values */}
        <section className="py-20 bg-whatsapp-off-white dark:bg-gray-800">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-12 text-center">
              Our Core Values
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
              {[
                {
                  title: 'Privacy First',
                  description: 'We prioritize user privacy and data protection in everything we build.',
                  icon: <Shield className="w-8 h-8" />,
                },
                {
                  title: 'Reliability',
                  description: '99.9% uptime guarantee ensures your communications never stop.',
                  icon: <Zap className="w-8 h-8" />,
                },
                {
                  title: 'Global Scale',
                  description: 'Supporting businesses in 50+ countries with localized features.',
                  icon: <Globe className="w-8 h-8" />,
                },
              ].map((value, index) => (
                <motion.div
                  key={value.title}
                  className="bg-white dark:bg-gray-900 rounded-2xl p-8 text-center shadow-lg"
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: index * 0.1 }}
                >
                  <div className="inline-flex p-4 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-2xl text-white mb-6">
                    {value.icon}
                  </div>
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
                    {value.title}
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400">
                    {value.description}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQs */}
        <section className="py-20 bg-white dark:bg-gray-900">
          <div className="container mx-auto px-4">
            <motion.div
              className="max-w-4xl mx-auto"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
            >
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-12 text-center">
                Frequently Asked Questions
              </h2>
              <div className="space-y-4">
                {faqs.map((faq) => (
                  <motion.div
                    key={faq.id}
                    className="bg-whatsapp-off-white dark:bg-gray-800 rounded-xl overflow-hidden"
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.3 }}
                  >
                    <button
                      className="w-full px-6 py-4 text-left flex items-center justify-between focus-ring rounded-xl"
                      onClick={() => setOpenFaq(openFaq === faq.id ? null : faq.id)}
                    >
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {faq.question}
                      </span>
                      <svg
                        className={`w-5 h-5 text-whatsapp-teal transition-transform duration-200 ${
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
                        className="px-6 pb-4 text-gray-600 dark:text-gray-400"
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
        <section className="py-20 bg-whatsapp-off-white dark:bg-gray-800">
          <div className="container mx-auto px-4">
            <motion.div
              className="max-w-4xl mx-auto"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
            >
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-12 text-center">
                Get In Touch
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {contactDetails.map((contact, index) => (
                  <motion.a
                    key={contact.label}
                    href={contact.link || '#'}
                    className={`bg-white dark:bg-gray-900 rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-200 focus-ring ${
                      contact.link ? 'hover:scale-105' : ''
                    }`}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.3, delay: index * 0.1 }}
                  >
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-lg text-white">
                        {contact.icon}
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 dark:text-white mb-1">
                          {contact.label}
                        </h3>
                        <p className="text-gray-600 dark:text-gray-400">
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
};

export default AboutUs;

