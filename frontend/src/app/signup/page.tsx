'use client'

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import axios from 'axios';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import Toast from '../../components/Toast';
import { Lock, Check, Eye, EyeOff, Info } from '../../components/Icons';

interface FormData {
  name: string
  email: string
  password: string
  confirmPassword: string
  phone: string
  company: string
  userType: string
  accountType: string
  moduleType: string
  description: string
  agreeToTerms: boolean
}

interface Errors {
  name?: string
  email?: string
  password?: string
  confirmPassword?: string
  phone?: string
  userType?: string
  accountType?: string
  description?: string
  agreeToTerms?: string
}

interface ToastState {
  isVisible: boolean
  message: string
  type: 'success' | 'error' | 'info'
}

export default function SignUpPage() {
  const [formData, setFormData] = useState<FormData>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    company: '',
    userType: '',
    accountType: '',
    moduleType: '',
    description: '',
    agreeToTerms: false,
  });

  const [errors, setErrors] = useState<Errors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState<ToastState>({
    isVisible: false,
    message: '',
    type: 'info'
  });

  const MAX_DESCRIPTION_LENGTH = 200;

  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ isVisible: true, message, type });
    setTimeout(() => {
      setToast({ ...toast, isVisible: false });
    }, 5000);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));

    // Clear error when user starts typing
    if (errors[name as keyof Errors]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }

    // Real-time validation for phone
    if (name === 'phone') {
      const trimmedPhone = value.trim();
      const phoneRegex = /^[\+]?[(]?[0-9]{1,4}[)]?[-\s\.]?[(]?[0-9]{1,4}[)]?[-\s\.]?[0-9]{1,9}$/;

      if (!trimmedPhone) {
        setErrors((prev) => ({ ...prev, phone: 'Phone number is required' }));
      } else if (!phoneRegex.test(trimmedPhone)) {
        setErrors((prev) => ({ ...prev, phone: 'Invalid phone number format' }));
      } else {
        setErrors((prev) => ({ ...prev, phone: '' }));
      }
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Errors = {};

    // Name validation
    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    } else if (formData.name.trim().length < 2) {
      newErrors.name = 'Name must be at least 2 characters';
    }

    // Email validation
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Email is invalid';
    }

    // Password validation
    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    }

    // Confirm password validation
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'Confirm password is required';
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    // Phone validation (required)
    const trimmedPhone = formData.phone.trim();
    if (!trimmedPhone) {
      newErrors.phone = 'Phone number is required';
    } else {
      const phoneRegex = /^[\+]?[(]?[0-9]{1,4}[)]?[-\s\.]?[(]?[0-9]{1,4}[)]?[-\s\.]?[0-9]{1,9}$/;
      if (!phoneRegex.test(trimmedPhone)) {
        newErrors.phone = 'Invalid phone number format';
      }
    }

    // User type validation
    if (!formData.userType) {
      newErrors.userType = 'User type is required';
    }

    // Account type validation
    if (!formData.accountType) {
      newErrors.accountType = 'Account type is required';
    }

    // Terms agreement validation
    if (!formData.agreeToTerms) {
      newErrors.agreeToTerms = 'You must agree to the terms and conditions';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      showToast('Please fix the errors in the form', 'error');
      return;
    }

    setIsLoading(true);

    try {
      // Debug: Log what we're sending
      console.log('Frontend - Sending registration data:', {
        name: formData.name,
        email: formData.email,
        userType: formData.userType,
        accountType: formData.accountType,
        moduleType: formData.moduleType,
        hasUserType: !!formData.userType,
        hasAccountType: !!formData.accountType,
      });

      const response = await axios.post('http://localhost:3001/api/register', {
        name: formData.name,
        email: formData.email,
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        phone: formData.phone.trim(),
        company: formData.company || null,
        userType: formData.userType || '',
        accountType: formData.accountType || '',
        moduleType: formData.moduleType || 'chatbot',
        description: formData.description || null,
        agreeToTerms: formData.agreeToTerms,
      });

      if (response.data.success) {
        showToast('Account created successfully!', 'success');
        // Reset form
        setFormData({
          name: '',
          email: '',
          password: '',
          confirmPassword: '',
          phone: '',
          company: '',
          userType: '',
          accountType: '',
          moduleType: '',
          description: '',
          agreeToTerms: false,
        });
        setErrors({});
      }
    } catch (error: any) {
      console.error('Registration error:', error);
      if (error.response?.data?.errors) {
        const errorMessages = error.response.data.errors.join(', ');
        showToast(errorMessages, 'error');
      } else {
        showToast('Failed to create account. Please try again.', 'error');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const remainingChars = MAX_DESCRIPTION_LENGTH - formData.description.length;

  return (
    <div className="App flex flex-col min-h-screen">
      <Header />
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={() => setToast({ ...toast, isVisible: false })}
      />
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
                      Full Name <span className="text-red-500">*</span>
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
                      Email Address <span className="text-red-500">*</span>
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

                  {/* Phone */}
                  <div>
                    <label htmlFor="phone" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Phone Number <span className="text-red-500">*</span>
                      <span className="ml-2 group relative">
                        <Info className="inline w-4 h-4 text-gray-400 cursor-help" />
                        <span className="absolute left-0 bottom-full mb-2 hidden group-hover:block w-48 p-2 bg-gray-800 text-white text-xs rounded shadow-lg z-10">
                          Format: +1234567890 or (123) 456-7890
                        </span>
                      </span>
                    </label>
                    <input
                      type="tel"
                      id="phone"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 border rounded-lg focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none transition-colors ${
                        errors.phone ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
                      } text-gray-900 dark:text-white`}
                      placeholder="+1234567890"
                    />
                    {errors.phone && (
                      <p className="mt-1 text-sm text-red-500">{errors.phone}</p>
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

                  {/* User Type Dropdown */}
                  <div>
                    <label htmlFor="userType" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      User Type <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="userType"
                      name="userType"
                      value={formData.userType}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 border rounded-lg focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none transition-colors ${
                        errors.userType ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
                      } text-gray-900 dark:text-white`}
                    >
                      <option value="">Select user type</option>
                      <option value="Business Owner">Business Owner</option>
                      <option value="Manager">Manager</option>
                      <option value="Individual">Individual</option>
                      <option value="Developer">Developer</option>
                    </select>
                    {errors.userType && (
                      <p className="mt-1 text-sm text-red-500">{errors.userType}</p>
                    )}
                  </div>

                  {/* Account Type Radio Buttons */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      Account Type <span className="text-red-500">*</span>
                    </label>
                    <div className="grid grid-cols-3 gap-3">
                      {['Free', 'Pro', 'Enterprise'].map((type) => (
                        <label
                          key={type}
                          className={`flex flex-col items-center p-4 border-2 rounded-lg cursor-pointer transition-all ${
                            formData.accountType === type
                              ? 'border-whatsapp-teal bg-whatsapp-teal/10'
                              : 'border-gray-300 dark:border-gray-600 hover:border-whatsapp-teal/50'
                          } ${errors.accountType ? 'border-red-500' : ''}`}
                        >
                          <input
                            type="radio"
                            name="accountType"
                            value={type}
                            checked={formData.accountType === type}
                            onChange={handleChange}
                            className="sr-only"
                          />
                          <span className="text-sm font-medium text-gray-900 dark:text-white">{type}</span>
                        </label>
                      ))}
                    </div>
                    {errors.accountType && (
                      <p className="mt-1 text-sm text-red-500">{errors.accountType}</p>
                    )}
                  </div>

                  {/* Module Type Selection - Chatbot or Scheduler */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      What do you want to use? <span className="text-red-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 gap-4">
                      <label
                        className={`flex flex-col items-center p-6 border-2 rounded-xl cursor-pointer transition-all ${
                          formData.moduleType === 'chatbot'
                            ? 'border-whatsapp-teal bg-whatsapp-teal/10 shadow-lg'
                            : 'border-gray-300 dark:border-gray-600 hover:border-whatsapp-teal/50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="moduleType"
                          value="chatbot"
                          checked={formData.moduleType === 'chatbot'}
                          onChange={handleChange}
                          className="sr-only"
                        />
                        <svg className="w-12 h-12 mb-3 text-whatsapp-teal" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        <span className="text-lg font-semibold text-gray-900 dark:text-white">Chatbot</span>
                        <span className="text-xs text-gray-500 dark:text-gray-400 text-center mt-1">Automated responses & product catalog</span>
                      </label>
                      <label
                        className={`flex flex-col items-center p-6 border-2 rounded-xl cursor-pointer transition-all ${
                          formData.moduleType === 'scheduler'
                            ? 'border-whatsapp-teal bg-whatsapp-teal/10 shadow-lg'
                            : 'border-gray-300 dark:border-gray-600 hover:border-whatsapp-teal/50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="moduleType"
                          value="scheduler"
                          checked={formData.moduleType === 'scheduler'}
                          onChange={handleChange}
                          className="sr-only"
                        />
                        <svg className="w-12 h-12 mb-3 text-whatsapp-teal" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span className="text-lg font-semibold text-gray-900 dark:text-white">Scheduler</span>
                        <span className="text-xs text-gray-500 dark:text-gray-400 text-center mt-1">Schedule messages to groups & individuals</span>
                      </label>
                    </div>
                  </div>

                  {/* Description with Character Counter */}
                  <div>
                    <label htmlFor="description" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Description (Optional)
                    </label>
                    <textarea
                      id="description"
                      name="description"
                      value={formData.description}
                      onChange={handleChange}
                      maxLength={MAX_DESCRIPTION_LENGTH}
                      rows={3}
                      className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none transition-colors text-gray-900 dark:text-white resize-none"
                      placeholder="Tell us about your business..."
                    />
                    <div className="flex justify-between items-center mt-1">
                      <span className="text-xs text-gray-500">
                        {remainingChars} characters remaining
                      </span>
                      {remainingChars < 50 && (
                        <span className="text-xs text-yellow-500">
                          {remainingChars < 20 && '⚠️ '}Approaching limit
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Password */}
                  <div>
                    <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        id="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        className={`w-full px-4 py-3 pr-12 bg-gray-50 dark:bg-gray-800 border rounded-lg focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none transition-colors ${
                          errors.password ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
                        } text-gray-900 dark:text-white`}
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                      >
                        {showPassword ? (
                          <EyeOff className="w-5 h-5" />
                        ) : (
                          <Eye className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="mt-1 text-sm text-red-500">{errors.password}</p>
                    )}
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Confirm Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        id="confirmPassword"
                        name="confirmPassword"
                        value={formData.confirmPassword}
                        onChange={handleChange}
                        className={`w-full px-4 py-3 pr-12 bg-gray-50 dark:bg-gray-800 border rounded-lg focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none transition-colors ${
                          errors.confirmPassword ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
                        } text-gray-900 dark:text-white`}
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-5 h-5" />
                        ) : (
                          <Eye className="w-5 h-5" />
                        )}
                      </button>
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
                        </a>{' '}
                        <span className="text-red-500">*</span>
                      </span>
                    </label>
                    {errors.agreeToTerms && (
                      <p className="mt-1 text-sm text-red-500">{errors.agreeToTerms}</p>
                    )}
                  </div>

                  {/* Submit Button */}
                  <motion.button
                    type="submit"
                    disabled={isLoading}
                    className="w-full px-6 py-4 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-lg font-semibold text-lg hover:shadow-lg transition-all duration-200 focus-ring disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    whileHover={!isLoading ? { scale: 1.02 } : {}}
                    whileTap={!isLoading ? { scale: 0.98 } : {}}
                  >
                    {isLoading ? (
                      <>
                        <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Creating Account...
                      </>
                    ) : (
                      'Create Account'
                    )}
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
