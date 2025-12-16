'use client'

import { motion } from 'framer-motion'
import { Check, Sparkles, Zap, Shield, Users, MessageCircle } from '@/components/Icons'

const plans = [
  {
    name: 'Starter',
    description: 'Perfect for individuals',
    price: '$29',
    period: '/month',
    features: [
      'Up to 1k messages/month',
      '5 campaigns',
      'Basic templates',
      'Email support',
      '1 WhatsApp number',
    ],
    popular: false,
    buttonText: 'Get Started',
  },
  {
    name: 'Professional',
    description: 'Best for growing teams',
    price: '$79',
    period: '/month',
    features: [
      'Up to 10k messages/month',
      'Unlimited campaigns',
      'Priority support',
      'Advanced analytics',
      '3 WhatsApp numbers',
      'Custom templates',
      'API access',
    ],
    popular: true,
    buttonText: 'Start Free Trial',
    badge: '14-day trial',
  },
  {
    name: 'Enterprise',
    description: 'For large organizations',
    price: '$199',
    period: '/month',
    features: [
      'Unlimited messages',
      'Unlimited campaigns',
      'Dedicated support',
      'Custom integrations',
      'Unlimited WhatsApp numbers',
      'White-label options',
      'SLA guarantee',
      'Custom reporting',
    ],
    popular: false,
    buttonText: 'Contact Sales',
  },
]

const features = [
  {
    icon: MessageCircle,
    title: 'Bulk Messaging',
    description: 'Send thousands of personalized messages with ease',
  },
  {
    icon: Zap,
    title: 'Instant Delivery',
    description: 'Messages delivered in real-time with high reliability',
  },
  {
    icon: Shield,
    title: 'Secure & Compliant',
    description: 'GDPR-friendly with end-to-end encryption',
  },
  {
    icon: Users,
    title: 'Team Collaboration',
    description: 'Work together with role-based access control',
  },
]

export default function PricingPage() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center">
        <motion.h1
          className="text-3xl sm:text-4xl font-bold text-white mb-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          Simple, Transparent Pricing
        </motion.h1>
        <motion.p
          className="text-gray-400 text-lg max-w-2xl mx-auto"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          Choose the plan that fits your needs. All plans include a 14-day free trial.
        </motion.p>
      </div>

      {/* Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
        {plans.map((plan, index) => (
          <motion.div
            key={plan.name}
            className={`relative rounded-2xl p-6 lg:p-8 border ${
              plan.popular
                ? 'bg-gradient-to-b from-whatsapp-teal/20 to-gray-800 border-whatsapp-teal'
                : 'bg-gray-800 border-gray-700'
            }`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            {plan.badge && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <div className="bg-whatsapp-teal px-4 py-1 rounded-full text-xs font-semibold text-white flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  {plan.badge}
                </div>
              </div>
            )}

            <div className="text-center mb-6">
              <h3 className="text-xl font-bold text-white mb-1">{plan.name}</h3>
              <p className="text-gray-400 text-sm">{plan.description}</p>
            </div>

            <div className="text-center mb-6">
              <span className="text-4xl lg:text-5xl font-bold text-white">{plan.price}</span>
              <span className="text-gray-400">{plan.period}</span>
            </div>

            <ul className="space-y-3 mb-8">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-start gap-3 text-sm">
                  <Check className="w-5 h-5 text-whatsapp-light-green flex-shrink-0 mt-0.5" />
                  <span className="text-gray-300">{feature}</span>
                </li>
              ))}
            </ul>

            <button
              className={`w-full py-3 px-4 rounded-lg font-semibold transition-all ${
                plan.popular
                  ? 'bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white hover:shadow-lg hover:shadow-whatsapp-teal/25'
                  : 'bg-gray-700 text-white hover:bg-gray-600'
              }`}
            >
              {plan.buttonText}
            </button>
          </motion.div>
        ))}
      </div>

      {/* Features Section */}
      <motion.div
        className="bg-gray-800 rounded-2xl p-6 lg:p-8 border border-gray-700"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        <h2 className="text-2xl font-bold text-white text-center mb-8">
          Everything You Need for WhatsApp Automation
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature, index) => {
            const Icon = feature.icon
            return (
              <div key={feature.title} className="text-center">
                <div className="inline-flex p-3 rounded-xl bg-whatsapp-teal/10 text-whatsapp-teal mb-4">
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="text-white font-semibold mb-2">{feature.title}</h3>
                <p className="text-gray-400 text-sm">{feature.description}</p>
              </div>
            )
          })}
        </div>
      </motion.div>

      {/* FAQ Section */}
      <motion.div
        className="bg-gray-800 rounded-2xl p-6 lg:p-8 border border-gray-700"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        <h2 className="text-2xl font-bold text-white text-center mb-8">
          Frequently Asked Questions
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          {[
            {
              q: 'Can I change plans anytime?',
              a: 'Yes, you can upgrade or downgrade your plan at any time. Changes take effect immediately.',
            },
            {
              q: 'What payment methods do you accept?',
              a: 'We accept all major credit cards, PayPal, and bank transfers for enterprise plans.',
            },
            {
              q: 'Is there a free trial?',
              a: 'Yes! All plans come with a 14-day free trial. No credit card required to start.',
            },
            {
              q: 'What happens if I exceed my message limit?',
              a: 'You\'ll receive a notification and can upgrade your plan or purchase additional messages.',
            },
          ].map((faq) => (
            <div key={faq.q} className="p-4 bg-gray-900 rounded-xl">
              <h4 className="text-white font-medium mb-2">{faq.q}</h4>
              <p className="text-gray-400 text-sm">{faq.a}</p>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  )
}
