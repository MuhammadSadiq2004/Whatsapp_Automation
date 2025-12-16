'use client'

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { Lock, ArrowRight } from './Icons';

const Hero = () => {
  const [currentChipIndex, setCurrentChipIndex] = useState(0);
  
  const chips = [
    "Bulk Scheduling",
    "Chatbot Orders",
    "Campaign Analytics",
    "Smart Templates"
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentChipIndex((prev) => (prev + 1) % chips.length);
    }, 2000);
    return () => clearInterval(interval);
  }, [chips.length]);

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[#1a252f] dark:from-gray-900 dark:via-whatsapp-deep-teal dark:to-gray-900">
      {/* Background Pattern/Noise */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute inset-0" style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }}></div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 container mx-auto px-3 xs:px-4 sm:px-6 py-12 sm:py-16 md:py-20">
        <motion.div
          className="max-w-5xl mx-auto text-center"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          {/* Trust Badge */}
          <motion.div
            className="inline-flex items-center gap-1.5 xs:gap-2 bg-whatsapp-light-green/20 backdrop-blur-sm px-3 xs:px-4 sm:px-5 py-2 sm:py-2.5 rounded-full mb-4 sm:mb-6 md:mb-8"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.2 }}
          >
            <Lock className="w-3 h-3 xs:w-3.5 xs:h-3.5 sm:w-4 sm:h-4 text-whatsapp-light-green" />
            <span className="text-xs xs:text-sm font-medium text-white">
              Privacy-first automation
            </span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            className="text-3xl xs:text-4xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl font-bold mb-4 sm:mb-5 md:mb-6 text-balance leading-tight"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
          >
            <span className="text-white">Automate</span>
            <br />
            <span className="text-white">WhatsApp. </span>
            <span className="text-whatsapp-light-green">At Scale.</span>
          </motion.h1>

          {/* Subheadline */}
          <motion.p
            className="text-sm xs:text-base sm:text-lg md:text-xl text-gray-200 mb-6 sm:mb-8 md:mb-10 max-w-3xl mx-auto leading-relaxed px-2"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
          >
            Schedule campaigns, answer customers, and place orders—across 90+ groups and contacts—without lifting a finger.
          </motion.p>

          {/* CTAs */}
          <motion.div
            className="flex flex-col xs:flex-row gap-3 sm:gap-4 justify-center mb-6 sm:mb-8 md:mb-10 px-4 xs:px-0"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5 }}
          >
            <Link
              href="/login"
              className="group px-6 xs:px-8 sm:px-10 py-3 sm:py-4 bg-whatsapp-teal hover:bg-[#0d6d62] text-white rounded-lg sm:rounded-xl font-semibold text-sm sm:text-base md:text-lg transition-all duration-200 shadow-lg hover:shadow-xl focus-ring flex items-center justify-center gap-2 touch-target"
            >
              Log In
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-1 transition-transform duration-200" />
            </Link>
            <Link
              href="/signup"
              className="px-6 xs:px-8 sm:px-10 py-3 sm:py-4 bg-transparent border-2 border-white/30 text-white hover:bg-white/10 hover:border-white/50 rounded-lg sm:rounded-xl font-semibold text-sm sm:text-base md:text-lg transition-all duration-200 focus-ring backdrop-blur-sm touch-target"
            >
              Sign Up
            </Link>
          </motion.div>

          {/* Floating Chips */}
          <motion.div
            className="flex flex-wrap gap-2 sm:gap-3 justify-center px-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.6 }}
          >
            {chips.map((chip, index) => (
              <motion.div
                key={chip}
                className={`px-3 xs:px-4 sm:px-5 py-1.5 xs:py-2 sm:py-2.5 rounded-full text-xs xs:text-sm font-medium transition-all duration-300 ${
                  index === currentChipIndex
                    ? 'bg-whatsapp-light-green text-white shadow-lg scale-105'
                    : 'bg-white/10 backdrop-blur-sm text-gray-300 border border-white/20'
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
