'use client';

import { useState } from 'react';
import ChatbotInterface from '@/components/ChatbotInterface';
import PricingAboutSidebar from '@/components/PricingAboutSidebar';

export default function ChatDemoPage() {
  const [userUuid] = useState(() => {
    if (typeof window !== 'undefined') {
      // Try localStorage first
      const localUser = localStorage.getItem('user');
      if (localUser) {
        try {
          const user = JSON.parse(localUser);
          return user.email || '';
        } catch (e) {
          console.error('Error parsing user data:', e);
        }
      }
      // Try sessionStorage
      const sessionUser = sessionStorage.getItem('user');
      if (sessionUser) {
        try {
          const user = JSON.parse(sessionUser);
          return user.email || '';
        } catch (e) {
          console.error('Error parsing user data:', e);
        }
      }
    }
    return '';
  });
  const [recipientPhone, setRecipientPhone] = useState('');
  const [showChat, setShowChat] = useState(false);

  const handleStartChat = () => {
    setShowChat(true);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50 py-12 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            🤖 DSL-Powered Chatbot Demo
          </h1>
          <p className="text-xl text-gray-600">
            Test the AI chatbot with little language parsing + RAG knowledge base
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Uses regex tokenization → grammar parsing → intent interpretation
          </p>
        </div>

        <div className="grid lg:grid-cols-[2fr,1fr] gap-8 items-start">
          <div className="space-y-8">
            {!showChat ? (
              /* Setup Form */
              <div className="max-w-2xl mx-auto">
                <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-200">
                  <h2 className="text-2xl font-semibold mb-6 text-gray-800">
                    Get Started
                  </h2>

                  <div className="space-y-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Session ID
                      </label>
                      <input
                        type="text"
                        value={userUuid}
                        disabled
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-600 font-mono text-sm"
                      />
                      <p className="mt-2 text-sm text-gray-500">
                        Your unique session identifier
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Recipient Phone (Optional)
                      </label>
                      <input
                        type="text"
                        value={recipientPhone}
                        onChange={(e) => setRecipientPhone(e.target.value)}
                        placeholder="+1234567890"
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
                      />
                      <p className="mt-2 text-sm text-gray-500">
                        Phone number to send WhatsApp messages (with country code)
                      </p>
                    </div>

                    <button
                      onClick={handleStartChat}
                      className="w-full bg-gradient-to-r from-green-500 to-green-600 text-white py-3 px-6 rounded-lg font-semibold hover:from-green-600 hover:to-green-700 transition-all shadow-lg hover:shadow-xl"
                    >
                      Launch Chat Interface
                    </button>
                  </div>

                  {/* Instructions */}
                  <div className="mt-8 p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <h3 className="font-semibold text-blue-900 mb-2">
                      📋 Quick Instructions:
                    </h3>
                    <ol className="text-sm text-blue-800 space-y-1 list-decimal list-inside">
                      <li>Connect WhatsApp in the Chatbot page</li>
                      <li>Upload product files (CSV/JSON/PDF/TXT/DOCX)</li>
                      <li>Add products to your catalog</li>
                      <li>Start chatting!</li>
                    </ol>
                  </div>

                  {/* DSL Commands */}
                  <div className="mt-6 p-4 bg-green-50 rounded-lg border border-green-200">
                    <h3 className="font-semibold text-green-900 mb-2">
                      ⚡ DSL Commands (Handled Directly):
                    </h3>
                    <ul className="text-sm text-green-800 space-y-1">
                      <li>• <code className="bg-green-100 px-1 rounded">ORDER: 3 x coffee</code> - Place an order</li>
                      <li>• <code className="bg-green-100 px-1 rounded">I want 2 burgers</code> - Natural order syntax</li>
                      <li>• <code className="bg-green-100 px-1 rounded">cancel order 123</code> - Cancel an order</li>
                      <li>• <code className="bg-green-100 px-1 rounded">track 456</code> - Track order status</li>
                      <li>• <code className="bg-green-100 px-1 rounded">help</code> - Show available commands</li>
                      <li>• <code className="bg-green-100 px-1 rounded">hello</code> - Greeting</li>
                    </ul>
                  </div>
                  
                  {/* AI Questions */}
                  <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <h3 className="font-semibold text-blue-900 mb-2">
                      🤖 AI Questions (Forwarded to Gemini):
                    </h3>
                    <ul className="text-sm text-blue-800 space-y-1">
                      <li>• "What wireless headphones do you have?"</li>
                      <li>• "Tell me about the smart watch features"</li>
                      <li>• "What products are under $50?"</li>
                      <li>• "Do you have waterproof speakers?"</li>
                    </ul>
                  </div>
                </div>
              </div>
            ) : (
              /* Chat Interface */
              <div className="max-w-4xl mx-auto">
                <div className="mb-4 flex justify-end items-center">
                  <button
                    onClick={() => setShowChat(false)}
                    className="text-sm text-gray-600 hover:text-gray-900 underline"
                  >
                    ← Back to Setup
                  </button>
                </div>

                <ChatbotInterface
                  userUuid={userUuid}
                  recipientPhone={recipientPhone}
                  onClose={() => setShowChat(false)}
                />

                {/* Features */}
                <div className="mt-8 grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="bg-white p-6 rounded-lg shadow border border-gray-200">
                    <div className="text-3xl mb-3">🔤</div>
                    <h3 className="font-semibold text-gray-900 mb-2">DSL Parser</h3>
                    <p className="text-sm text-gray-600">
                      Little language with regex tokenizer + grammar rules for structured intent parsing
                    </p>
                  </div>

                  <div className="bg-white p-6 rounded-lg shadow border border-gray-200">
                    <div className="text-3xl mb-3">📤</div>
                    <h3 className="font-semibold text-gray-900 mb-2">File Upload</h3>
                    <p className="text-sm text-gray-600">
                      Upload CSV, JSON, PDF, TXT, or DOCX files to build the knowledge base
                    </p>
                  </div>

                  <div className="bg-white p-6 rounded-lg shadow border border-gray-200">
                    <div className="text-3xl mb-3">🧠</div>
                    <h3 className="font-semibold text-gray-900 mb-2">RAG Powered</h3>
                    <p className="text-sm text-gray-600">
                      Uses vector embeddings and similarity search for accurate responses
                    </p>
                  </div>

                  <div className="bg-white p-6 rounded-lg shadow border border-gray-200">
                    <div className="text-3xl mb-3">⚡</div>
                    <h3 className="font-semibold text-gray-900 mb-2">Hybrid AI</h3>
                    <p className="text-sm text-gray-600">
                      DSL handles orders/commands; Gemini handles open questions
                    </p>
                  </div>
                </div>

                {/* Technical Details */}
                <div className="mt-8 bg-gray-900 text-white p-6 rounded-lg">
                  <h3 className="font-semibold mb-4 flex items-center gap-2">
                    <span>🔧</span> Technical Details
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="text-gray-400">DSL Parser:</span>
                      <div className="font-mono">Recursive-descent</div>
                    </div>
                    <div>
                      <span className="text-gray-400">Grammar:</span>
                      <div className="font-mono">EBNF (8 intents)</div>
                    </div>
                    <div>
                      <span className="text-gray-400">Tokenizer:</span>
                      <div className="font-mono">Regex-based lexer</div>
                    </div>
                    <div>
                      <span className="text-gray-400">Embedding Model:</span>
                      <div className="font-mono">Xenova/all-MiniLM-L6-v2</div>
                    </div>
                    <div>
                      <span className="text-gray-400">LLM Model:</span>
                      <div className="font-mono">Gemini 2.0 Flash</div>
                    </div>
                    <div>
                      <span className="text-gray-400">Similarity:</span>
                      <div className="font-mono">Cosine Similarity</div>
                    </div>
                  </div>
                  
                  {/* DSL Flow */}
                  <div className="mt-4 pt-4 border-t border-gray-700">
                    <span className="text-gray-400 text-xs">Message Processing Flow:</span>
                    <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
                      <span className="px-2 py-1 bg-purple-600 rounded">Message</span>
                      <span className="text-gray-500">→</span>
                      <span className="px-2 py-1 bg-blue-600 rounded">Tokenizer (regex)</span>
                      <span className="text-gray-500">→</span>
                      <span className="px-2 py-1 bg-green-600 rounded">Parser (grammar)</span>
                      <span className="text-gray-500">→</span>
                      <span className="px-2 py-1 bg-yellow-600 rounded">AST</span>
                      <span className="text-gray-500">→</span>
                      <span className="px-2 py-1 bg-orange-600 rounded">Interpreter</span>
                      <span className="text-gray-500">→</span>
                      <span className="px-2 py-1 bg-red-600 rounded">Action/Gemini</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="mt-12 text-center text-gray-600 text-sm">
              <p>
                📚 For detailed documentation, see{' '}
                <code className="bg-gray-100 px-2 py-1 rounded">RAG_IMPLEMENTATION.md</code>
              </p>
              <p className="mt-2">
                🚀 Quick start guide:{' '}
                <code className="bg-gray-100 px-2 py-1 rounded">QUICK_START_RAG.md</code>
              </p>
            </div>
          </div>

          <PricingAboutSidebar variant="light" />
        </div>
      </div>
    </div>
  );
}
