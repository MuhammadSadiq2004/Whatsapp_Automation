import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { Check, Zap } from '../components/Icons';

const Pricing = () => {
  const plans = [
    {
      name: 'Starter',
      price: '$29',
      period: '/month',
      description: 'Perfect for small businesses getting started',
      features: [
        'Up to 1,000 messages/month',
        '5 campaigns',
        'Basic chatbot',
        'Email support',
        'Template library',
        'Basic analytics',
      ],
      popular: false,
      cta: 'Start Free Trial',
    },
    {
      name: 'Professional',
      price: '$79',
      period: '/month',
      description: 'For growing businesses with higher volume',
      features: [
        'Up to 10,000 messages/month',
        'Unlimited campaigns',
        'Advanced chatbot',
        'Priority support',
        'Custom templates',
        'Advanced analytics',
        'API access',
        'Bulk contact import',
      ],
      popular: true,
      cta: 'Start Free Trial',
    },
    {
      name: 'Enterprise',
      price: 'Custom',
      period: '',
      description: 'For large organizations with custom needs',
      features: [
        'Unlimited messages',
        'Unlimited campaigns',
        'AI-powered chatbot',
        'Dedicated account manager',
        'Custom integrations',
        'White-label options',
        'SLA guarantee',
        'On-premise deployment',
        'Custom training',
      ],
      popular: false,
      cta: 'Contact Sales',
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
                Simple, Transparent Pricing
              </h1>
              <p className="text-xl text-whatsapp-pale-bubble">
                Choose the plan that fits your business. All plans include a 14-day free trial.
              </p>
            </motion.div>
          </div>
        </section>

        {/* Pricing Cards */}
        <section className="py-20 bg-white dark:bg-gray-900">
          <div className="container mx-auto px-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
              {plans.map((plan, index) => (
                <motion.div
                  key={plan.name}
                  className={`relative bg-white dark:bg-gray-800 rounded-2xl p-8 shadow-xl ${
                    plan.popular
                      ? 'border-2 border-whatsapp-light-green scale-105 md:scale-110'
                      : 'border border-gray-200 dark:border-gray-700'
                  }`}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                >
                  {plan.popular && (
                    <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                      <span className="bg-whatsapp-light-green text-white px-4 py-1 rounded-full text-sm font-semibold">
                        Most Popular
                      </span>
                    </div>
                  )}

                  <div className="text-center mb-8">
                    <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                      {plan.name}
                    </h3>
                    <div className="flex items-baseline justify-center gap-1 mb-4">
                      <span className="text-4xl font-bold text-gray-900 dark:text-white">
                        {plan.price}
                      </span>
                      {plan.period && (
                        <span className="text-gray-600 dark:text-gray-400">
                          {plan.period}
                        </span>
                      )}
                    </div>
                    <p className="text-gray-600 dark:text-gray-400 text-sm">
                      {plan.description}
                    </p>
                  </div>

                  <ul className="space-y-4 mb-8">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-3">
                        <div className="flex-shrink-0 w-5 h-5 bg-whatsapp-light-green rounded-full flex items-center justify-center mt-0.5">
                          <Check className="w-3 h-3 text-white" />
                        </div>
                        <span className="text-gray-700 dark:text-gray-300 text-sm">
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    to={plan.name === 'Enterprise' ? '/contact' : '/signup'}
                    className={`block w-full text-center px-6 py-4 rounded-lg font-semibold transition-all duration-200 focus-ring ${
                      plan.popular
                        ? 'bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white hover:shadow-lg'
                        : 'bg-whatsapp-off-white dark:bg-gray-700 text-gray-900 dark:text-white hover:bg-whatsapp-teal hover:text-white'
                    }`}
                  >
                    {plan.cta}
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20 bg-gradient-to-r from-whatsapp-teal to-whatsapp-deep-teal">
          <div className="container mx-auto px-4">
            <motion.div
              className="max-w-3xl mx-auto text-center"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
            >
              <Zap className="w-16 h-16 text-white mx-auto mb-6" />
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
                Ready to Get Started?
              </h2>
              <p className="text-xl text-whatsapp-pale-bubble mb-8">
                Start your free trial today. No credit card required.
              </p>
              <Link
                to="/signup"
                className="inline-block px-10 py-4 bg-whatsapp-light-green hover:bg-green-500 text-whatsapp-deep-teal rounded-xl font-bold text-lg transition-all duration-200 shadow-2xl hover:shadow-3xl focus-ring"
              >
                Start Free Trial
              </Link>
            </motion.div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default Pricing;

