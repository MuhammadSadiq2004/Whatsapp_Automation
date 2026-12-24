'use client'

import React from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { ArrowRight } from './Icons';

const CTABand = () => {
  return (
    <section className="py-20 bg-gradient-to-r from-brand to-brand dark:from-brand dark:to-subtle">
      <div className="container mx-auto px-4">
        <motion.div
          className="max-w-4xl mx-auto text-center"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-3xl md:text-5xl lg:text-6xl font-bold text-white mb-6">
            Ready to automate WhatsApp?
          </h2>
          <p className="text-lg md:text-xl text-white/85 mb-10 max-w-2xl mx-auto">
            Connect your number, add your products, and let the bot answer your customers.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Link
                href="/signup"
                className="group px-10 py-5 bg-brand hover:bg-brand-strong text-white rounded-xl font-bold text-lg transition-all duration-200 shadow-2xl hover:shadow-3xl focus-ring flex items-center justify-center gap-2"
              >
                Start Now
                <ArrowRight className="w-6 h-6 group-hover:translate-x-1 transition-transform duration-200" />
              </Link>
            </motion.div>
            
            <motion.a
              href="#how-it-works"
              className="px-10 py-5 bg-transparent border-2 border-white text-white hover:bg-white hover:text-brand-ink rounded-xl font-bold text-lg transition-all duration-200 focus-ring"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              See how it works
            </motion.a>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default CTABand;
