'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import axios from 'axios'
import { motion } from 'framer-motion'
import Header from '../../components/Header'
import Footer from '../../components/Footer'
import Toast from '../../components/Toast'
import { Lock, Eye, EyeOff } from '../../components/Icons'

interface FormData {
  email: string
  password: string
  rememberMe: boolean
}

interface Errors {
  email?: string
  password?: string
}

interface ToastState {
  isVisible: boolean
  message: string
  type: 'success' | 'error' | 'info'
}

export default function LoginPage() {
  const router = useRouter()
  const [formData, setFormData] = useState<FormData>({
    email: '',
    password: '',
    rememberMe: false,
  })
  const [errors, setErrors] = useState<Errors>({})
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [toast, setToast] = useState<ToastState>({
    isVisible: false,
    message: '',
    type: 'info'
  })

  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ isVisible: true, message, type })
    setTimeout(() => {
      setToast({ ...toast, isVisible: false })
    }, 5000)
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
    if (errors[name as keyof Errors]) {
      setErrors((prev) => ({ ...prev, [name]: '' }))
    }
  }

  const validateForm = (): boolean => {
    const newErrors: Errors = {}

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required'
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Email is invalid'
    }
    if (!formData.password) {
      newErrors.password = 'Password is required'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      showToast('Please fix the errors in the form', 'error')
      return
    }

    setIsLoading(true)

    try {
      const response = await axios.post('http://localhost:3001/api/login', {
        email: formData.email,
        password: formData.password,
      })

      if (response.data.success) {
        showToast('Login successful! Redirecting...', 'success')

        // Store only essential user data (email will be used as user identifier throughout the app)
        const userData = {
          ...response.data.data
        }

        // Store user data in localStorage/sessionStorage based on remember me
        if (formData.rememberMe) {
          localStorage.setItem('user', JSON.stringify(userData))
        } else {
          sessionStorage.setItem('user', JSON.stringify(userData))
        }

        // Redirect based on module type
        // If user signed up as 'chatbot' → show chatbot dashboard
        // If user signed up as 'scheduler' → show scheduler dashboard
        const moduleType = userData.moduleType || 'chatbot'
        const redirectPath = moduleType === 'scheduler' ? '/dashboard/scheduler' : '/dashboard'

        setTimeout(() => {
          router.push(redirectPath)
        }, 1000)
      }
    } catch (error: any) {
      console.error('Login error:', error)
      if (error.response?.data?.message) {
        showToast(error.response.data.message, 'error')
      } else if (error.response?.data?.errors) {
        const errorMessages = error.response.data.errors.join(', ')
        showToast(errorMessages, 'error')
      } else {
        showToast('Failed to login. Please try again.', 'error')
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="App flex flex-col min-h-screen">
      <Header />
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={() => setToast({ ...toast, isVisible: false })}
      />
      <main className="flex-1 pt-20 bg-gray-900">
        <section className="min-h-[calc(100vh-5rem)] flex items-center py-0">
          <div className="w-full h-full px-4 lg:px-8">
            <div className="max-w-md mx-auto">
              <motion.div
                className="bg-gray-800 rounded-2xl p-8 md:p-12 shadow-xl"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
              >
                <h1 className="text-3xl font-bold text-white mb-2">Welcome Back</h1>
                <p className="text-gray-400 mb-8">Log in to your account to continue</p>

                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-2">
                      Email Address
                    </label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 bg-gray-700 border rounded-lg focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none transition-colors ${
                        errors.email ? 'border-red-500' : 'border-gray-600'
                      } text-white`}
                      placeholder="your@email.com"
                    />
                    {errors.email && (
                      <p className="mt-1 text-sm text-red-500">{errors.email}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="password" className="block text-sm font-medium text-gray-300 mb-2">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        id="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        className={`w-full px-4 py-3 pr-12 bg-gray-700 border rounded-lg focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none transition-colors ${
                          errors.password ? 'border-red-500' : 'border-gray-600'
                        } text-white`}
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-300 transition-colors"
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

                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        name="rememberMe"
                        checked={formData.rememberMe}
                        onChange={handleChange}
                        className="w-4 h-4 text-whatsapp-teal border-gray-600 rounded focus:ring-whatsapp-teal bg-gray-700"
                      />
                      <span className="text-sm text-gray-400">Remember me</span>
                    </label>
                    <a href="#" className="text-sm text-whatsapp-teal hover:underline">
                      Forgot password?
                    </a>
                  </div>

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
                        Logging in...
                      </>
                    ) : (
                      'Log In'
                    )}
                  </motion.button>

                  <p className="text-center text-gray-400">
                    Don't have an account?{' '}
                    <a href="/signup" className="text-whatsapp-teal hover:underline font-semibold">
                      Sign up
                    </a>
                  </p>
                </form>
              </motion.div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}

