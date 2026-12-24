'use client';

import { useState, useRef } from 'react';
import { uploadFile } from '@/lib/whatsappApi';
import { CheckCircle, Upload, X, XCircle } from '@/components/Icons';

interface FileUploaderProps {
  userUuid: string;
  onUploadSuccess?: (data: any) => void;
  onUploadError?: (error: string) => void;
}

const ACCEPTED = ['.csv', '.json', '.pdf', '.txt', '.docx'];
const MAX_BYTES = 50 * 1024 * 1024;

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

export default function FileUploader({ userUuid, onUploadSuccess, onUploadError }: FileUploaderProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const pick = (file: File | undefined) => {
    setMessage(null);
    if (!file) return;
    const ext = '.' + (file.name.split('.').pop() || '').toLowerCase();
    if (!ACCEPTED.includes(ext)) {
      setMessage({ ok: false, text: `“${file.name}” can't be used. Upload a ${ACCEPTED.join(', ')} file.` });
      return;
    }
    if (file.size > MAX_BYTES) {
      setMessage({ ok: false, text: `“${file.name}” is ${formatFileSize(file.size)}. The limit is 50 MB.` });
      return;
    }
    setSelectedFile(file);
  };

  const reset = () => {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    pick(e.dataTransfer.files?.[0]);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setProgress(0);
    setMessage(null);
    try {
      const result = await uploadFile(userUuid, selectedFile, setProgress);
      if (!result.success) throw new Error(result.message || 'Upload failed');
      const d = result.data;
      const products = d.products_imported || d.products_updated
        ? ` ${d.products_imported ?? 0} products added and ${d.products_updated ?? 0} updated.`
        : '';
      setMessage({ ok: true, text: `“${selectedFile.name}” is ready: the bot learned ${d.chunks_count} passage${d.chunks_count === 1 ? '' : 's'} from it.${products}` });
      onUploadSuccess?.(d);
      reset();
    } catch (error) {
      const text = error instanceof Error ? error.message : 'Failed to upload file';
      setMessage({ ok: false, text: `Upload failed: ${text}` });
      onUploadError?.(text);
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <div className="space-y-3">
      <div
        className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
          dragActive ? 'border-brand bg-brand-soft' : 'border-line-strong hover:border-line-strong'
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED.join(',')}
          onChange={(e) => pick(e.target.files?.[0])}
          className="sr-only peer"
          id="file-upload-input"
          disabled={uploading}
        />

        {!selectedFile ? (
          <div className="rounded-lg peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-brand">
            <Upload className="w-10 h-10 mx-auto text-faint mb-3" />
            <p className="text-ink font-medium mb-1">Drag a file here</p>
            <p className="text-sm text-muted mb-4">or</p>
            <label
              htmlFor="file-upload-input"
              className="inline-block px-5 py-2 bg-brand text-white rounded-lg cursor-pointer hover:bg-brand-strong transition-colors font-medium"
            >
              Choose a file
            </label>
            <p className="text-xs text-faint mt-4">CSV, JSON, PDF, TXT or DOCX · up to 50 MB</p>
          </div>
        ) : (
          <div className="space-y-4 text-left">
            <div className="flex justify-between items-start gap-4 bg-subtle p-4 rounded-lg">
              <div className="min-w-0">
                <p className="font-medium text-ink break-words">{selectedFile.name}</p>
                <p className="text-sm text-muted mt-0.5">{formatFileSize(selectedFile.size)}</p>
              </div>
              {!uploading && (
                <button onClick={reset} aria-label="Remove file" className="tap-icon flex items-center justify-center p-1.5 -m-1.5 rounded-lg text-muted hover:text-ink">
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>

            {uploading && (
              <div className="space-y-2" role="status">
                <div className="w-full bg-line rounded-full h-2 overflow-hidden">
                  <div className="bg-brand h-2 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                </div>
                <p className="text-sm text-muted text-center">
                  {progress < 50 ? 'Uploading…' : progress < 90 ? 'Reading the file…' : 'Teaching the bot… large files can take a minute'}
                </p>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={handleUpload}
                disabled={uploading}
                className="flex-1 px-5 py-2.5 bg-brand hover:bg-brand-strong text-white rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploading ? 'Processing…' : 'Upload and teach the bot'}
              </button>
              {!uploading && (
                <label htmlFor="file-upload-input" className="px-5 py-2.5 bg-subtle text-ink rounded-lg font-medium hover:bg-line-strong cursor-pointer">
                  Change file
                </label>
              )}
            </div>
          </div>
        )}
      </div>

      {message && (
        <p
          role={message.ok ? 'status' : 'alert'}
          className={`flex items-start gap-2 text-sm rounded-lg p-3 ${
            message.ok ? 'bg-ok-soft text-ok-ink border border-ok/30' : 'bg-danger-soft text-danger-ink border border-danger/30'
          }`}
        >
          {message.ok ? <CheckCircle className="w-4 h-4 mt-0.5 shrink-0" /> : <XCircle className="w-4 h-4 mt-0.5 shrink-0" />}
          {message.text}
        </p>
      )}
    </div>
  );
}
