'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Package, Plus, Edit, Trash2, Image as ImageIcon } from '@/components/Icons'

interface Product {
  id: number
  name: string
  price: number
  stock: number
  description: string
  image: string | null
}

export default function ProductsPage() {
  const [products] = useState<Product[]>([
    {
      id: 1,
      name: 'T-Shirt',
      price: 29.99,
      stock: 50,
      description: 'Cotton t-shirt in various colors',
      image: null,
    },
    {
      id: 2,
      name: 'Jeans',
      price: 49.99,
      stock: 30,
      description: 'Classic blue jeans',
      image: null,
    },
    {
      id: 3,
      name: 'Sneakers',
      price: 79.99,
      stock: 25,
      description: 'Comfortable running shoes',
      image: null,
    },
  ])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Product Management</h1>
          <p className="text-gray-400">Manage your product catalog for chatbot recommendations</p>
        </div>
        <button className="px-6 py-3 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white rounded-lg font-semibold hover:shadow-lg transition-all flex items-center gap-2">
          <Plus className="w-5 h-5" />
          Add Product
        </button>
      </div>

      {/* Products Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {products.map((product, index) => (
          <motion.div
            key={product.id}
            className="bg-gray-800 rounded-xl p-6 border border-gray-700 hover:border-whatsapp-teal transition-colors"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.1 }}
          >
            {/* Product Image */}
            <div className="w-full h-48 bg-gray-700 rounded-lg flex items-center justify-center mb-4">
              {product.image ? (
                <img src={product.image} alt={product.name} className="w-full h-full object-cover rounded-lg" />
              ) : (
                <div className="text-center">
                  <ImageIcon className="w-12 h-12 text-gray-500 mx-auto mb-2" />
                  <p className="text-gray-500 text-sm">No image</p>
                </div>
              )}
            </div>

            <div className="mb-4">
              <h3 className="text-xl font-bold text-white mb-1">{product.name}</h3>
              <p className="text-gray-400 text-sm mb-2">{product.description}</p>
              <div className="flex items-center justify-between">
                <p className="text-2xl font-bold text-whatsapp-light-green">${product.price}</p>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                  product.stock > 20 ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'
                }`}>
                  Stock: {product.stock}
                </span>
              </div>
            </div>

            <div className="flex gap-2">
              <button className="flex-1 px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors flex items-center justify-center gap-2 text-sm">
                <Edit className="w-4 h-4" />
                Edit
              </button>
              <button className="px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors flex items-center justify-center gap-2 text-sm">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

