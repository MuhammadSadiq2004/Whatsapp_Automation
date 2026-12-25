/**
 * Alerts on this phone or computer: new orders and customers who need a person.
 * The browser gives us an address to send them to; public/sw.js shows them.
 */
import { useCallback, useEffect, useState } from 'react'
import { authFetch } from './auth'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'
/** Which account this browser gets alerts for: two people can share a computer */
const STORAGE_KEY = 'alerts-for'
const CHANGED = 'alerts-changed'

export type AlertStatus =
  | 'loading'
  | 'off'
  | 'on'
  /** The person said no in the browser; only they can change that, in its settings */
  | 'blocked'
  /** iPhone and iPad: only after adding Karoobaat to the Home Screen */
  | 'needs_home_screen'
  | 'unsupported'
  /** Our server isn't ready for alerts */
  | 'unavailable'

async function call<T>(user: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await authFetch(`${API_BASE_URL}/alerts/${encodeURIComponent(user)}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await response.json().catch(() => null)
  if (!response.ok || !json?.success) throw new Error(json?.message || `Request failed (${response.status})`)
  return json.data as T
}

const isApplePhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const toBytes = (base64url: string) => Uint8Array.from(atob(base64url.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration('/')
  return (await registration?.pushManager.getSubscription()) ?? null
}

const madeFor = (subscription: PushSubscription, key: Uint8Array) => {
  const used = new Uint8Array(subscription.options.applicationServerKey || new ArrayBuffer(0))
  return used.length === key.length && used.every((byte, i) => byte === key[i])
}

async function readStatus(user: string): Promise<{ status: AlertStatus; key: string | null }> {
  if (!isSupported()) return { status: isApplePhone() ? 'needs_home_screen' : 'unsupported', key: null }
  const { available, public_key: key } = await call<{ available: boolean; public_key: string | null }>(user)
  if (!available || !key) return { status: 'unavailable', key: null }
  if (Notification.permission === 'denied') return { status: 'blocked', key }
  const subscription = await currentSubscription()
  const on = !!subscription && Notification.permission === 'granted' && localStorage.getItem(STORAGE_KEY) === user && madeFor(subscription, toBytes(key))
  return { status: on ? 'on' : 'off', key }
}

/** Stop alerts on this device. Also used when logging out, so the next person here doesn't see them. */
export async function turnOffAlerts(user: string) {
  if (!isSupported()) return
  const subscription = await currentSubscription()
  if (subscription) {
    // Once the browser drops the address nothing can arrive, even if our server didn't hear about it
    await subscription.unsubscribe()
    if (localStorage.getItem(STORAGE_KEY) === user) await call(user, 'DELETE', { endpoint: subscription.endpoint }).catch(() => {})
  }
  localStorage.removeItem(STORAGE_KEY)
}

export function useAlerts(user: string) {
  const [status, setStatus] = useState<AlertStatus>('loading')
  const [key, setKey] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    if (!user) return
    const next = await readStatus(user).catch(() => ({ status: 'unavailable' as const, key: null }))
    setStatus(next.status)
    setKey(next.key)
  }, [user])

  useEffect(() => {
    refresh()
    window.addEventListener(CHANGED, refresh)
    return () => window.removeEventListener(CHANGED, refresh)
  }, [refresh])

  const run = async <T,>(work: () => Promise<T>) => {
    setBusy(true)
    try {
      return await work()
    } finally {
      setBusy(false)
      window.dispatchEvent(new Event(CHANGED))
    }
  }

  /** Ask the browser and sign up. Returns whether the first alert was sent, or null if the person said no. */
  const turnOn = () => run(async () => {
    if ((await Notification.requestPermission()) !== 'granted') return null
    await navigator.serviceWorker.register('/sw.js')
    const registration = await navigator.serviceWorker.ready
    const applicationServerKey = toBytes(key!)
    let subscription = await registration.pushManager.getSubscription()
    if (subscription && !madeFor(subscription, applicationServerKey)) {
      await subscription.unsubscribe()
      subscription = null
    }
    subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey }).catch(() => {
      throw new Error('Your browser couldn’t turn on alerts. Check that notifications are allowed on this device, or try Chrome.')
    })
    const { sent } = await call<{ sent: boolean }>(user, 'POST', subscription.toJSON())
    localStorage.setItem(STORAGE_KEY, user)
    return sent
  })

  const turnOff = () => run(() => turnOffAlerts(user))

  return { status, busy, turnOn, turnOff }
}
