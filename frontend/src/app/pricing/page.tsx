'use client'

import React from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import CTABand from '../../components/CTABand';
import { Check } from '../../components/Icons';

export default function PricingPage() {
  const plans = [
    {
      name: 'Starter',
      price: '$29',
      period: '/month',
      description: 'Perfect for small businesses getting started',
      features: [
        "Up to 1,000 messages/month",
        "Every feature in the app",
      ],
      popular: false,
      cta: 'Create an account',
    },
    {
      name: 'Professional',
      price: '$79',
      period: '/month',
      description: 'For growing businesses with higher volume',
      features: [
        "Up to 10,000 messages/month",
        "Every feature in the app",
      ],
      popular: true,
      cta: 'Create an account',
    },
    {
      name: 'Enterprise',
      price: 'Custom',
      period: '',
      description: 'For large organizations with custom needs',
      features: [
        "Message volume agreed with you",
        "Every feature in the app",
      ],
      popular: false,
      cta: 'Contact us',
    },
  ];

  return (
    <div className="App">
      <Header />
      <main className="pt-16">
        <section className="pt-16 pb-10 bg-canvas">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-ink">Pricing</h1>
            <p className="text-lg text-muted mt-4 text-pretty">
              These are our planned prices. Nothing is charged yet, and every account has all the features.
            </p>
          </div>
        </section>

        {/* Pricing Cards */}
        <section className="pt-6 pb-20 bg-canvas">
          <div className="container mx-auto px-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
              {plans.map((plan, index) => (
                <motion.div
                  key={plan.name}
                  className={`relative flex flex-col bg-surface rounded-2xl p-7 ${
                    plan.popular
                      ? 'border-2 border-brand shadow-pop'
                      : 'border border-line'
                  }`}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                >
                  {plan.popular && (
                    <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                      <span className="bg-brand text-white px-4 py-1 rounded-full text-sm font-semibold">
                        Recommended
                      </span>
                    </div>
                  )}

                  <div className="text-center mb-8">
                    <h2 className="text-xl font-semibold text-ink mb-2">
                      {plan.name}
                    </h2>
                    <div className="flex items-baseline justify-center gap-1 mb-4">
                      <span className="text-4xl font-bold text-ink">
                        {plan.price}
                      </span>
                      {plan.period && (
                        <span className="text-muted">
                          {plan.period}
                        </span>
                      )}
                    </div>
                    <p className="text-muted text-sm">
                      {plan.description}
                    </p>
                  </div>

                  <ul className="space-y-4 mb-8">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-3">
                        <div className="flex-shrink-0 w-5 h-5 bg-brand rounded-full flex items-center justify-center mt-0.5">
                          <Check className="w-3 h-3 text-white" />
                        </div>
                        <span className="text-ink text-sm">
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href={plan.name === 'Enterprise' ? '/help#contact' : '/signup'}
                    className={`mt-auto block w-full text-center px-6 py-3 rounded-lg font-semibold transition-all duration-200 focus-ring ${
                      plan.popular
                        ? 'bg-brand hover:bg-brand-strong text-white'
                        : 'bg-surface ring-1 ring-inset ring-line-strong text-ink hover:bg-subtle'
                    }`}
                  >
                    {plan.cta}
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <CTABand title="Ready to get started?" text="Create an account and try the bot in the test chat." />
      </main>
      <Footer />
    </div>
  );
}
