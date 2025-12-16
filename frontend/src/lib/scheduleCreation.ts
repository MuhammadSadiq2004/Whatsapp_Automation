import { Schedule, ScheduleStorage } from './Schedule'

/**
 * Split createSchedule into smaller functions (SRP)
 * Q17: Demonstrates function decomposition for better code organization
 */

// Type for form data input
export interface ScheduleFormData {
  message: string
  sendTime: string // ISO string from form input
  sendToType: 'group' | 'individual'
  sendToJid: string
  sendToName?: string
  attachmentUrl?: string
}

// Type for parsed data
export interface ParsedScheduleData {
  message: string
  sendTime: Date
  sendToType: 'group' | 'individual'
  sendToJid: string
  sendToName?: string
  attachmentUrl?: string
}

/**
 * Step 1: Parse form data
 * Converts raw form input to typed data
 */
export function parseScheduleFormData(formData: ScheduleFormData): ParsedScheduleData {
  console.log('[parseScheduleFormData] Parsing form data...')
  
  const parsed: ParsedScheduleData = {
    message: formData.message.trim(),
    sendTime: new Date(formData.sendTime),
    sendToType: formData.sendToType,
    sendToJid: formData.sendToJid.trim(),
    sendToName: formData.sendToName?.trim(),
    attachmentUrl: formData.attachmentUrl?.trim()
  }
  
  console.log('[parseScheduleFormData] Parsed:', {
    messageLength: parsed.message.length,
    sendTime: parsed.sendTime.toISOString(),
    sendToType: parsed.sendToType,
    hasAttachment: !!parsed.attachmentUrl
  })
  
  return parsed
}

/**
 * Step 2: Validate parsed data
 * Returns validation result with any errors
 */
export function validateScheduleForm(data: ParsedScheduleData): {
  isValid: boolean
  errors: string[]
} {
  console.log('[validateScheduleForm] Validating...')
  const errors: string[] = []

  // Check message
  if (!data.message || data.message.length === 0) {
    errors.push('Message is required')
  } else if (data.message.length > 4096) {
    errors.push('Message exceeds maximum length of 4096 characters')
  }

  // Check recipient
  if (!data.sendToJid || data.sendToJid.length === 0) {
    errors.push('Recipient is required')
  }

  // Check send time
  if (!data.sendTime || isNaN(data.sendTime.getTime())) {
    errors.push('Valid send time is required')
  } else if (data.sendTime <= new Date()) {
    errors.push('Send time must be in the future')
  }

  // Check send type
  if (!['group', 'individual'].includes(data.sendToType)) {
    errors.push('Send type must be "group" or "individual"')
  }

  const result = {
    isValid: errors.length === 0,
    errors
  }

  console.log('[validateScheduleForm] Result:', result)
  return result
}

/**
 * Step 3: Create Schedule object
 * Creates the Schedule instance from validated data
 */
export function buildSchedule(userEmail: string, data: ParsedScheduleData): Schedule {
  console.log('[buildSchedule] Creating schedule object...')
  
  const schedule = new Schedule(
    userEmail,
    data.message,
    data.sendTime,
    data.sendToType,
    data.sendToJid,
    data.sendToName,
    data.attachmentUrl
  )
  
  console.log('[buildSchedule] Created schedule with status:', schedule.status)
  return schedule
}

/**
 * Step 4: Save to storage
 * Persists the schedule
 */
export function saveSchedule(storage: ScheduleStorage, schedule: Schedule): Schedule {
  console.log('[saveSchedule] Saving to storage...')
  storage.save(schedule)
  console.log('[saveSchedule] Saved with ID:', schedule.id)
  return schedule
}

/**
 * Step 5: Send confirmation
 * Returns confirmation message
 */
export async function sendConfirmation(schedule: Schedule, userEmail: string): Promise<string> {
  console.log('[sendConfirmation] Generating confirmation...')
  
  const formattedTime = schedule.sendTime.toLocaleString()
  const confirmationMessage = `✅ Message scheduled successfully!
  
📅 Scheduled for: ${formattedTime}
📱 Recipient: ${schedule.sendToName || schedule.sendToJid}
📝 Message preview: ${schedule.message.substring(0, 50)}...
🆔 Schedule ID: ${schedule.id}`

  console.log('[sendConfirmation] Confirmation ready')
  return confirmationMessage
}

/**
 * Main orchestrator function
 * Combines all steps into a single workflow
 */
export async function createScheduleFlow(
  userEmail: string,
  formData: ScheduleFormData,
  storage: ScheduleStorage
): Promise<{
  success: boolean
  schedule?: Schedule
  errors?: string[]
  confirmation?: string
}> {
  console.log('========================================')
  console.log('[createScheduleFlow] Starting schedule creation flow')
  console.log('========================================')

  // Step 1: Parse form data
  const parsedData = parseScheduleFormData(formData)

  // Step 2: Validate
  const validation = validateScheduleForm(parsedData)
  if (!validation.isValid) {
    console.log('[createScheduleFlow] Validation failed:', validation.errors)
    return {
      success: false,
      errors: validation.errors
    }
  }

  // Step 3: Build schedule
  const schedule = buildSchedule(userEmail, parsedData)

  // Step 4: Save to storage
  saveSchedule(storage, schedule)

  // Step 5: Send confirmation
  const confirmation = await sendConfirmation(schedule, userEmail)

  console.log('========================================')
  console.log('[createScheduleFlow] Flow completed successfully')
  console.log('========================================')

  return {
    success: true,
    schedule,
    confirmation
  }
}

// Demo function
export async function demoScheduleCreation(): Promise<void> {
  console.log('=== Schedule Creation Demo (Q17) ===\n')
  console.log('Demonstrating split functions (SRP)\n')
  
  const storage = new ScheduleStorage()
  
  // Test successful creation
  console.log('--- Test 1: Successful Creation ---')
  const result = await createScheduleFlow(
    'demo@test.com',
    {
      message: 'Hello! This is a scheduled message.',
      sendTime: new Date(Date.now() + 3600000).toISOString(), // 1 hour from now
      sendToType: 'individual',
      sendToJid: '923001234567@s.whatsapp.net',
      sendToName: 'Test User'
    },
    storage
  )
  
  if (result.success) {
    console.log('\n✓ Success!')
    console.log(result.confirmation)
  }
  
  // Test validation failure
  console.log('\n--- Test 2: Validation Failure ---')
  const failedResult = await createScheduleFlow(
    'demo@test.com',
    {
      message: '', // Empty message - will fail
      sendTime: new Date(Date.now() - 3600000).toISOString(), // Past time - will fail
      sendToType: 'individual',
      sendToJid: ''  // Empty recipient - will fail
    },
    storage
  )
  
  if (!failedResult.success) {
    console.log('\n✓ Correctly rejected with errors:')
    failedResult.errors?.forEach(e => console.log(`  - ${e}`))
  }
  
  // Show storage state
  console.log('\n--- Storage State ---')
  console.log(`Total schedules in storage: ${storage.findAll().length}`)
  
  console.log('\n=== End Schedule Creation Demo ===')
}
