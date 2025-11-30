'use client'

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import { Lock, Check } from '../../components/Icons';

interface FormData {
  name: string
  email: string
  password: string
  confirmPassword: string
  company: string
  agreeToTerms: boolean
}

interface Errors {
  name?: string
  email?: string
  password?: string
  confirmPassword?: string
  agreeToTerms?: string
}

export default function SignUpPage() {
  const [formData, setFormData] = useState<FormData>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    company: '',
    agreeToTerms: false,
  });

  const [errors, setErrors] = useState<Errors>({});

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    // Clear error when user starts typing
    if (errors[name as keyof Errors]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Errors = {};

    // Validation
    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    }
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Email is invalid';
    }
    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    }
    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }
    if (!formData.agreeToTerms) {
      newErrors.agreeToTerms = 'You must agree to the terms and conditions';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    // Handle form submission
    console.log('Form submitted:', formData);
    alert('Account created successfully! (This is a demo)');
  };

  return (
    <div className="App flex flex-col min-h-screen">
      <Header />
      <main className="flex-1 pt-20 bg-whatsapp-off-white dark:bg-gray-800">
        <section className="min-h-[calc(100vh-5rem)] flex items-center py-0">
          <div className="w-full h-full">
            <div className="grid grid-cols-1 lg:grid-cols-[35%_65%] gap-0 h-full w-full">
              {/* Left Section - Welcome */}
              <motion.div
                className="hidden lg:flex h-full w-full"
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6 }}
              >
                <div className="bg-gradient-to-br from-whatsapp-deep-teal to-whatsapp-teal rounded-2xl lg:rounded-l-2xl lg:rounded-r-none p-12 text-white w-full flex flex-col justify-center shadow-xl">
                  <motion.h1
                    className="text-5xl font-bold mb-6"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.2 }}
                  >
                    Hi,
                  </motion.h1>
                  <motion.h2
                    className="text-4xl font-bold mb-6"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.3 }}
                  >
                    Turn your business into a{' '}
                    <span className="text-whatsapp-light-green">success story</span>
                  </motion.h2>
                  <motion.p
                    className="text-xl text-whatsapp-pale-bubble mb-8 leading-relaxed"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.4 }}
                  >
                    Add yourself to thousands of businesses already automating their WhatsApp communications and scaling their customer engagement.
                  </motion.p>
                  
                  {/* Features List */}
                  <motion.div
                    className="space-y-4"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.5 }}
                  >
                    {[
                      'Bulk messaging to thousands of contacts',
                      'Automated chatbot for 24/7 customer support',
                      'Campaign analytics and insights',
                      'Template management and scheduling',
                    ].map((feature, index) => (
                      <motion.div
                        key={feature}
                        className="flex items-center gap-3"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.3, delay: 0.6 + index * 0.1 }}
                      >
                        <div className="w-6 h-6 bg-whatsapp-light-green rounded-full flex items-center justify-center flex-shrink-0">
                          <Check className="w-4 h-4 text-whatsapp-deep-teal" />
                        </div>
                        <span className="text-lg">{feature}</span>
                      </motion.div>
                    ))}
                  </motion.div>

                  {/* Stats */}
                  <motion.div
                    className="mt-12 pt-8 border-t border-white/20 grid grid-cols-3 gap-4"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.9 }}
                  >
                    <div>
                      <p className="text-3xl font-bold mb-1">10K+</p>
                      <p className="text-sm text-whatsapp-pale-bubble">Active Users</p>
                    </div>
                    <div>
                      <p className="text-3xl font-bold mb-1">50+</p>
                      <p className="text-sm text-whatsapp-pale-bubble">Countries</p>
                    </div>
                    <div>
                      <p className="text-3xl font-bold mb-1">99.9%</p>
                      <p className="text-sm text-whatsapp-pale-bubble">Uptime</p>
                    </div>
                  </motion.div>
                </div>
              </motion.div>

              {/* Right Section - Sign Up Form */}
              <motion.div
                className="bg-white dark:bg-gray-900 rounded-2xl lg:rounded-r-2xl lg:rounded-l-none p-8 md:p-12 lg:h-full lg:flex lg:flex-col lg:justify-center lg:overflow-y-auto w-full shadow-xl"
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
              >
                {/* Mobile Title */}
                <div className="lg:hidden text-center mb-8">
                  <h1 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-3">
                    Create Your Account
                  </h1>
                  <p className="text-gray-600 dark:text-gray-400">
                    Start automating your WhatsApp communications today
                  </p>
                </div>

                {/* Desktop Title */}
                <div className="hidden lg:block mb-8">
                  <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                    Create Your Account
                  </h1>
                  <p className="text-gray-600 dark:text-gray-400">
                    Join thousands of businesses already using our platform
                  </p>
                </div>
                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Name */}
                  <div>
                    <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Full Name
                    </label>
                    <input
                      type="text"
                      id="name"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 border rounded-lg focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none transition-colors ${
                        errors.name ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
                      } text-gray-900 dark:text-white`}
                      placeholder="John Doe"
                    />
                    {errors.name && (
                      <p className="mt-1 text-sm text-red-500">{errors.name}</p>
                    )}
                  </div>

                  {/* Email */}
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Email Address
                    </label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 border rounded-lg focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none transition-colors ${
                        errors.email ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
                      } text-gray-900 dark:text-white`}
                      placeholder="john@example.com"
                    />
                    {errors.email && (
                      <p className="mt-1 text-sm text-red-500">{errors.email}</p>
                    )}
                  </div>

                  {/* Company */}
                  <div>
                    <label htmlFor="company" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Company Name (Optional)
                    </label>
                    <input
                      type="text"
                      id="company"
                      name="company"
                      value={formData.company}
                      onChange={handleChange}
                      className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none transition-colors text-gray-900 dark:text-white"
                      placeholder="Acme Inc."
                    />
                  </div>

                  {/* Password */}
                  <div>
                    <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type="password"
                        id="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        className={`w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 border rounded-lg focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none transition-colors ${
                          errors.password ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
                        } text-gray-900 dark:text-white`}
                        placeholder="••••••••"
                      />
                      <Lock className="absolute right-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                    </div>
                    {errors.password && (
                      <p className="mt-1 text-sm text-red-500">{errors.password}</p>
                    )}
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <input
                        type="password"
                        id="confirmPassword"
                        name="confirmPassword"
                        value={formData.confirmPassword}
                        onChange={handleChange}
                        className={`w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 border rounded-lg focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none transition-colors ${
                          errors.confirmPassword ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
                        } text-gray-900 dark:text-white`}
                        placeholder="••••••••"
                      />
                      <Lock className="absolute right-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                    </div>
                    {errors.confirmPassword && (
                      <p className="mt-1 text-sm text-red-500">{errors.confirmPassword}</p>
                    )}
                  </div>

                  {/* Terms and Conditions */}
                  <div>
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        name="agreeToTerms"
                        checked={formData.agreeToTerms}
                        onChange={handleChange}
                        className="mt-1 w-5 h-5 text-whatsapp-teal border-gray-300 rounded focus:ring-whatsapp-teal"
                      />
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        I agree to the{' '}
                        <a href="/terms" className="text-whatsapp-teal hover:underline">
                          Terms of Service
                        </a>{' '}
                        and{' '}
                        <a href="/privacy" className="text-whatsapp-teal hover:underline">
                          Privacy Policy
                        </a>
                      </span>
                    </label>
                    {errors.agreeToTerms && (
                      <p className="mt-1 text-sm text-red-500">{errors.agreeToTerms}</p>
                    )}
                  </div>

                  {/* Submit Button */}
                  <motion.button
                    type="submit"
                    className="w-full px-6 py-4 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-lg font-semibold text-lg hover:shadow-lg transition-all duration-200 focus-ring"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    Create Account
                  </motion.button>

                  {/* Login Link */}
                  <p className="text-center text-gray-600 dark:text-gray-400">
                    Already have an account?{' '}
                    <Link href="/login" className="text-whatsapp-teal hover:underline font-semibold">
                      Log in
                    </Link>
                  </p>
                </form>

                {/* Features - Mobile Only */}
                <div className="lg:hidden mt-8 pt-8 border-t border-gray-200 dark:border-gray-700">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-4">
                    What you'll get:
                  </p>
                  <ul className="space-y-2">
                    {[
                      '14-day free trial',
                      'Access to all features',
                      'No credit card required',
                      '24/7 customer support',
                    ].map((feature) => (
                      <li key={feature} className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                        <Check className="w-4 h-4 text-whatsapp-light-green" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
