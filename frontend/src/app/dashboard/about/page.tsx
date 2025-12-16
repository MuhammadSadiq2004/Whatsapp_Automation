'use client'

import { motion } from 'framer-motion'
import { Shield, Globe, Users, Zap, Check, Target, TrendingUp } from '@/components/Icons'

const stats = [
  { label: 'Countries', value: '50+', description: 'Global reach' },
  { label: 'Teams served', value: '10K+', description: 'Happy customers' },
  { label: 'Messages sent', value: '100M+', description: 'Monthly volume' },
  { label: 'Avg. CSAT', value: '4.9/5', description: 'Customer satisfaction' },
]

const values = [
  {
    icon: Shield,
    title: 'Privacy First',
    description: 'GDPR-friendly by default. Your data stays yours with enterprise-grade security and encryption.',
  },
  {
    icon: Zap,
    title: 'Reliability',
    description: '99.9% uptime across all regions. We ensure your messages always get delivered on time.',
  },
  {
    icon: Users,
    title: 'Human Support',
    description: 'Expert team with deep WhatsApp expertise. Real humans, not bots, available 24/7.',
  },
  {
    icon: Globe,
    title: 'Global Scale',
    description: 'Infrastructure designed for global reach. Send messages anywhere in the world instantly.',
  },
]

const features = [
  'End-to-end encryption for all messages',
  'SOC 2 Type II certified',
  'GDPR and CCPA compliant',
  'Regular security audits',
  'Data residency options',
  'Role-based access control',
]

const team = [
  { name: 'WhatsApp Experts', count: '15+', role: 'Platform specialists' },
  { name: 'Support Engineers', count: '24/7', role: 'Always available' },
  { name: 'Security Team', count: 'Dedicated', role: 'Protecting your data' },
]

export default function AboutPage() {
  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <motion.div
        className="text-center"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="inline-flex p-3 rounded-2xl bg-whatsapp-teal/10 text-whatsapp-teal mb-6">
          <Shield className="w-8 h-8" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-white mb-4">
          Built for Reliability
        </h1>
        <p className="text-gray-400 text-lg max-w-2xl mx-auto">
          Enterprise-grade WhatsApp automation with compliance, observability, and human support. 
          We help businesses connect with customers at scale.
        </p>
      </motion.div>

      {/* Stats Grid */}
      <motion.div
        className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className="bg-gray-800 rounded-2xl p-6 border border-gray-700 text-center"
          >
            <p className="text-3xl lg:text-4xl font-bold text-whatsapp-light-green mb-1">
              {stat.value}
            </p>
            <p className="text-white font-medium">{stat.label}</p>
            <p className="text-gray-400 text-sm mt-1">{stat.description}</p>
          </div>
        ))}
      </motion.div>

      {/* Our Values */}
      <motion.div
        className="bg-gray-800 rounded-2xl p-6 lg:p-8 border border-gray-700"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <h2 className="text-2xl font-bold text-white text-center mb-8">Our Values</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {values.map((value) => {
            const Icon = value.icon
            return (
              <div key={value.title} className="text-center">
                <div className="inline-flex p-3 rounded-xl bg-whatsapp-teal/10 text-whatsapp-teal mb-4">
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="text-white font-semibold mb-2">{value.title}</h3>
                <p className="text-gray-400 text-sm">{value.description}</p>
              </div>
            )
          })}
        </div>
      </motion.div>

      {/* Security & Compliance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div
          className="bg-gray-800 rounded-2xl p-6 lg:p-8 border border-gray-700"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-lg bg-whatsapp-teal/10 text-whatsapp-teal">
              <Shield className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-white">Security & Compliance</h2>
          </div>
          <p className="text-gray-400 mb-6">
            We take security seriously. Our platform is built with enterprise-grade security 
            measures to protect your data and ensure compliance.
          </p>
          <ul className="space-y-3">
            {features.map((feature) => (
              <li key={feature} className="flex items-start gap-3">
                <Check className="w-5 h-5 text-whatsapp-light-green flex-shrink-0 mt-0.5" />
                <span className="text-gray-300 text-sm">{feature}</span>
              </li>
            ))}
          </ul>
        </motion.div>

        <motion.div
          className="bg-gray-800 rounded-2xl p-6 lg:p-8 border border-gray-700"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-lg bg-whatsapp-teal/10 text-whatsapp-teal">
              <Users className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-white">Our Team</h2>
          </div>
          <p className="text-gray-400 mb-6">
            Behind WhatsApp Auto is a dedicated team of experts committed to helping 
            your business succeed with WhatsApp automation.
          </p>
          <div className="space-y-4">
            {team.map((member) => (
              <div
                key={member.name}
                className="flex items-center justify-between p-4 bg-gray-900 rounded-xl"
              >
                <div>
                  <p className="text-white font-medium">{member.name}</p>
                  <p className="text-gray-400 text-sm">{member.role}</p>
                </div>
                <span className="text-whatsapp-light-green font-bold">{member.count}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Mission Statement */}
      <motion.div
        className="bg-gradient-to-r from-whatsapp-teal/20 to-whatsapp-light-green/20 rounded-2xl p-6 lg:p-8 border border-whatsapp-teal/30"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg bg-whatsapp-teal text-white">
            <Target className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-white">Our Mission</h2>
        </div>
        <p className="text-gray-300 text-lg leading-relaxed">
          To empower businesses of all sizes to build meaningful customer relationships through 
          WhatsApp. We believe in making powerful automation tools accessible, reliable, and 
          easy to use, while maintaining the highest standards of security and compliance.
        </p>
      </motion.div>

      {/* Why Choose Us */}
      <motion.div
        className="bg-gray-800 rounded-2xl p-6 lg:p-8 border border-gray-700"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
      >
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 rounded-lg bg-whatsapp-teal/10 text-whatsapp-teal">
            <TrendingUp className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-white">Why Choose WhatsApp Auto?</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              title: 'Easy Setup',
              description: 'Get started in minutes with our simple onboarding process. No technical expertise required.',
            },
            {
              title: 'Scalable',
              description: 'From startups to enterprises, our platform grows with your business needs.',
            },
            {
              title: 'Cost Effective',
              description: 'Transparent pricing with no hidden fees. Pay only for what you use.',
            },
          ].map((item) => (
            <div key={item.title} className="p-4 bg-gray-900 rounded-xl">
              <h3 className="text-white font-semibold mb-2">{item.title}</h3>
              <p className="text-gray-400 text-sm">{item.description}</p>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  )
}
