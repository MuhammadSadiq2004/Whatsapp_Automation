'use client'

/**
 * Toasts (short "Saved" / "Couldn't save" notes) and a styled confirm dialog
 * that replaces window.confirm. Wrap the app in <FeedbackProvider>, then:
 *   const toast = useToast();      toast.success('Saved')
 *   const confirm = useConfirm();  if (await confirm({ title: 'Delete?' })) ...
 */
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, CheckCircle, Info, X, XCircle } from '../Icons'
import { Button, Modal, cn } from './index'

type ToastTone = 'success' | 'error' | 'info'
interface ToastItem { id: number; tone: ToastTone; title: string; detail?: string }

interface ConfirmOptions {
  title: string
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** Red button for things that can't be undone */
  danger?: boolean
}

interface Ctx {
  toast: (tone: ToastTone, title: string, detail?: string) => void
  confirm: (options: ConfirmOptions) => Promise<boolean>
}

const FeedbackContext = createContext<Ctx | null>(null)

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [dialog, setDialog] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null)
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const toast = useCallback((tone: ToastTone, title: string, detail?: string) => {
    const id = nextId.current++
    setToasts((list) => [...list.slice(-3), { id, tone, title, detail }])
    setTimeout(() => dismiss(id), tone === 'error' ? 7000 : 3500)
  }, [dismiss])

  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => setDialog({ ...options, resolve })), [])

  const close = (ok: boolean) => {
    dialog?.resolve(ok)
    setDialog(null)
  }

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm])

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      <Modal
        open={!!dialog}
        onClose={() => close(false)}
        size="sm"
        title={
          <span className="flex items-center gap-2.5">
            {dialog?.danger && (
              <span className="w-8 h-8 rounded-full bg-danger-soft text-danger-ink flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </span>
            )}
            {dialog?.title}
          </span>
        }
        description={dialog?.description}
        footer={
          <>
            <Button onClick={() => close(false)} autoFocus={!!dialog?.danger}>{dialog?.cancelLabel || 'Cancel'}</Button>
            <Button variant={dialog?.danger ? 'danger' : 'primary'} onClick={() => close(true)} autoFocus={!dialog?.danger}>
              {dialog?.confirmLabel || 'Confirm'}
            </Button>
          </>
        }
      />

      {typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed z-[70] bottom-4 right-4 left-4 sm:left-auto sm:w-96 flex flex-col gap-2 pointer-events-none" aria-live="polite">
            {toasts.map((t) => {
              const Icon = t.tone === 'success' ? CheckCircle : t.tone === 'error' ? XCircle : Info
              return (
                <div key={t.id} className="pointer-events-auto card shadow-pop p-3.5 flex gap-3 animate-in" role={t.tone === 'error' ? 'alert' : 'status'}>
                  <Icon className={cn('w-5 h-5 shrink-0', t.tone === 'success' ? 'text-ok-ink' : t.tone === 'error' ? 'text-danger-ink' : 'text-info-ink')} />
                  <div className="flex-1 min-w-0 text-sm">
                    <p className="font-medium text-ink">{t.title}</p>
                    {t.detail && <p className="text-muted mt-0.5 break-words">{t.detail}</p>}
                  </div>
                  <button onClick={() => dismiss(t.id)} className="text-faint hover:text-ink -m-1.5 p-1.5 h-fit rounded" aria-label="Dismiss">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )
            })}
          </div>,
          document.body
        )}
    </FeedbackContext.Provider>
  )
}

const fallback: Ctx = {
  toast: (_tone, title, detail) => console.info(title, detail || ''),
  confirm: async (o) => window.confirm(o.title),
}

export function useToast() {
  const { toast } = useContext(FeedbackContext) || fallback
  return useMemo(() => ({
    success: (title: string, detail?: string) => toast('success', title, detail),
    error: (title: string, detail?: string) => toast('error', title, detail),
    info: (title: string, detail?: string) => toast('info', title, detail),
  }), [toast])
}

export function useConfirm() {
  return (useContext(FeedbackContext) || fallback).confirm
}
