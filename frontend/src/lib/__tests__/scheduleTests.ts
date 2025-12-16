import { Schedule, ScheduleStorage } from '../Schedule'
import { sendScheduledMessage, validateScheduleForSending } from '../scheduleSender'
import { sendBatchWithLogging } from '../scheduleSenderLogged'
import { getUpcomingSchedules } from '../scheduleFilter'
import { markScheduleSent } from '../scheduleMutation'
import { createSchedule } from '../scheduleValidation'

/**
 * testManySchedules - Tests with bulk scenario (Q15)
 * Note: Our system sends to single recipient per schedule,
 * so we test creating and processing many schedules instead
 */
export function testManySchedules(): void {
  console.log('='.repeat(60))
  console.log('TEST: Many Schedules (60 schedules) - Q15')
  console.log('='.repeat(60))

  const schedules: Schedule[] = []
  
  // Create 60 schedules with different recipients
  console.log('\nCreating 60 schedules...')
  for (let i = 0; i < 60; i++) {
    const schedule = new Schedule(
      'test@test.com',
      `Test message ${i + 1}`,
      new Date(Date.now() + 3600000),
      'individual',
      `92300${1000000 + i}@s.whatsapp.net`,
      `User ${i + 1}`
    )
    schedule.id = `test-schedule-${i}`
    schedules.push(schedule)
  }

  console.log(`✓ Created ${schedules.length} schedules`)

  // Test sending all schedules
  let successCount = 0
  let failCount = 0

  console.log('\nSending all schedules...')
  for (const schedule of schedules) {
    try {
      sendScheduledMessage(schedule)
      successCount++
    } catch (error) {
      failCount++
      console.error(`Failed schedule ${schedule.id}:`, (error as Error).message)
    }
  }

  console.log(`\n${'='.repeat(40)}`)
  console.log('RESULTS:')
  console.log(`  Total: ${schedules.length}`)
  console.log(`  Successful: ${successCount}`)
  console.log(`  Failed: ${failCount}`)
  console.log(`  Success Rate: ${((successCount / schedules.length) * 100).toFixed(1)}%`)
  console.log('='.repeat(60))
}

/**
 * testManySchedulesWithErrors - Tests with some intentional errors
 */
export function testManySchedulesWithErrors(): void {
  console.log('='.repeat(60))
  console.log('TEST: Many Schedules with Mixed Results')
  console.log('='.repeat(60))

  const schedules: Schedule[] = []
  
  // Create 20 valid schedules
  for (let i = 0; i < 20; i++) {
    const schedule = new Schedule(
      'test@test.com',
      `Valid message ${i + 1}`,
      new Date(Date.now() + 3600000),
      'individual',
      `92300${1000000 + i}@s.whatsapp.net`
    )
    schedule.id = `valid-${i}`
    schedules.push(schedule)
  }

  // Create 5 schedules with empty recipient (will fail)
  for (let i = 0; i < 5; i++) {
    const schedule = new Schedule(
      'test@test.com',
      `No recipient message ${i + 1}`,
      new Date(Date.now() + 3600000),
      'individual',
      '' // Empty recipient - will fail
    )
    schedule.id = `no-recipient-${i}`
    schedules.push(schedule)
  }

  // Create 5 schedules with empty message (will fail)
  for (let i = 0; i < 5; i++) {
    const schedule = new Schedule(
      'test@test.com',
      '', // Empty message - will fail
      new Date(Date.now() + 3600000),
      'individual',
      `92300${2000000 + i}@s.whatsapp.net`
    )
    schedule.id = `no-message-${i}`
    schedules.push(schedule)
  }

  console.log(`Created ${schedules.length} schedules (20 valid, 10 with errors)`)

  let successCount = 0
  let failCount = 0
  const errors: string[] = []

  for (const schedule of schedules) {
    try {
      sendScheduledMessage(schedule)
      successCount++
    } catch (error) {
      failCount++
      errors.push(`${schedule.id}: ${(error as Error).message}`)
    }
  }

  console.log(`\n${'='.repeat(40)}`)
  console.log('RESULTS:')
  console.log(`  Successful: ${successCount} (expected: 20)`)
  console.log(`  Failed: ${failCount} (expected: 10)`)
  
  if (errors.length > 0) {
    console.log('\nErrors encountered:')
    errors.forEach(e => console.log(`  - ${e}`))
  }
  console.log('='.repeat(60))
}

/**
 * testScheduleLifecycle - Tests complete lifecycle of a schedule
 */
