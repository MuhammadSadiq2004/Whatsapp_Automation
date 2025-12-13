'use client';

import { useState, useEffect } from 'react';
import FileUploader from '@/components/FileUploader';
import { getDocuments, getChatbots } from '@/lib/whatsappApi';

interface Document {
  id: string;
  chatbot_id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  status: 'processing' | 'completed' | 'failed';
  created_at: string;
}

interface Chatbot {
  id: string;
  name: string;
  user_id: number;
}

export default function UploadPage() {
  const [chatbots, setChatbots] = useState<Chatbot[]>([]);
  const [selectedChatbot, setSelectedChatbot] = useState<string>('');
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadChatbots();
  }, []);

  useEffect(() => {
    if (selectedChatbot) {
      loadDocuments();
    }
  }, [selectedChatbot]);

  const loadChatbots = async () => {
    try {
      setLoading(true);
      // You might need to get userId from auth context or localStorage
      const userId = localStorage.getItem('userId') || '1'; // Fallback
      const response = await getChatbots(parseInt(userId));
      if (response.success) {
        setChatbots(response.data);
        if (response.data.length > 0) {
          setSelectedChatbot(response.data[0].id);
        }
      }
    } catch (error) {
      console.error('Error loading chatbots:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadDocuments = async () => {
    if (!selectedChatbot) return;

    try {
      const response = await getDocuments(selectedChatbot);
      if (response.success) {
        setDocuments(response.data);
      }
    } catch (error) {
      console.error('Error loading documents:', error);
    }
  };

  const handleUploadSuccess = (data: any) => {
    console.log('Upload successful:', data);
    loadDocuments(); // Refresh document list
  };

  const handleUploadError = (error: string) => {
    console.error('Upload error:', error);
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleString();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-blue-50 py-8 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            📚 Knowledge Base Upload
          </h1>
          <p className="text-gray-600">
            Upload CSV or JSON files to train your chatbot with product information
          </p>
        </div>

        {/* Chatbot Selection */}
        {chatbots.length > 0 ? (
          <div className="mb-6 bg-white p-4 rounded-lg shadow border border-gray-200">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select Chatbot
            </label>
            <select
              value={selectedChatbot}
              onChange={(e) => setSelectedChatbot(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
            >
              {chatbots.map((bot) => (
                <option key={bot.id} value={bot.id}>
                  {bot.name} (ID: {bot.id.slice(0, 8)}...)
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="mb-6 bg-yellow-50 p-4 rounded-lg border border-yellow-200">
            <p className="text-yellow-800">
              No chatbots found. Please create a chatbot first.
            </p>
          </div>
        )}

        {/* File Uploader */}
        {selectedChatbot && (
          <div className="mb-8">
            <FileUploader
              chatbotId={selectedChatbot}
              onUploadSuccess={handleUploadSuccess}
              onUploadError={handleUploadError}
            />
          </div>
        )}

        {/* Documents List */}
        {selectedChatbot && (
          <div className="bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden">
            <div className="p-6 border-b border-gray-200 bg-gray-50">
              <h2 className="text-xl font-semibold text-gray-800">
                📄 Uploaded Documents ({documents.length})
              </h2>
            </div>

            {documents.length === 0 ? (
              <div className="p-8 text-center">
                <div className="text-5xl mb-4">📭</div>
                <p className="text-gray-600">No documents uploaded yet</p>
                <p className="text-sm text-gray-400 mt-2">
                  Upload your first file to get started
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        File Name
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Type
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Size
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Uploaded
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {documents.map((doc) => (
                      <tr key={doc.id} className="hover:bg-gray-50 transition">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <span className="text-2xl">
                              {doc.file_type === 'csv' ? '📊' :
                               doc.file_type === 'json' ? '📋' :
                               doc.file_type === 'pdf' ? '📕' : '📄'}
                            </span>
                            <span className="font-medium text-gray-900">
                              {doc.file_name}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded">
                            {doc.file_type.toUpperCase()}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600">
                          {formatFileSize(doc.file_size)}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`px-2 py-1 text-xs font-medium rounded ${
                              doc.status === 'completed'
                                ? 'bg-green-100 text-green-800'
                                : doc.status === 'processing'
                                ? 'bg-yellow-100 text-yellow-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {doc.status === 'completed' ? '✓ Completed' :
                             doc.status === 'processing' ? '⏳ Processing' :
                             '✗ Failed'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600">
                          {formatDate(doc.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Sample Files Info */}
        <div className="mt-8 bg-gradient-to-r from-green-50 to-blue-50 p-6 rounded-lg border border-green-200">
          <h3 className="font-semibold text-gray-800 mb-3">📦 Sample Files Available</h3>
          <p className="text-sm text-gray-600 mb-3">
            We've provided sample files in the project root for testing:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-white p-3 rounded border border-gray-200">
              <p className="font-medium text-gray-800">sample-products.csv</p>
              <p className="text-xs text-gray-500">10 products in CSV format</p>
            </div>
            <div className="bg-white p-3 rounded border border-gray-200">
              <p className="font-medium text-gray-800">sample-products.json</p>
              <p className="text-xs text-gray-500">10 products in JSON format with specs</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
