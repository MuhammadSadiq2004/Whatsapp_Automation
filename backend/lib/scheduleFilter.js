/**
 * Schedule Filter Functions (Q5, Q20)
 */

const { Schedule } = require('./Schedule');

/**
 * getUpcomingSchedules - Returns only schedules whose sendTime is in the future
 * 
 * @param {Array} schedules - Array of schedules to filter
 * @param {Date} now - Current date/time to compare against
 * @returns {Array} New array containing only schedules with sendTime > now
 */
function getUpcomingSchedules(schedules, now) {
  if (!Array.isArray(schedules)) {
    throw new Error('schedules must be an array');
  }

  if (!(now instanceof Date) || isNaN(now.getTime())) {
    throw new Error('now must be a valid Date object');
  }

  return schedules.filter(schedule => {
    if (!schedule.sendTime) {
      console.warn('Schedule has no sendTime, skipping:', schedule.id);
      return false;
    }

    const sendTime = schedule.sendTime instanceof Date ? schedule.sendTime : new Date(schedule.sendTime);
    
    if (isNaN(sendTime.getTime())) {
      console.warn('Schedule has invalid Date, skipping:', schedule.id);
      return false;
    }

    return sendTime > now;
  });
}

/**
 * getPendingSchedules - Returns schedules that are pending and upcoming
 */
function getPendingSchedules(schedules, now) {
  return getUpcomingSchedules(schedules, now)
    .filter(schedule => schedule.status === 'pending');
}

/**
 * getPastSchedules - Returns schedules whose sendTime has passed
 */
function getPastSchedules(schedules, now) {
  if (!Array.isArray(schedules)) {
    throw new Error('schedules must be an array');
  }

  return schedules.filter(schedule => {
    if (!schedule.sendTime) return false;
    const sendTime = schedule.sendTime instanceof Date ? schedule.sendTime : new Date(schedule.sendTime);
    return sendTime <= now;
  });
}

/**
 * filterSchedulesByStatus - Filter schedules by status
 */
function filterSchedulesByStatus(schedules, status) {
  if (!Array.isArray(schedules)) {
    throw new Error('schedules must be an array');
  }

  return schedules.filter(schedule => schedule.status === status);
}

/**
 * Test cases for getUpcomingSchedules (Q20)
 */
function testGetUpcomingSchedules() {
  console.log('=== Testing getUpcomingSchedules (Q5 & Q20) ===\n');

  const now = new Date('2024-01-15T12:00:00Z');
  let passed = 0;
  let failed = 0;

  // Test Case 1: Empty array
  console.log('Test 1: Empty array');
  const emptyResult = getUpcomingSchedules([], now);
  if (emptyResult.length === 0) {
    console.log('  ✓ PASS');
    passed++;
  } else {
    console.log('  ✗ FAIL');
    failed++;
  }

  // Test Case 2: All past
  console.log('Test 2: All schedules in past');
  const pastSchedules = [
    new Schedule('user@test.com', 'Past 1', new Date('2024-01-10T12:00:00Z'), 'individual', '123@s.whatsapp.net'),
    new Schedule('user@test.com', 'Past 2', new Date('2024-01-12T12:00:00Z'), 'individual', '456@s.whatsapp.net')
  ];
  if (getUpcomingSchedules(pastSchedules, now).length === 0) {
    console.log('  ✓ PASS');
    passed++;
  } else {
    console.log('  ✗ FAIL');
    failed++;
  }

  // Test Case 3: All future
  console.log('Test 3: All schedules in future');
  const futureSchedules = [
    new Schedule('user@test.com', 'Future 1', new Date('2024-01-20T12:00:00Z'), 'individual', '123@s.whatsapp.net'),
    new Schedule('user@test.com', 'Future 2', new Date('2024-01-25T12:00:00Z'), 'individual', '456@s.whatsapp.net')
  ];
  if (getUpcomingSchedules(futureSchedules, now).length === 2) {
    console.log('  ✓ PASS');
    passed++;
  } else {
    console.log('  ✗ FAIL');
    failed++;
  }

  // Test Case 4: Mixed
  console.log('Test 4: Mix of past and future');
  const mixedSchedules = [
    new Schedule('user@test.com', 'Past', new Date('2024-01-10T12:00:00Z'), 'individual', '123@s.whatsapp.net'),
    new Schedule('user@test.com', 'Future', new Date('2024-01-20T12:00:00Z'), 'individual', '456@s.whatsapp.net')
  ];
  if (getUpcomingSchedules(mixedSchedules, now).length === 1) {
    console.log('  ✓ PASS');
    passed++;
  } else {
    console.log('  ✗ FAIL');
    failed++;
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed`);
  console.log('=== End Tests ===');
}

module.exports = {
  getUpcomingSchedules,
  getPendingSchedules,
  getPastSchedules,
  filterSchedulesByStatus,
  testGetUpcomingSchedules
};