export function testScheduleLifecycle(): void {
  console.log('='.repeat(60))
  console.log('TEST: Schedule Lifecycle')
  console.log('='.repeat(60))

  const storage = new ScheduleStorage()

  // Step 1: Create schedule with validation
  console.log('\n[Step 1] Creating schedule with validation...')
  const schedule = createSchedule(
    'lifecycle@test.com',
    'Lifecycle test message',
    new Date(Date.now() + 3600000),
    'individual',
    '923001234567@s.whatsapp.net',
    'Test User',
    undefined,
    storage
  )
  console.log(`✓ Created schedule: ${schedule.id}`)
  console.log(`✓ Status: ${schedule.status}`)

  // Step 2: Verify in storage
  console.log('\n[Step 2] Verifying in storage...')
  const found = storage.findById(schedule.id!)
  console.log(`✓ Found in storage: ${found?.id}`)

  // Step 3: Filter upcoming
  console.log('\n[Step 3] Filtering upcoming schedules...')
  const upcoming = getUpcomingSchedules(storage.findAll(), new Date())
  console.log(`✓ Upcoming schedules: ${upcoming.length}`)

  // Step 4: Send the schedule
  console.log('\n[Step 4] Sending schedule...')
  sendScheduledMessage(schedule)
  console.log(`✓ Sent! New status: ${schedule.status}`)

  // Step 5: Mark as sent (immutable)
  console.log('\n[Step 5] Testing immutable mutation...')
  const pendingSchedule = new Schedule(
    'test@test.com',
    'Test',
    new Date(Date.now() + 3600000),
    'individual',
    '123@s.whatsapp.net'
  )
  const sentSchedule = markScheduleSent(pendingSchedule)
  console.log(`✓ Original status: ${pendingSchedule.status}`)
  console.log(`✓ New object status: ${sentSchedule.status}`)
  console.log(`✓ Different objects: ${pendingSchedule !== sentSchedule}`)

  console.log('\n' + '='.repeat(60))
  console.log('LIFECYCLE TEST COMPLETE')
  console.log('='.repeat(60))
}

/**
 * testValidation - Tests all validation scenarios
 */
export function testValidation(): void {
  console.log('='.repeat(60))
  console.log('TEST: Schedule Validation')
  console.log('='.repeat(60))

  const testCases = [
    {
      name: 'Valid schedule',
      schedule: new Schedule('test@test.com', 'Hello', new Date(Date.now() + 3600000), 'individual', '123@s.whatsapp.net'),
      shouldPass: true
    },
    {
      name: 'Empty message',
      schedule: new Schedule('test@test.com', '', new Date(Date.now() + 3600000), 'individual', '123@s.whatsapp.net'),
      shouldPass: false
    },
    {
      name: 'Empty recipient',
      schedule: new Schedule('test@test.com', 'Hello', new Date(Date.now() + 3600000), 'individual', ''),
      shouldPass: false
    },
    {
      name: 'Already sent',
      schedule: (() => {
        const s = new Schedule('test@test.com', 'Hello', new Date(Date.now() + 3600000), 'individual', '123@s.whatsapp.net')
        s.status = 'sent'
        return s
      })(),
      shouldPass: false
    }
  ]

  let passed = 0
  let failed = 0

  for (const test of testCases) {
    test.schedule.id = `test-${test.name.replace(/\s/g, '-')}`
    const result = validateScheduleForSending(test.schedule)
    const actualPass = result.isValid
    const testPassed = actualPass === test.shouldPass

    if (testPassed) {
      passed++
      console.log(`✓ ${test.name}: ${actualPass ? 'VALID' : 'INVALID'} (expected)`)
    } else {
      failed++
      console.log(`✗ ${test.name}: ${actualPass ? 'VALID' : 'INVALID'} (unexpected!)`)
    }

    if (result.errors.length > 0) {
      result.errors.forEach(e => console.log(`    Error: ${e}`))
    }
  }

  console.log(`\n${'='.repeat(40)}`)
  console.log(`VALIDATION TESTS: ${passed} passed, ${failed} failed`)
  console.log('='.repeat(60))
}

/**
 * Run all schedule tests
 */
export function runAllScheduleTests(): void {
  console.log('\n')
  console.log('#'.repeat(70))
  console.log('# RUNNING ALL SCHEDULE TESTS')
  console.log('#'.repeat(70))
  
  testValidation()
  console.log('\n')
  testScheduleLifecycle()
  console.log('\n')
  testManySchedules()
  console.log('\n')
  testManySchedulesWithErrors()
  
  console.log('\n')
  console.log('#'.repeat(70))
  console.log('# ALL SCHEDULE TESTS COMPLETE')
  console.log('#'.repeat(70))
}

// Export for use in demo page
export {
  testManySchedules as testBulkSchedules
}
