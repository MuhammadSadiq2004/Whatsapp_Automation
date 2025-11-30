'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Header from '../../components/Header'
import Footer from '../../components/Footer'
import { Lock } from '../../components/Icons'

interface FormData {
  email: string
  password: string
}

interface Errors {
  email?: string
  password?: string
}

export default function LoginPage() {
  const router = useRouter()
  const [formData, setFormData] = useState<FormData>({
    email: '',
    password: '',
  })
  const [errors, setErrors] = useState<Errors>({})

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (errors[name as keyof Errors]) {
      setErrors((prev) => ({ ...prev, [name]: '' }))
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const newErrors: Errors = {}

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required'
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Email is invalid'
    }
    if (!formData.password) {
      newErrors.password = 'Password is required'
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }

    // Redirect to dashboard on successful login
    router.push('/dashboard')
  }

  return (
    <div className="App flex flex-col min-h-screen">
      <Header />
      <main className="flex-1 pt-20 bg-gray-900">
        <section className="min-h-[calc(100vh-5rem)] flex items-center py-0">
          <div className="w-full h-full px-4 lg:px-8">
            <div className="max-w-md mx-auto">
              <div className="bg-gray-800 rounded-2xl p-8 md:p-12 shadow-xl">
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
                        type="password"
                        id="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        className={`w-full px-4 py-3 bg-gray-700 border rounded-lg focus:ring-2 focus:ring-whatsapp-teal focus:border-transparent outline-none transition-colors ${
                          errors.password ? 'border-red-500' : 'border-gray-600'
                        } text-white`}
                        placeholder="••••••••"
                      />
                      <Lock className="absolute right-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                    </div>
                    {errors.password && (
                      <p className="mt-1 text-sm text-red-500">{errors.password}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        className="w-4 h-4 text-whatsapp-teal border-gray-600 rounded focus:ring-whatsapp-teal bg-gray-700"
                      />
                      <span className="text-sm text-gray-400">Remember me</span>
                    </label>
                    <a href="#" className="text-sm text-whatsapp-teal hover:underline">
                      Forgot password?
                    </a>
                  </div>

                  <button
                    type="submit"
                    className="w-full px-6 py-4 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-lg font-semibold text-lg hover:shadow-lg transition-all duration-200 focus-ring"
                  >
                    Log In
                  </button>

                  <p className="text-center text-gray-400">
                    Don't have an account?{' '}
                    <a href="/signup" className="text-whatsapp-teal hover:underline font-semibold">
                      Sign up
                    </a>
                  </p>
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}

