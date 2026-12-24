'use client'

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { Lock, ArrowRight } from './Icons';

const Hero = () => {
  const [currentChipIndex, setCurrentChipIndex] = useState(0);
  
  const chips = [
    "Campaigns",
    "Chatbot Orders",
    "Complaint Tracking",
    "Shared Inbox"
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentChipIndex((prev) => (prev + 1) % chips.length);
    }, 2000);
    return () => clearInterval(interval);
  }, [chips.length]);

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-canvas">
      {/* Background Pattern/Noise */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute inset-0" style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }}></div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 container mx-auto px-4 py-20">
        <motion.div
          className="max-w-5xl mx-auto text-center"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          {/* Trust Badge */}
          <motion.div
            className="inline-flex items-center gap-2 bg-brand-soft backdrop-blur-sm px-5 py-2.5 rounded-full mb-8"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.2 }}
          >
            <Lock className="w-4 h-4 text-brand-ink" />
            <span className="text-sm font-medium text-ink">
              Uses WhatsApp's official Cloud API
            </span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            className="text-5xl md:text-7xl lg:text-8xl font-bold mb-6 text-balance leading-tight"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
          >
            <span className="text-ink">Automate</span>
            <br />
            <span className="text-ink">WhatsApp. </span>
            <span className="text-brand-ink">At Scale.</span>
          </motion.h1>

          {/* Subheadline */}
          <motion.p
            className="text-lg md:text-xl text-ink mb-10 max-w-3xl mx-auto leading-relaxed"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
          >
            Send campaigns, answer customers, and take orders on WhatsApp—without lifting a finger.
          </motion.p>

          {/* CTAs */}
          <motion.div
            className="flex flex-col sm:flex-row gap-4 justify-center mb-10"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5 }}
          >
            <Link
              href="/signup"
              className="group px-10 py-4 bg-brand hover:bg-brand-strong text-white rounded-xl font-semibold text-lg transition-all duration-200 shadow-lg hover:shadow-xl focus-ring flex items-center justify-center gap-2"
            >
              Start Now
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform duration-200" />
            </Link>
            <Link
              href="/signup"
              className="px-10 py-4 bg-transparent border-2 border-line-strong text-ink hover:bg-subtle hover:border-faint rounded-xl font-semibold text-lg transition-all duration-200 focus-ring backdrop-blur-sm"
            >
              Sign Up
            </Link>
          </motion.div>

          {/* Floating Chips */}
          <motion.div
            className="flex flex-wrap gap-3 justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.6 }}
          >
            {chips.map((chip, index) => (
              <motion.div
                key={chip}
                className={`px-5 py-2.5 rounded-full text-sm font-medium transition-all duration-300 ${
                  index === currentChipIndex
                    ? 'bg-brand text-white shadow-lg scale-105'
                    : 'bg-surface text-muted border border-line'
                }`}
                animate={{
                  y: index === currentChipIndex ? [0, -5, 0] : 0,
                }}
                transition={{
                  duration: 1,
                  repeat: index === currentChipIndex ? Infinity : 0,
                  ease: "easeInOut"
                }}
              >
                {chip}
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};

export default Hero;
