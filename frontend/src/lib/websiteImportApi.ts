/** Import products from the shop's own website. */
import { requestData } from './request'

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

const call = <T>(userUuid: string, method: string, body?: unknown, path = '') =>
  requestData<T>(`/website-import/${encodeURIComponent(userUuid)}${path}`, { method, body, timeout: method === 'POST' ? 120_000 : undefined, repeatable: true })

export const startWebsiteImport = (userUuid: string, url: string) => call<WebsiteImport>(userUuid, 'POST', { url })
export const getWebsiteImport = (userUuid: string) => call<WebsiteImport>(userUuid, 'GET')
export const cancelWebsiteImport = (userUuid: string) => call<void>(userUuid, 'DELETE')
export const saveWebsiteImport = (userUuid: string, input: { ids: number[]; stock: number; currency: string }) =>
  call<{ imported: number; updated: number; skipped: number }>(userUuid, 'POST', input, '/save')
