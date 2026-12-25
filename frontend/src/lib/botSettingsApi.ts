/** How the bot talks and what it asks for. */
import { authFetch } from './auth'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export type BotStyle = 'friendly' | 'professional' | 'casual' | 'brief' | 'custom'

/** A style the brand wrote itself */
export interface SavedStyle { id: string; name: string; text: string }

/** How the bot uses the product list, set on the Products page */
export interface ProductSettings {
  track_stock: boolean
  send_photos: boolean
  suggest_products: boolean
  match_photos: boolean
}

export interface BotSettings extends ProductSettings {
  style: BotStyle
  custom_style_id: string | null // which saved style is in use, when style is 'custom'
  saved_styles: SavedStyle[]
  instructions: string | null
  ask_address: boolean
  notify_status: boolean
  remind_unconfirmed: boolean
  ask_payment: boolean
  payment_details: string | null
  allow_cod: boolean
  available: boolean // false until the database has been updated for these settings
}

async function call(userUuid: string, init?: RequestInit): Promise<BotSettings> {
  const response = await authFetch(`${API_BASE_URL}/bot-settings/${encodeURIComponent(userUuid)}`, init)
  const data = await response.json().catch(() => null)
  if (!response.ok || !data?.success) throw new Error(data?.message || `Request failed (${response.status})`)
  return data.data
}

export const getBotSettings = (userUuid: string) => call(userUuid)

/** Products with a photo: how many the bot can compare with a customer's picture, and how many it couldn't read */
export interface PhotoSearchStatus { total: number; ready: number; failed: number }

export async function getPhotoSearchStatus(userUuid: string): Promise<PhotoSearchStatus> {
  const response = await authFetch(`${API_BASE_URL}/products/${encodeURIComponent(userUuid)}/photo-search`)
  const data = await response.json().catch(() => null)
  if (!response.ok || !data?.success) throw new Error(data?.message || `Request failed (${response.status})`)
  return data.data
}

export const saveBotSettings = (userUuid: string, settings: Partial<Omit<BotSettings, 'available'>>) =>
  call(userUuid, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings) })
