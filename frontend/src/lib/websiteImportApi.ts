/** Import products from the shop's own website. */
import { authFetch } from './auth'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export interface WebsiteProduct {
  id: number
  name: string
  price: number
  currency: string | null
  image_url: string | null
  description: string | null
  available: boolean | null // null: the website doesn't say
  note: string | null // why this one needs a look before importing
}

export interface WebsiteImport {
  state: 'none' | 'reading' | 'ready' | 'saving' | 'failed'
  address?: string
  pages?: number
  found?: number
  error?: string
  // Once ready
  site?: string
  currency?: string | null
  partial?: boolean
  failed?: number
  unpriced?: number
  repeated?: number
  products?: WebsiteProduct[]
}

async function call<T>(userUuid: string, method: string, body?: unknown, path = ''): Promise<T> {
  const response = await authFetch(`${API_BASE_URL}/website-import/${encodeURIComponent(userUuid)}${path}`, {
    method,
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data?.success) throw new Error(data?.message || `Request failed (${response.status})`)
  return data.data
}

export const startWebsiteImport = (userUuid: string, url: string) => call<WebsiteImport>(userUuid, 'POST', { url })
export const getWebsiteImport = (userUuid: string) => call<WebsiteImport>(userUuid, 'GET')
export const cancelWebsiteImport = (userUuid: string) => call<void>(userUuid, 'DELETE')
export const saveWebsiteImport = (userUuid: string, input: { ids: number[]; stock: number; currency: string }) =>
  call<{ imported: number; updated: number; skipped: number }>(userUuid, 'POST', input, '/save')
