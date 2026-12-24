'use client';

import { useCallback, useEffect, useState } from 'react';
import FileUploader from '@/components/FileUploader';
import { getUserEmail } from '@/lib/auth';
import { deleteDocument, getDocuments, type Document } from '@/lib/whatsappApi';
import { Book, FileSpreadsheet, Loader, Trash2 as Trash } from '@/components/Icons';
import { useConfirm } from '@/components/ui/feedback'

const formatFileSize = (bytes: number): string => {
  if (!bytes) return '—';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

const STATUS: Record<string, { label: string; cls: string }> = {
  completed: { label: 'In use', cls: 'bg-ok-soft text-ok-ink' },
  processing: { label: 'Processing', cls: 'bg-warn-soft text-warn-ink' },
  failed: { label: 'Failed', cls: 'bg-danger-soft text-danger-ink' },
};

export default function KnowledgeBasePage() {
  const confirm = useConfirm();
  const [userUuid] = useState(() => getUserEmail());
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userUuid) return;
    try {
      const response = await getDocuments(userUuid);
      if (response.success) setDocuments(response.data);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [userUuid]);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (doc: Document) => {
    if (!(await confirm({ title: `Delete “${doc.file_name}”?`, description: 'The bot will stop using what it learned from this file.', confirmLabel: 'Delete file', danger: true }))) return;
    setDeleting(doc.id);
    try {
      await deleteDocument(userUuid, doc.id);
      setDocuments((list) => list.filter((d) => d.id !== doc.id));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink mb-1">Knowledge Base</h1>
        <p className="text-muted max-w-2xl">
          The bot answers customers from these files. Upload your FAQs, delivery and refund policies, and product details.
          When something changes, delete the old file and upload the new one.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <section className="lg:col-span-3 min-w-0 card p-5" aria-label="Upload a file">
          {userUuid && <FileUploader userUuid={userUuid} onUploadSuccess={load} />}
        </section>

        <section className="lg:col-span-2 min-w-0 card p-5 space-y-4 text-sm">
          <div className="flex gap-3">
            <Book className="w-5 h-5 text-brand-ink shrink-0 mt-0.5" />
            <div>
              <p className="text-ink font-medium">PDF, Word or text files</p>
              <p className="text-muted">FAQs, policies, opening hours. The bot quotes from them when customers ask.</p>
            </div>
          </div>
          <div className="flex gap-3">
            <FileSpreadsheet className="w-5 h-5 text-brand-ink shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-ink font-medium">CSV or JSON product lists</p>
              <p className="text-muted">Also added to Products, so customers can order them. Include a name and price for each.</p>
              <pre className="mt-2 text-xs bg-subtle text-ink p-2.5 rounded-lg overflow-x-auto">{`name,price,stock,description
Classic Tee,1500,40,Cotton tee in sizes S to XL
Hoodie,3900,12,Fleece lined hoodie`}</pre>
            </div>
          </div>
        </section>
      </div>

      <section className="card overflow-hidden" aria-labelledby="docs-title">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between">
          <h2 id="docs-title" className="text-lg font-bold text-ink">Your files{documents.length ? ` (${documents.length})` : ''}</h2>
        </div>

        {error && <p className="px-5 py-3 text-sm text-danger-ink bg-danger-soft">{error}</p>}

        {loading ? (
          <p className="px-5 py-8 text-muted flex items-center gap-2"><Loader className="w-4 h-4 animate-spin" /> Loading…</p>
        ) : documents.length === 0 ? (
          <p className="px-5 py-10 text-center text-muted text-sm">
            No files yet. Until you add some, the bot can only answer from your product list.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted bg-subtle">
                <tr>
                  <th className="px-5 py-2.5 font-medium">File</th>
                  <th className="px-5 py-2.5 font-medium">Size</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 font-medium">Added</th>
                  <th className="px-5 py-2.5"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {documents.map((doc) => {
                  const status = STATUS[doc.status] || STATUS.failed;
                  return (
                    <tr key={doc.id} className="hover:bg-line">
                      <td className="px-5 py-3">
                        <span className="text-ink break-words">{doc.file_name}</span>
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-subtle text-ink text-[11px] uppercase">{doc.file_type}</span>
                      </td>
                      <td className="px-5 py-3 text-muted whitespace-nowrap">{formatFileSize(doc.file_size)}</td>
                      <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded text-xs ${status.cls}`}>{status.label}</span></td>
                      <td className="px-5 py-3 text-muted whitespace-nowrap">{new Date(doc.created_at).toLocaleDateString()}</td>
                      <td className="px-5 py-3 text-right">
                        <button
                          onClick={() => remove(doc)}
                          disabled={deleting === doc.id}
                          aria-label={`Delete ${doc.file_name}`}
                          className="p-1.5 rounded text-muted hover:text-danger-ink hover:bg-danger-soft disabled:opacity-50"
                        >
                          {deleting === doc.id ? <Loader className="w-4 h-4 animate-spin" /> : <Trash className="w-4 h-4" />}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
