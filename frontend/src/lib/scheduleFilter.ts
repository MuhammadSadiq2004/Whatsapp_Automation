import { Schedule } from './Schedule'

/**
 * getUpcomingSchedules - Returns only schedules whose sendTime is in the future
 * (Maps to exam's getUpcomingCampaigns)
 * 
 * Expected behavior:
 * - Takes an array of schedules and current time
 * - Returns NEW array with only future schedules
 * - Does NOT modify original array
 * 
 * @param schedules - Array of schedules to filter
 * @param now - Current date/time to compare against
 * @returns New array containing only schedules with sendTime > now
 */
export function getUpcomingSchedules(schedules: Schedule[], now: Date): Schedule[] {
  // Input validation
  if (!Array.isArray(schedules)) {
    throw new Error('schedules must be an array')
  }

  if (!(now instanceof Date) || isNaN(now.getTime())) {
    throw new Error('now must be a valid Date object')
  }

  // Filter schedules where sendTime is in the future
  return schedules.filter(schedule => {
    // Validate schedule has a valid sendTime
    if (!schedule.sendTime || !(schedule.sendTime instanceof Date)) {
      console.warn('Schedule has invalid sendTime, skipping:', schedule.id)
      return false
    }

    if (isNaN(schedule.sendTime.getTime())) {
      console.warn('Schedule has invalid Date, skipping:', schedule.id)
      return false
    }

    // Return true if sendTime is in the future
    return schedule.sendTime > now
  })
}

/**
 * getPendingSchedules - Returns schedules that are pending and upcoming
 */
export function getPendingSchedules(schedules: Schedule[], now: Date): Schedule[] {
  return getUpcomingSchedules(schedules, now)
    .filter(schedule => schedule.status === 'pending')
}

/**
 * getPastSchedules - Returns schedules whose sendTime has passed
 */
export function getPastSchedules(schedules: Schedule[], now: Date): Schedule[] {
  if (!Array.isArray(schedules)) {
    throw new Error('schedules must be an array')
  }

  if (!(now instanceof Date) || isNaN(now.getTime())) {
    throw new Error('now must be a valid Date object')
  }

  return schedules.filter(schedule => {
    if (!schedule.sendTime || !(schedule.sendTime instanceof Date)) {
      return false
    }
    return schedule.sendTime <= now
  })
}

/**
 * filterSchedulesByStatus - Filter schedules by status
 */
export function filterSchedulesByStatus(schedules: Schedule[], status: 'pending' | 'sent' | 'failed'): Schedule[] {
  if (!Array.isArray(schedules)) {
    throw new Error('schedules must be an array')
  }

  return schedules.filter(schedule => schedule.status === status)
}

/**
 * Test cases for getUpcomingSchedules (Q20)
 */
