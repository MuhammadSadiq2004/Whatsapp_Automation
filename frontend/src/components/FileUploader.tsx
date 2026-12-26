'use client';

import { useState, useRef } from 'react';
import { uploadFile } from '@/lib/whatsappApi';
import { X } from '@/components/Icons';
import { Alert, Button, buttonClass } from '@/components/ui';

interface FileUploaderProps {
  userUuid: string;
  onUploadSuccess?: (data: any) => void;
  onUploadError?: (error: string) => void;
}

const ACCEPTED = ['.csv', '.json', '.pdf', '.txt', '.docx'];
const MAX_BYTES = 20 * 1024 * 1024;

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
      setMessage({ ok: false, text: `“${file.name}” is ${formatFileSize(file.size)}. The limit is 20 MB.` });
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
      const text = error instanceof Error ? error.message : 'Something unexpected happened. Reload the page and try again.';
      setMessage({ ok: false, text: `We couldn’t add “${selectedFile.name}”. ${text}` });
      onUploadError?.(text);
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <div className="space-y-3">
      <div
        className={`relative border border-dashed rounded-xl p-6 sm:p-8 text-center transition-colors ${
          dragActive ? 'border-brand bg-brand-soft' : 'border-control'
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
            <label
              htmlFor="file-upload-input"
              className={buttonClass('primary', 'md', 'cursor-pointer')}
            >
              Choose a file
            </label>
            <p className="text-sm text-ink mt-3">or drop it here</p>
            <p className="text-[13px] text-muted mt-1">CSV, JSON, PDF, TXT or DOCX, up to 20 MB</p>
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
              <div className="space-y-2">
                <div className="w-full bg-line rounded-full h-2 overflow-hidden" role="progressbar" aria-label="Upload" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                  <div className="bg-brand h-2 rounded-full transition-[width] duration-200" style={{ width: `${progress}%` }} />
                </div>
                {/* The percentage is the real upload. How long reading takes isn't known, so no number for that. */}
                <p className="text-sm text-muted" role="status">
                  {progress < 100 ? `Uploading ${progress}%` : 'Uploaded. Now reading the file; a large one can take a minute.'}
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button variant="primary" loading={uploading} onClick={handleUpload}>
                {uploading ? 'Working…' : 'Upload and teach the bot'}
              </Button>
              {!uploading && (
                <label htmlFor="file-upload-input" className={buttonClass('secondary', 'md', 'cursor-pointer')}>
                  Change file
                </label>
              )}
            </div>
          </div>
        )}
      </div>

      {message && <Alert tone={message.ok ? 'ok' : 'danger'}>{message.text}</Alert>}
    </div>
  );
}
