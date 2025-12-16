/**
 * Q19: WhatsApp Number Validation
 */

/**
 * isValidWhatsappNumber - Validates WhatsApp phone numbers (Q19)
 */
export function isValidWhatsappNumber(number: string): boolean {
  if (!number) return false
  if (typeof number !== 'string') return false
  
  const cleaned = number.trim()
  if (cleaned.length === 0) return false
  
  const normalized = cleaned.replace(/[\s\-\(\)\.]/g, '')
  if (/[a-zA-Z]/.test(normalized)) return false
  
  const digitsOnly = normalized.replace(/\D/g, '')
  if (digitsOnly.length < 10 || digitsOnly.length > 15) return false
  
  return /^\+?[1-9]\d{9,14}$/.test(normalized)
}

/**
 * isValidPakistaniNumber - Validates Pakistani WhatsApp numbers
 */
export function isValidPakistaniNumber(number: string): boolean {
  if (!isValidWhatsappNumber(number)) return false
  
  const normalized = number.replace(/[\s\-\(\)\.+]/g, '')
  
  if (normalized.startsWith('92') && normalized.length === 12) return true
  if (normalized.startsWith('0') && normalized.length === 11) return true
  
  return false
}

/**
 * formatWhatsappNumber - Formats number for WhatsApp API
 */
export function formatWhatsappNumber(number: string): string {
  if (!number) return ''
  
  let digits = number.replace(/\D/g, '')
  
  if (digits.startsWith('0') && digits.length === 11) {
    digits = '92' + digits.substring(1)
  }
  
  return digits
}

/**
 * toWhatsappJid - Converts phone number to WhatsApp JID
 */
export function toWhatsappJid(number: string): string {
  const formatted = formatWhatsappNumber(number)
  return `${formatted}@s.whatsapp.net`
}
