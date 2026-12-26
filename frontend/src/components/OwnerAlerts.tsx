'use client'

import { useState } from 'react'
import { useAlerts, type AlertStatus } from '@/lib/alerts'
import { Alert, Button, Modal, Skeleton } from './ui'
import { useToast } from './ui/feedback'

const HIDDEN_KEY = 'alerts-prompt-hidden'

export type AlertsSwitch = ReturnType<typeof useAlertsSwitch>

export function useAlertsSwitch(user: string) {
  const toast = useToast()
  const alerts = useAlerts(user)

  const turnOn = async () => {
    try {
      const sent = await alerts.turnOn()
      if (sent === null) return
      if (sent) toast.success('Alerts are on', 'We sent you a first one, so you can see how it looks.')
      else toast.error('We couldn’t send the first alert', 'Turn alerts off and on again.')
    } catch (err: any) {
      toast.error('Couldn’t turn on alerts', err.message)
    }
  }

  const turnOff = async () => {
    try {
      await alerts.turnOff()
      toast.success('Alerts are off on this device')
    } catch (err: any) {
      toast.error('Couldn’t turn off alerts', err.message)
    }
  }

  return { ...alerts, turnOn, turnOff }
}

const EXPLAIN: Partial<Record<AlertStatus, { title: string; text: string }>> = {
  blocked: { title: 'Notifications are blocked', text: 'Allow them for this site in your browser’s settings, then open this again.' },
  needs_home_screen: { title: 'Add Karoobaat to your Home Screen first', text: 'In Safari, tap Share, then “Add to Home Screen”. Open Karoobaat from there and turn on alerts.' },
  unsupported: { title: 'This browser can’t show alerts', text: 'Try Chrome, Edge, Firefox or Safari.' },
  unavailable: { title: 'Alerts aren’t available right now', text: 'We couldn’t check them. Your internet may have dropped, or our server is busy. Close this and open it again in a minute.' },
}

/** Opened from the menu under the shop owner's name. */
export function AlertsDialog({ user, onClose }: { user: string; onClose: () => void }) {
  const { status, busy, turnOn, turnOff } = useAlertsSwitch(user)
  const problem = EXPLAIN[status]
  return (
    <Modal
      open
      onClose={onClose}
      title="Alerts on this device"
      description="A notification when a new order arrives or a customer needs a person, also while Karoobaat is closed."
      footer={
        <>
          <Button onClick={onClose}>Close</Button>
          {status === 'on' && <Button onClick={turnOn} disabled={busy}>Send a test</Button>}
          {status === 'on' && <Button variant="primary" onClick={turnOff} loading={busy}>Turn off</Button>}
          {status === 'off' && <Button variant="primary" onClick={turnOn} loading={busy}>Turn on alerts</Button>}
        </>
      }
    >
      <div className="space-y-3 text-sm">
        {status === 'loading' ? <Skeleton className="h-4 w-28" />
          : problem ? <Alert tone="warn" title={problem.title}>{problem.text}</Alert>
          : <p role="status" className="font-medium">{status === 'on' ? 'Alerts are on.' : 'Alerts are off.'}</p>}
        <p className="text-muted">Turn them on separately on each phone or computer. Logging out turns them off on that device.</p>
      </div>
    </Modal>
  )
}

/** A guess without asking the server, so the loading page can keep a place for the prompt */
export const mayShowPrompt = () =>
  localStorage.getItem(HIDDEN_KEY) !== '1' && (typeof Notification === 'undefined' || Notification.permission === 'default')

/**
 * On the dashboard home page until alerts are on or the owner says no.
 * The page checks the switch while it loads: checked in here, this would push the page down just after it appeared.
 */
export function AlertsPrompt({ alerts: { status, busy, turnOn } }: { alerts: AlertsSwitch }) {
  const [hidden, setHidden] = useState(() => localStorage.getItem(HIDDEN_KEY) === '1')

  if (hidden || (status !== 'off' && status !== 'needs_home_screen')) return null
  const hide = () => {
    localStorage.setItem(HIDDEN_KEY, '1')
    setHidden(true)
  }
  return (
    <section aria-labelledby="alerts" className="rounded-2xl bg-canvas p-5 sm:p-6 flex flex-wrap items-center gap-x-6 gap-y-4">
      <div className="flex-1 basis-64">
        <h2 id="alerts" className="font-semibold text-ink">Know when an order arrives</h2>
        <p className="mt-0.5 text-sm text-muted">
          {status === 'off' ? 'Get a notification here for new orders and customers who need you, also while Karoobaat is closed.' : EXPLAIN.needs_home_screen!.text}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {status === 'off' && <Button variant="primary" onClick={turnOn} loading={busy}>Turn on alerts</Button>}
        <Button variant="ghost" onClick={hide} disabled={busy}>Not now</Button>
      </div>
    </section>
  )
}
