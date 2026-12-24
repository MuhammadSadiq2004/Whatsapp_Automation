/** How the bot talks and what it asks for. */
import { authFetch } from './auth'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export type BotStyle = 'friendly' | 'professional' | 'casual' | 'brief'

export interface BotSettings {
  style: BotStyle
  instructions: string | null
  ask_address: boolean
  notify_status: boolean
  available: boolean // false until the database has been updated for these settings
}

async function call(userUuid: string, init?: RequestInit): Promise<BotSettings> {
  const response = await authFetch(`${API_BASE_URL}/bot-settings/${encodeURIComponent(userUuid)}`, init)
  const data = await response.json().catch(() => null)
  if (!response.ok || !data?.success) throw new Error(data?.message || `Request failed (${response.status})`)
  return data.data
}

export const getBotSettings = (userUuid: string) => call(userUuid)

export const saveBotSettings = (userUuid: string, settings: Omit<BotSettings, 'available'>) =>
  call(userUuid, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings) })