export function testGetUpcomingSchedules(): void {
  console.log('=== Testing getUpcomingSchedules (Q5 & Q20) ===\n')

  const now = new Date('2024-01-15T12:00:00Z')

  // Test Case 1: Empty array
  console.log('Test 1: Empty array')
  const emptyResult = getUpcomingSchedules([], now)
  const test1Pass = emptyResult.length === 0
  console.log(`  Expected: 0, Got: ${emptyResult.length} ${test1Pass ? '✓ PASS' : '✗ FAIL'}\n`)

  // Test Case 2: All schedules in past
  console.log('Test 2: All schedules in past')
  const pastSchedules = [
    new Schedule('user@test.com', 'Past 1', new Date('2024-01-10T12:00:00Z'), 'individual', '123@s.whatsapp.net'),
    new Schedule('user@test.com', 'Past 2', new Date('2024-01-12T12:00:00Z'), 'individual', '456@s.whatsapp.net')
  ]
  const pastResult = getUpcomingSchedules(pastSchedules, now)
  const test2Pass = pastResult.length === 0
  console.log(`  Expected: 0, Got: ${pastResult.length} ${test2Pass ? '✓ PASS' : '✗ FAIL'}\n`)

  // Test Case 3: All schedules in future
  console.log('Test 3: All schedules in future')
  const futureSchedules = [
    new Schedule('user@test.com', 'Future 1', new Date('2024-01-20T12:00:00Z'), 'individual', '123@s.whatsapp.net'),
    new Schedule('user@test.com', 'Future 2', new Date('2024-01-25T12:00:00Z'), 'individual', '456@s.whatsapp.net')
  ]
  const futureResult = getUpcomingSchedules(futureSchedules, now)
  const test3Pass = futureResult.length === 2
  console.log(`  Expected: 2, Got: ${futureResult.length} ${test3Pass ? '✓ PASS' : '✗ FAIL'}\n`)

  // Test Case 4: Mix of past and future
  console.log('Test 4: Mix of past and future')
  const mixedSchedules = [
    new Schedule('user@test.com', 'Past', new Date('2024-01-10T12:00:00Z'), 'individual', '123@s.whatsapp.net'),
    new Schedule('user@test.com', 'Future', new Date('2024-01-20T12:00:00Z'), 'individual', '456@s.whatsapp.net')
  ]
  const mixedResult = getUpcomingSchedules(mixedSchedules, now)
  const test4Pass = mixedResult.length === 1
  console.log(`  Expected: 1, Got: ${mixedResult.length} ${test4Pass ? '✓ PASS' : '✗ FAIL'}\n`)

  // Test Case 5: Exact boundary (schedule at exact "now" time)
  console.log('Test 5: Schedule at exact now time (should be excluded)')
  const boundarySchedules = [
    new Schedule('user@test.com', 'At now', new Date('2024-01-15T12:00:00Z'), 'individual', '123@s.whatsapp.net'),
    new Schedule('user@test.com', 'After now', new Date('2024-01-15T12:00:01Z'), 'individual', '456@s.whatsapp.net')
  ]
  const boundaryResult = getUpcomingSchedules(boundarySchedules, now)
  const test5Pass = boundaryResult.length === 1
  console.log(`  Expected: 1, Got: ${boundaryResult.length} ${test5Pass ? '✓ PASS' : '✗ FAIL'}\n`)

  // Test Case 6: Immutability check
  console.log('Test 6: Immutability - original array unchanged')
  const originalSchedules = [
    new Schedule('user@test.com', 'Future', new Date('2024-01-20T12:00:00Z'), 'individual', '123@s.whatsapp.net')
  ]
  const originalLength = originalSchedules.length
  getUpcomingSchedules(originalSchedules, now)
  const test6Pass = originalSchedules.length === originalLength
  console.log(`  Original length preserved: ${test6Pass ? '✓ PASS' : '✗ FAIL'}\n`)

  // Summary
  const allPassed = test1Pass && test2Pass && test3Pass && test4Pass && test5Pass && test6Pass
  console.log(`=== ${allPassed ? 'ALL TESTS PASSED ✓' : 'SOME TESTS FAILED ✗'} ===`)
}

// Demo function
export function demoScheduleFilter(): void {
  console.log('=== Schedule Filter Demo (Q5) ===\n')
  
  const now = new Date()
  const schedules = [
    new Schedule('user@test.com', 'Past Message', new Date(Date.now() - 3600000), 'individual', '123@s.whatsapp.net'),
    new Schedule('user@test.com', 'Future Message 1', new Date(Date.now() + 3600000), 'individual', '456@s.whatsapp.net'),
    new Schedule('user@test.com', 'Future Message 2', new Date(Date.now() + 7200000), 'individual', '789@s.whatsapp.net')
  ]
  
  console.log('All schedules:', schedules.length)
  
  const upcoming = getUpcomingSchedules(schedules, now)
  console.log('Upcoming schedules:', upcoming.length)
  
  upcoming.forEach(s => {
    console.log(` - ${s.message} at ${s.sendTime.toISOString()}`)
  })
  
  console.log('\n=== End Schedule Filter Demo ===')
}
