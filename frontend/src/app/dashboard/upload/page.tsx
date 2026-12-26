'use client';

import { useCallback, useEffect, useState } from 'react';
import FileUploader from '@/components/FileUploader';
import { getUserEmail } from '@/lib/auth';
import { shortDate } from '@/lib/billingApi';
import { deleteDocument, getDocuments, type Document } from '@/lib/whatsappApi';
import { Book, Trash2 as Trash } from '@/components/Icons';
import { Alert, Badge, Button, EmptyState, ErrorAlert, Reveal, PageHeader, type Tone } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { TableSkeleton } from '@/components/ui/skeletons'
import { useConfirm } from '@/components/ui/feedback'

const formatFileSize = (bytes: number): string => {
  if (!bytes) return '–';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

const STATUS: Record<string, { label: string; tone: Tone }> = {
  completed: { label: 'In use', tone: 'ok' },
  processing: { label: 'Reading', tone: 'warn' },
  failed: { label: 'Couldn’t read', tone: 'danger' },
};

export default function KnowledgeBasePage() {
  const confirm = useConfirm();
  const [userUuid] = useState(() => getUserEmail());
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Problem | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    if (!userUuid) return;
    try {
      const response = await getDocuments(userUuid);
      setDocuments(response.data);
      setLoading(false);
      setError(null);
    } catch (err: any) {
      setError(problem(err, 'Couldn’t load your files', load));
    }
  }, [userUuid]);

  useEffect(() => {
    load();
  }, [load]);

  // A big file takes a while to read: show when it's done without a reload
  const reading = documents.some((d) => d.status === 'processing');
  useEffect(() => {
    if (!reading) return;
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [reading, load]);

  const remove = async (doc: Document) => {
    if (!(await confirm({ title: `Delete “${doc.file_name}”?`, description: 'The bot will stop using what it learned from this file.', confirmLabel: 'Delete file', danger: true }))) return;
    setDeleting(doc.id);
    try {
      await deleteDocument(userUuid, doc.id);
      setDocuments((list) => list.filter((d) => d.id !== doc.id));
    } catch (err: any) {
      setError(problem(err, 'Couldn’t delete the file'));
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-10">
      <PageHeader
        title="Knowledge base"
        description="The bot answers from these files. When something changes, delete the old file and upload the new one."
      />

      <div className="!mt-0 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section aria-label="Upload a file" className="min-w-0">
          {userUuid && <FileUploader userUuid={userUuid} onUploadSuccess={load} />}
        </section>

        <dl className="min-w-0 space-y-5 text-sm">
          <div>
            <dt className="text-ink font-medium">PDF, Word or text files</dt>
            <dd className="text-muted mt-0.5">FAQs, policies, opening hours. The bot uses them to answer questions.</dd>
          </div>
          <div>
            <dt className="text-ink font-medium">CSV or JSON product lists</dt>
            <dd className="text-muted mt-0.5">
              Also added to Products, so customers can order them. Include a name and price for each.
              <pre className="mt-2 text-xs bg-subtle text-ink p-3 rounded-lg overflow-x-auto" tabIndex={0}>{`name,price,stock,description
Classic Tee,1500,40,Cotton tee in sizes S to XL
Hoodie,3900,12,Fleece lined hoodie`}</pre>
            </dd>
          </div>
        </dl>
      </div>

      <section aria-labelledby="docs-title">
        <h2 id="docs-title" className="font-semibold text-ink mb-3">Your files{documents.length ? ` (${documents.length})` : ''}</h2>
        {error && <ErrorAlert problem={error} className="mb-3" onDismiss={() => setError(null)} />}

        <Reveal loading={loading} failed={!!error} skeleton={<TableSkeleton rows={3} columns={4} />}>
          {() => documents.length === 0 ? (
          <EmptyState icon={Book} title="No files yet" compact>
            Until you add some, the bot can only answer from your product list.
          </EmptyState>
        ) : (
          <div className="relative overflow-x-auto border-t border-line">
            <table className="w-full text-sm">
              <thead className="text-left text-[13px] text-muted border-b border-line">
                <tr>
                  <th className="pr-3 py-2.5 font-medium">File</th>
                  <th className="px-3 py-2.5 font-medium hidden sm:table-cell">Size</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 font-medium hidden sm:table-cell">Added</th>
                  <th className="px-3 py-2.5"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {documents.map((doc) => {
                  const status = STATUS[doc.status] || STATUS.failed;
                  return (
                    <tr key={doc.id}>
                      <td className="pr-3 py-3">
                        <span className="text-ink break-words">{doc.file_name}</span>
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-subtle text-muted text-xs uppercase">{doc.file_type}</span>
                        {status === STATUS.failed && <span className="block mt-0.5 text-[13px] text-muted">Delete it and try again. A scan is only a picture: use a file with text you can select.</span>}
                      </td>
                      <td className="px-3 py-3 text-muted whitespace-nowrap hidden sm:table-cell tabular-nums">{formatFileSize(doc.file_size)}</td>
                      <td className="px-3 py-3"><Badge tone={status.tone} dot>{status.label}</Badge></td>
                      <td className="px-3 py-3 text-muted whitespace-nowrap hidden sm:table-cell">{shortDate(doc.created_at)}</td>
                      <td className="px-3 py-3 text-right">
                        <Button size="icon-sm" variant="ghost" loading={deleting === doc.id} onClick={() => remove(doc)} aria-label={`Delete ${doc.file_name}`} className="hover:text-danger-ink">
                          {deleting !== doc.id && <Trash className="w-4 h-4" />}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        </Reveal>
      </section>
    </div>
  );
}
