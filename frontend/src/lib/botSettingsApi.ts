/** How the bot talks and what it asks for. */
import { requestData } from './request'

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

const path = (userUuid: string) => `/bot-settings/${encodeURIComponent(userUuid)}`

export const getBotSettings = (userUuid: string) => requestData<BotSettings>(path(userUuid))

/** Products with a photo: how many the bot can compare with a customer's picture, and how many it couldn't read */
export interface PhotoSearchStatus { total: number; ready: number; failed: number }

export const getPhotoSearchStatus = (userUuid: string) => requestData<PhotoSearchStatus>(`/products/${encodeURIComponent(userUuid)}/photo-search`)

export const saveBotSettings = (userUuid: string, settings: Partial<Omit<BotSettings, 'available'>>) =>
  requestData<BotSettings>(path(userUuid), { method: 'PUT', body: settings })
