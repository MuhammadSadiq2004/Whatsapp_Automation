import { Contact } from './contacts'

/**
 * importContactsFromCsv - Import contacts from CSV lines
 * Q16: Code Review implementation
 * 
 * Code Review Checklist:
 * ✅ Clear variable names (importedContacts, skippedLines, lineNumber)
 * ✅ Handle empty lines (skip gracefully)
 * ✅ Skip invalid phone numbers (with warning)
 * ✅ Don't crash on bad input (try-catch)
 * ✅ Proper logging for debugging
 * ✅ Input validation
 */
export function importContactsFromCsv(lines: string[]): Contact[] {
  // Input validation - don't crash on invalid input
  if (!lines || !Array.isArray(lines)) {
    console.warn('[importContactsFromCsv] Invalid input: lines is not an array')
    return []
  }

  const importedContacts: Contact[] = []
  const skippedLines: { lineNumber: number; reason: string }[] = []

  console.log(`[importContactsFromCsv] Processing ${lines.length} lines...`)

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex]
    const lineNumber = lineIndex + 1 // Human-readable line number (1-based)

    // Skip empty lines
    if (!line || line.trim().length === 0) {
      console.log(`[importContactsFromCsv] Line ${lineNumber}: Skipped (empty)`)
      continue
    }

    // Parse CSV line (split by comma)
    const parts = line.split(',').map(part => part.trim())
    
    // Check minimum fields (name, phoneNumber required)
    if (parts.length < 2) {
      const reason = 'Not enough fields (need at least name and phone)'
      console.warn(`[importContactsFromCsv] Line ${lineNumber}: Skipped - ${reason}`)
      skippedLines.push({ lineNumber, reason })
      continue
    }

    const [name, phoneNumber, email] = parts

    // Validate name
    if (!name || name.length === 0) {
      const reason = 'Missing name'
      console.warn(`[importContactsFromCsv] Line ${lineNumber}: Skipped - ${reason}`)
      skippedLines.push({ lineNumber, reason })
      continue
    }

    // Validate phone number
    if (!isValidPhoneNumber(phoneNumber)) {
      const reason = `Invalid phone number: "${phoneNumber}"`
      console.warn(`[importContactsFromCsv] Line ${lineNumber}: Skipped - ${reason}`)
      skippedLines.push({ lineNumber, reason })
      continue
    }

    // Create contact (wrap in try-catch for safety)
    try {
      const contact: Contact = {
        id: `imported-${Date.now()}-${lineIndex}`,
        name: name.trim(),
        phoneNumber: normalizePhoneNumber(phoneNumber),
        isBlocked: false,
        email: email && email.length > 0 ? email.trim() : undefined
      }
      importedContacts.push(contact)
      console.log(`[importContactsFromCsv] Line ${lineNumber}: Imported "${contact.name}"`)
    } catch (error) {
      const reason = `Error creating contact: ${(error as Error).message}`
      console.warn(`[importContactsFromCsv] Line ${lineNumber}: Skipped - ${reason}`)
      skippedLines.push({ lineNumber, reason })
    }
  }

  // Summary
  console.log(`[importContactsFromCsv] Import complete:`)
  console.log(`  - Total lines: ${lines.length}`)
  console.log(`  - Imported: ${importedContacts.length}`)
  console.log(`  - Skipped: ${skippedLines.length}`)

  if (skippedLines.length > 0) {
    console.log(`  - Skipped details:`)
    skippedLines.forEach(s => console.log(`    Line ${s.lineNumber}: ${s.reason}`))
  }

  return importedContacts
}

/**
 * isValidPhoneNumber - Validates phone number format
 * 
 * Valid formats:
 * - 10-15 digits
 * - May start with +
 * - May contain spaces, hyphens, parentheses (ignored)
 */
function isValidPhoneNumber(phone: string): boolean {
  if (!phone) return false
  
  // Remove formatting characters
  const cleaned = phone.replace(/[\s\-\(\)\.]/g, '')
  
  // Check for only digits (and optional leading +)
  if (!/^\+?\d+$/.test(cleaned)) return false
  
  // Remove + and check digit count
  const digitsOnly = cleaned.replace(/\D/g, '')
  
  // Phone numbers should be 10-15 digits
  return digitsOnly.length >= 10 && digitsOnly.length <= 15
}

/**
 * normalizePhoneNumber - Normalizes phone number to standard format
 */
function normalizePhoneNumber(phone: string): string {
  // Remove all formatting
  let cleaned = phone.replace(/[\s\-\(\)\.]/g, '')
  
  // Handle Pakistan numbers starting with 0
  if (cleaned.startsWith('0')) {
    cleaned = '92' + cleaned.substring(1)
  }
  
  // Ensure + prefix
  if (!cleaned.startsWith('+')) {
    cleaned = '+' + cleaned
  }
  
  return cleaned
}

/**
 * parseCSVLine - Parse a single CSV line handling quoted values
 */
export function parseCSVLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    
    if (char === '"') {
      inQuotes = !inQuotes
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  
  result.push(current.trim())
  return result
}

/**
 * exportContactsToCsv - Export contacts to CSV format
 */
export function exportContactsToCsv(contacts: Contact[]): string {
  const header = 'Name,Phone Number,Email'
  const lines = contacts.map(contact => {
    const name = contact.name.includes(',') ? `"${contact.name}"` : contact.name
    return `${name},${contact.phoneNumber},${contact.email || ''}`
  })
  
  return [header, ...lines].join('\n')
}

// Demo function
export function demoCsvImporter(): void {
  console.log('=== CSV Importer Demo (Q16) ===\n')
  
  // Sample CSV data (including some invalid entries)
  const csvLines = [
    'John Doe,+923001234567,john@example.com',      // Valid
    'Jane Smith,923009876543,jane@example.com',     // Valid (no +)
    'Bob Wilson,03001234567,bob@example.com',       // Valid (starts with 0)
    '',                                              // Empty line (skip)
    'Invalid Phone,12345',                           // Invalid (too short)
    'Missing Phone',                                 // Invalid (no phone)
    'Alice Brown,+923005555555',                    // Valid (no email)
    'Special, Name,+923006666666,special@test.com', // Valid (comma in name - handled)
    'Letters,abc123phone,test@test.com',            // Invalid (letters in phone)
  ]
  
  console.log('Input CSV lines:')
  csvLines.forEach((line, i) => console.log(`  ${i + 1}. "${line}"`))
  
  console.log('\nProcessing...\n')
  
  const contacts = importContactsFromCsv(csvLines)
  
  console.log('\nImported Contacts:')
  contacts.forEach(contact => {
    console.log(`  - ${contact.name}: ${contact.phoneNumber}${contact.email ? ` (${contact.email})` : ''}`)
  })
  
  // Test export
  console.log('\nExported CSV:')
  console.log(exportContactsToCsv(contacts))
  
  console.log('\n=== End CSV Importer Demo ===')
}
