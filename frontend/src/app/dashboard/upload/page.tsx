'use client';

import { useState, useEffect } from 'react';
import FileUploader from '@/components/FileUploader';
import { getDocuments, type Document } from '@/lib/whatsappApi';

export default function UploadPage() {
  const [userUuid, setUserUuid] = useState<string>('');
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadedFiles, setUploadedFiles] = useState(0);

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
            Upload CSV, JSON, PDF, TXT, or DOCX files to train your chatbot with product information
          </p>
        </div>

        {/* File Uploader */}
        {userUuid && (
          <div className="mb-8">
            <FileUploader
              userUuid={userUuid}
              onUploadSuccess={handleUploadSuccess}
              onUploadError={handleUploadError}
            />
          </div>
        )}

        {/* Uploaded Documents List */}
        {documents.length > 0 && (
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">
              📋 Uploaded Documents ({documents.length})
            </h2>
            <div className="bg-white rounded-lg shadow overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase">
                      File Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase">
                      Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase">
                      Size
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase">
                      Uploaded
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {documents.map((doc) => (
                    <tr key={doc.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">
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
          </div>
        )}

        {/* Sample Files Info */}
        <div className="mt-8 bg-gradient-to-r from-green-50 to-blue-50 p-6 rounded-lg border border-green-200">
          <h3 className="font-semibold text-gray-800 mb-3">📦 Supported File Formats</h3>
          <p className="text-sm text-gray-600 mb-3">
            Upload your knowledge base in any of these formats:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-white p-3 rounded border border-gray-200">
              <p className="font-medium text-gray-800">CSV</p>
              <p className="text-xs text-gray-500">Comma-separated values</p>
            </div>
            <div className="bg-white p-3 rounded border border-gray-200">
              <p className="font-medium text-gray-800">JSON</p>
              <p className="text-xs text-gray-500">JavaScript Object Notation</p>
            </div>
            <div className="bg-white p-3 rounded border border-gray-200">
              <p className="font-medium text-gray-800">PDF / TXT / DOCX</p>
              <p className="text-xs text-gray-500">Documents & text files</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
