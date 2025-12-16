'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import FileUploader from '@/components/FileUploader';
import Toast from '@/components/Toast';
import { getDocuments, deleteAllEmbeddings, type Document } from '@/lib/whatsappApi';
import { Trash2 } from '@/components/Icons';

interface ToastState {
  isVisible: boolean;
  message: string;
  type: 'success' | 'error' | 'info';
}

export default function UploadPage() {
  const [userUuid, setUserUuid] = useState<string>('');
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadedFiles, setUploadedFiles] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [toast, setToast] = useState<ToastState>({
    isVisible: false,
    message: '',
    type: 'info'
  });

  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ isVisible: true, message, type });
    setTimeout(() => setToast(prev => ({ ...prev, isVisible: false })), 5000);
  };

  useEffect(() => {
    // Get user email from localStorage or sessionStorage (used as user identifier)
    let userEmail = '';
    const localUser = localStorage.getItem('user');
    const sessionUser = sessionStorage.getItem('user');

    if (localUser) {
      try {
        userEmail = JSON.parse(localUser).email;
      } catch (e) {
        console.error('Error parsing user data:', e);
      }
    } else if (sessionUser) {
      try {
        userEmail = JSON.parse(sessionUser).email;
      } catch (e) {
        console.error('Error parsing user data:', e);
      }
    }

    setUserUuid(userEmail);
    if (userEmail) {
      loadDocuments(userEmail);
    }
  }, []);

  const loadDocuments = async (uuid: string) => {
    try {
      setLoading(true);
      const response = await getDocuments(uuid);
      if (response.success) {
        setDocuments(response.data);
      }
    } catch (error) {
      console.error('Error loading documents:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadSuccess = (data: any) => {
    console.log('Upload successful:', data);
    setUploadedFiles(prev => prev + 1);
    loadDocuments(userUuid); // Refresh document list
  };

  const handleUploadError = (error: string) => {
    console.error('Upload error:', error);
  };

  const handleDeleteAll = async () => {
    try {
      setDeleting(true);
      const response = await deleteAllEmbeddings(userUuid);
      if (response.success) {
        setDocuments([]);
        setShowDeleteConfirm(false);
        showToast('All embeddings and documents deleted successfully!', 'success');
      }
    } catch (error: any) {
      console.error('Error deleting embeddings:', error);
      showToast('Failed to delete embeddings: ' + error.message, 'error');
    } finally {
      setDeleting(false);
    }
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
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-whatsapp-teal mx-auto mb-4"></div>
          <p className="text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={() => setToast(prev => ({ ...prev, isVisible: false }))}
      />

      {/* Header with Delete Button */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">
            📚 Knowledge Base Upload
          </h1>
          <p className="text-gray-400">
            Upload CSV, JSON, PDF, TXT, or DOCX files to train your chatbot with product information
          </p>
        </div>
        {documents.length > 0 && (
          <button
            onClick={() => setShowDeleteConfirm(true)}
            disabled={deleting}
            className="flex items-center gap-2 px-4 py-2 bg-[#800000] hover:bg-[#600000] text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-5 h-5" />
            Delete All
          </button>
        )}
      </div>

      {/* File Uploader */}
      {userUuid && (
        <div className="mb-6">
          <FileUploader
            userUuid={userUuid}
            onUploadSuccess={handleUploadSuccess}
            onUploadError={handleUploadError}
          />
        </div>
      )}

      {/* Uploaded Documents List */}
      {documents.length > 0 && (
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-white mb-4">
            📋 Uploaded Documents ({documents.length})
          </h2>
          <div className="bg-gray-800 rounded-xl shadow-lg overflow-hidden border border-gray-700">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-700">
                <thead className="bg-gray-700">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                      File Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                      Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                      Size
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                      Uploaded
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {documents.map((doc) => (
                    <tr key={doc.id} className="hover:bg-gray-700 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">
                            {doc.file_type === 'csv' ? '📊' :
                             doc.file_type === 'json' ? '📋' :
                             doc.file_type === 'pdf' ? '📕' : '📄'}
                          </span>
                          <span className="font-medium text-white">
                            {doc.file_name}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-1 text-xs font-medium bg-blue-500/20 text-blue-400 rounded border border-blue-500/30">
                          {doc.file_type.toUpperCase()}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-400">
                        {formatFileSize(doc.file_size)}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-2 py-1 text-xs font-medium rounded border ${
                            doc.status === 'completed'
                              ? 'bg-green-500/20 text-green-400 border-green-500/30'
                              : doc.status === 'processing'
                              ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
                              : 'bg-red-500/20 text-red-400 border-red-500/30'
                          }`}
                        >
                          {doc.status === 'completed' ? '✓ Completed' :
                           doc.status === 'processing' ? '⏳ Processing' :
                           '✗ Failed'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-400">
                        {formatDate(doc.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Sample Files Info */}
      <div className="bg-gray-800 p-6 rounded-xl border border-gray-700">
        <h3 className="font-semibold text-white mb-3">📦 Supported File Formats</h3>
        <p className="text-sm text-gray-400 mb-3">
          Upload your knowledge base in any of these formats:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="bg-gray-700 p-3 rounded-lg border border-gray-600">
            <p className="font-medium text-white">CSV</p>
            <p className="text-xs text-gray-400">Comma-separated values</p>
          </div>
          <div className="bg-gray-700 p-3 rounded-lg border border-gray-600">
            <p className="font-medium text-white">JSON</p>
            <p className="text-xs text-gray-400">JavaScript Object Notation</p>
          </div>
          <div className="bg-gray-700 p-3 rounded-lg border border-gray-600">
            <p className="font-medium text-white">PDF / TXT / DOCX</p>
            <p className="text-xs text-gray-400">Documents & text files</p>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-gray-800 p-6 rounded-xl border border-gray-700 max-w-md w-full mx-4"
          >
            <h3 className="text-xl font-bold text-white mb-4">Confirm Delete</h3>
            <p className="text-gray-400 mb-6">
              Are you sure you want to delete all embeddings and documents? This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                disabled={deleting}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAll}
                disabled={deleting}
                className="px-4 py-2 bg-[#800000] hover:bg-[#600000] text-white rounded-lg transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {deleting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Delete All
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
