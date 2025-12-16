import { Schedule } from './Schedule'

/**
 * sendScheduledMessageWithLogging - Detailed step-by-step logging
 * Q14: Step-by-step logging for debugging
 */
export async function sendScheduledMessageWithLogging(schedule: Schedule): Promise<{
  success: boolean
  steps: string[]
  error?: string
}> {
  const steps: string[] = []
  const startTime = Date.now()
  
  // Step 1: Validating schedule
  steps.push('[Step 1/5] Validating schedule...')
  console.log('[Step 1/5] Validating schedule...')
  console.log(`  Schedule ID: ${schedule?.id || 'undefined'}`)
  console.log(`  Recipient: ${schedule?.sendToJid || 'undefined'}`)
  
  if (!schedule) {
    const error = 'Schedule is null or undefined'
    steps.push(`[Step 1/5] FAILED: ${error}`)
    console.error(`[Step 1/5] FAILED: ${error}`)
    return { success: false, steps, error }
  }
  
  if (!schedule.sendToJid || schedule.sendToJid.trim().length === 0) {
    const error = 'No recipient specified'
    steps.push(`[Step 1/5] FAILED: ${error}`)
    console.error(`[Step 1/5] FAILED: ${error}`)
    return { success: false, steps, error }
  }
  
  if (schedule.status === 'sent') {
    const error = 'Schedule already sent'
    steps.push(`[Step 1/5] FAILED: ${error}`)
    console.error(`[Step 1/5] FAILED: ${error}`)
    return { success: false, steps, error }
  }
  
  if (!schedule.message || schedule.message.trim().length === 0) {
    const error = 'Message is empty'
    steps.push(`[Step 1/5] FAILED: ${error}`)
    console.error(`[Step 1/5] FAILED: ${error}`)
    return { success: false, steps, error }
  }
  
  steps.push('[Step 1/5] PASSED - Validation complete')
  console.log('[Step 1/5] PASSED')
  
  // Step 2: Preparing message
  steps.push('[Step 2/5] Preparing message...')
  console.log('[Step 2/5] Preparing message...')
  console.log(`  Message length: ${schedule.message.length} characters`)
  console.log(`  Has attachment: ${schedule.attachmentUrl ? 'Yes' : 'No'}`)
  await simulateDelay(50)
  steps.push('[Step 2/5] PASSED - Message prepared')
  console.log('[Step 2/5] PASSED')
  
  // Step 3: Connecting to WhatsApp API
  steps.push('[Step 3/5] Connecting to WhatsApp API...')
  console.log('[Step 3/5] Connecting to WhatsApp API...')
  await simulateDelay(100)
  steps.push('[Step 3/5] PASSED - Connected')
  console.log('[Step 3/5] PASSED')
  
  // Step 4: Sending message
  steps.push('[Step 4/5] Sending message...')
  console.log('[Step 4/5] Sending message...')
  console.log(`  To: ${schedule.sendToJid}`)
  console.log(`  Type: ${schedule.sendToType}`)
  console.log(`  Name: ${schedule.sendToName || 'N/A'}`)
  await simulateDelay(100)
  steps.push('[Step 4/5] COMPLETED - Message sent')
  console.log('[Step 4/5] COMPLETED')
  
  // Step 5: Finalizing
  const duration = Date.now() - startTime
  steps.push(`[Step 5/5] Finalizing...`)
  console.log('[Step 5/5] Finalizing...')
  
  // Update status
  schedule.status = 'sent'
  
  steps.push(`[Step 5/5] DONE - Total time: ${duration}ms`)
  console.log(`[Step 5/5] DONE`)
  console.log(`  Duration: ${duration}ms`)
  console.log(`  Final Status: ${schedule.status}`)
  
  return { success: true, steps }
}

/**
 * Helper function to simulate network delay
 */
async function simulateDelay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * sendBatchWithLogging - Send multiple schedules with detailed logging
 * Q15: testManyTargets equivalent
 */
export async function sendBatchWithLogging(schedules: Schedule[]): Promise<{
  total: number
  successful: number
  failed: number
  results: Array<{
    scheduleId: string
    success: boolean
    error?: string
  }>
}> {
  console.log('='.repeat(60))
  console.log(`BATCH SEND: Processing ${schedules.length} schedules`)
  console.log('='.repeat(60))
  
  const results: Array<{
    scheduleId: string
    success: boolean
    error?: string
  }> = []
  
  let successful = 0
  let failed = 0
  
  for (let i = 0; i < schedules.length; i++) {
    const schedule = schedules[i]
    console.log(`\n--- Schedule ${i + 1}/${schedules.length} ---`)
    
    const result = await sendScheduledMessageWithLogging(schedule)
    
    if (result.success) {
      successful++
      results.push({ scheduleId: schedule.id!, success: true })
    } else {
      failed++
      results.push({ scheduleId: schedule.id!, success: false, error: result.error })
    }
  }
  
  console.log('\n' + '='.repeat(60))
  console.log('BATCH COMPLETE')
  console.log(`  Total: ${schedules.length}`)
  console.log(`  Successful: ${successful}`)
  console.log(`  Failed: ${failed}`)
  console.log('='.repeat(60))
  
  return {
    total: schedules.length,
    successful,
    failed,
    results
  }
}

// Demo function
export async function demoScheduleSenderLogged(): Promise<void> {
  console.log('=== Schedule Sender with Logging Demo (Q14) ===\n')
  
  // Test single send with logging
  const schedule = new Schedule(
    'user@test.com',
    'Hello! This is a test message with detailed logging.',
    new Date(Date.now() + 3600000),
    'individual',
    '923001234567@s.whatsapp.net',
    'Test User'
  )
  schedule.id = 'schedule-logged-1'
  
  console.log('Sending single schedule with logging:\n')
  const result = await sendScheduledMessageWithLogging(schedule)
  
  console.log('\nResult Summary:')
  console.log(`  Success: ${result.success}`)
  console.log(`  Steps completed: ${result.steps.length}`)
  
  console.log('\n=== End Schedule Sender with Logging Demo ===')
}
