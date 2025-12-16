'use client';

import { useState, useRef } from 'react';
import { uploadFile } from '@/lib/whatsappApi';
import Toast from './Toast';

interface FileUploaderProps {
  userUuid: string;
  onUploadSuccess?: (data: any) => void;
  onUploadError?: (error: string) => void;
}

interface ToastState {
  isVisible: boolean;
  message: string;
  type: 'success' | 'error' | 'info';
}

export default function FileUploader({ userUuid, onUploadSuccess, onUploadError }: FileUploaderProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [toast, setToast] = useState<ToastState>({
    isVisible: false,
    message: '',
    type: 'info'
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ isVisible: true, message, type });
    setTimeout(() => setToast(prev => ({ ...prev, isVisible: false })), 5000);
  };

  const acceptedTypes = ['.csv', '.json', '.pdf', '.txt', '.docx'];
  const acceptedMimeTypes = [
    'text/csv',
    'application/json',
    'application/pdf',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];

  const validateFile = (file: File): boolean => {
    const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
    const isValidType = acceptedTypes.includes(fileExtension) || acceptedMimeTypes.includes(file.type);

    if (!isValidType) {
      const error = `Invalid file type. Accepted: ${acceptedTypes.join(', ')}`;
      onUploadError?.(error);
      showToast(error, 'error');
      return false;
    }

    const maxSize = 50 * 1024 * 1024; // 50MB
    if (file.size > maxSize) {
      const error = 'File size must be less than 50MB';
      onUploadError?.(error);
      showToast(error, 'error');
      return false;
    }

    return true;
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && validateFile(file)) {
      setSelectedFile(file);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const file = e.dataTransfer.files?.[0];
    if (file && validateFile(file)) {
      setSelectedFile(file);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setProgress(0);

    try {
      const result = await uploadFile(userUuid, selectedFile, (progressValue) => {
        setProgress(progressValue);
      });

      if (result.success) {
        onUploadSuccess?.(result.data);
        showToast(`Upload successful! File: ${selectedFile.name}, Chunks: ${result.data.chunks_count}`, 'success');

        // Reset
        setSelectedFile(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } else {
        throw new Error(result.message || 'Upload failed');
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Failed to upload file';
      onUploadError?.(errorMsg);
      showToast(`Upload failed: ${errorMsg}`, 'error');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <div className="w-full p-6 bg-gray-800 rounded-xl shadow-lg border border-gray-700 relative">
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={() => setToast(prev => ({ ...prev, isVisible: false }))}
      />

      <h3 className="text-xl font-semibold mb-4 text-white">
        📤 Upload Knowledge Base
      </h3>

      <p className="text-sm text-gray-400 mb-4">
        Upload CSV or JSON files containing product data to train your chatbot
      </p>

      {/* Drag & Drop Area */}
      <div
        className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-all ${
          dragActive
            ? 'border-whatsapp-teal bg-whatsapp-teal/10'
            : 'border-gray-600 hover:border-gray-500'
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={acceptedTypes.join(',')}
          onChange={handleFileSelect}
          className="hidden"
          id="file-upload-input"
        />

        {!selectedFile ? (
          <div>
            <div className="text-5xl mb-4">📁</div>
            <p className="text-white font-medium mb-2">
              Drag and drop your file here
            </p>
            <p className="text-sm text-gray-400 mb-4">or</p>
            <label
              htmlFor="file-upload-input"
              className="inline-block px-6 py-2 bg-whatsapp-teal text-white rounded-lg cursor-pointer hover:bg-whatsapp-light-green transition"
            >
              Browse Files
            </label>
            <p className="text-xs text-gray-500 mt-4">
              Supported: CSV, JSON, PDF, TXT, DOCX (Max 50MB)
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-4xl">📄</div>
            <div className="text-left bg-gray-700 p-4 rounded-lg">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <p className="font-medium text-white break-all">
                    {selectedFile.name}
                  </p>
                  <p className="text-sm text-gray-400 mt-1">
                    {formatFileSize(selectedFile.size)} • {selectedFile.type || 'Unknown type'}
                  </p>
                </div>
                {!uploading && (
                  <button
                    onClick={() => {
                      setSelectedFile(null);
                      if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                      }
                    }}
                    className="ml-4 text-red-400 hover:text-red-300 transition"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {uploading && (
              <div className="space-y-2">
                <div className="w-full bg-gray-600 rounded-full h-3 overflow-hidden">
                  <div
                    className="bg-whatsapp-teal h-3 rounded-full transition-all duration-300 flex items-center justify-center"
                    style={{ width: `${progress}%` }}
                  >
                    {progress > 10 && (
                      <span className="text-xs text-white font-semibold">
                        {progress}%
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-sm text-gray-400 text-center">
                  {progress < 50 ? 'Uploading file...' : progress < 90 ? 'Processing...' : 'Generating embeddings...'}
                </p>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={handleUpload}
                disabled={uploading}
                className="flex-1 px-6 py-3 bg-whatsapp-teal text-white rounded-lg font-semibold hover:bg-whatsapp-light-green transition disabled:bg-gray-600 disabled:cursor-not-allowed"
              >
                {uploading ? '⏳ Processing...' : '📤 Upload & Process'}
              </button>
              <label
                htmlFor="file-upload-input"
                className={`px-6 py-3 bg-gray-700 text-gray-300 rounded-lg font-semibold hover:bg-gray-600 transition cursor-pointer ${
                  uploading ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              >
                Change File
              </label>
            </div>
          </div>
        )}
      </div>

      {/* File Format Examples */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-blue-500/20 p-4 rounded-lg border border-blue-500/30">
          <h4 className="font-semibold text-blue-400 mb-2 flex items-center gap-2">
            <span>📊</span> CSV Format
          </h4>
          <pre className="text-xs bg-gray-900 text-gray-300 p-2 rounded overflow-x-auto">
{`name,price,stock
Product A,99.99,50
Product B,49.99,30`}
          </pre>
        </div>

        <div className="bg-purple-500/20 p-4 rounded-lg border border-purple-500/30">
          <h4 className="font-semibold text-purple-400 mb-2 flex items-center gap-2">
            <span>📋</span> JSON Format
          </h4>
          <pre className="text-xs bg-gray-900 text-gray-300 p-2 rounded overflow-x-auto">
{`{
  "products": [
    {
      "name": "Product A",
      "price": 99.99
    }
  ]
}`}
          </pre>
        </div>
      </div>

      {/* Tips */}
      <div className="mt-4 bg-yellow-500/20 p-4 rounded-lg border border-yellow-500/30">
        <h4 className="font-semibold text-yellow-400 mb-2">💡 Tips</h4>
        <ul className="text-sm text-yellow-300 space-y-1 list-disc list-inside">
          <li>Include descriptive column names in CSV files</li>
          <li>Use clear, detailed product descriptions</li>
          <li>The chatbot will learn from all uploaded files</li>
          <li>Processing may take 30-60 seconds for large files</li>
        </ul>
      </div>
    </div>
  );
}
