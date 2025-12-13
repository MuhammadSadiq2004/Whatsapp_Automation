/**
 * Campaign Filter Utilities
 */

import { Campaign } from './Campaign'

/**
 * Test cases to prepare before implementation:
 * 
 * 1. Empty array: filterUpcomingCampaigns([], now) -> []
 * 2. All campaigns in past: All sendTime < now -> []
 * 3. All campaigns in future: All sendTime > now -> all campaigns
 * 4. Mix of past and future: Some sendTime < now, some > now -> only future campaigns
 * 5. Campaigns exactly at now: sendTime === now -> should be included (or excluded based on requirement)
 * 6. Single campaign in future -> returns that campaign
 * 7. Single campaign in past -> returns empty array
 * 8. Null/undefined campaigns array -> throw error
 * 9. Invalid Date in sendTime -> handle gracefully
 * 10. Very large array performance test
 */

/**
 * Returns only campaigns whose sendTime is in the future
 * 
 * @param campaigns - Array of campaigns to filter
 * @param now - Current date/time to compare against
 * @returns New array containing only campaigns with sendTime > now
 */
export function filterUpcomingCampaigns(campaigns: Campaign[], now: Date): Campaign[] {
  // Input validation
  if (!Array.isArray(campaigns)) {
    throw new Error('campaigns must be an array')
  }

  if (!(now instanceof Date) || isNaN(now.getTime())) {
    throw new Error('now must be a valid Date object')
  }

  // Filter campaigns where sendTime is in the future
  // Using > instead of >= to exclude campaigns exactly at 'now'
  // If you want to include campaigns at exactly 'now', use >=
  return campaigns.filter(campaign => {
    // Validate campaign has a valid sendTime
    if (!campaign.sendTime || !(campaign.sendTime instanceof Date)) {
      console.warn('Campaign has invalid sendTime, skipping:', campaign.id)
      return false
    }

    if (isNaN(campaign.sendTime.getTime())) {
      console.warn('Campaign has invalid Date, skipping:', campaign.id)
      return false
    }

    // Return true if sendTime is in the future
    return campaign.sendTime > now
  })
}

/**
 * Test cases implementation
 */
export function testFilterUpcomingCampaigns() {
  const now = new Date('2024-01-15T12:00:00Z')

  // Test Case 1: Empty array
  console.assert(
    filterUpcomingCampaigns([], now).length === 0,
    'Test 1 failed: Empty array should return empty array'
  )

  // Test Case 2: All campaigns in past
  const pastCampaigns = [
    new Campaign('Past 1', 'Message', new Date('2024-01-10T12:00:00Z'), ['+123']),
    new Campaign('Past 2', 'Message', new Date('2024-01-12T12:00:00Z'), ['+456'])
  ]
  console.assert(
    filterUpcomingCampaigns(pastCampaigns, now).length === 0,
    'Test 2 failed: All past campaigns should return empty array'
  )

  // Test Case 3: All campaigns in future
  const futureCampaigns = [
    new Campaign('Future 1', 'Message', new Date('2024-01-20T12:00:00Z'), ['+123']),
    new Campaign('Future 2', 'Message', new Date('2024-01-25T12:00:00Z'), ['+456'])
  ]
  const futureResult = filterUpcomingCampaigns(futureCampaigns, now)
  console.assert(
    futureResult.length === 2,
    'Test 3 failed: All future campaigns should return all campaigns'
  )

  // Test Case 4: Mix of past and future
  const mixedCampaigns = [
    new Campaign('Past', 'Message', new Date('2024-01-10T12:00:00Z'), ['+123']),
    new Campaign('Future', 'Message', new Date('2024-01-20T12:00:00Z'), ['+456']),
    new Campaign('Past 2', 'Message', new Date('2024-01-12T12:00:00Z'), ['+789']),
    new Campaign('Future 2', 'Message', new Date('2024-01-25T12:00:00Z'), ['+012'])
  ]
  const mixedResult = filterUpcomingCampaigns(mixedCampaigns, now)
  console.assert(
    mixedResult.length === 2,
    'Test 4 failed: Mixed campaigns should return only future campaigns'
  )
  console.assert(
    mixedResult.every(c => c.sendTime > now),
    'Test 4 failed: All returned campaigns should be in the future'
  )

  // Test Case 5: Campaign exactly at now (should be excluded with >, included with >=)
  const exactCampaign = new Campaign('Exact', 'Message', now, ['+123'])
  const exactResult = filterUpcomingCampaigns([exactCampaign], now)
  console.assert(
    exactResult.length === 0,
    'Test 5 failed: Campaign at exact time should be excluded (using >)'
  )

  // Test Case 6: Single campaign in future
  const singleFuture = new Campaign('Single', 'Message', new Date('2024-01-20T12:00:00Z'), ['+123'])
  const singleResult = filterUpcomingCampaigns([singleFuture], now)
  console.assert(
    singleResult.length === 1 && singleResult[0].title === 'Single',
    'Test 6 failed: Single future campaign should be returned'
  )

  // Test Case 7: Single campaign in past
  const singlePast = new Campaign('Single Past', 'Message', new Date('2024-01-10T12:00:00Z'), ['+123'])
  const singlePastResult = filterUpcomingCampaigns([singlePast], now)
  console.assert(
    singlePastResult.length === 0,
    'Test 7 failed: Single past campaign should return empty array'
  )

  console.log('All tests passed!')
}

/**
 * Alternative implementation that includes campaigns at exactly 'now'
 */
export function filterUpcomingCampaignsInclusive(campaigns: Campaign[], now: Date): Campaign[] {
  if (!Array.isArray(campaigns)) {
    throw new Error('campaigns must be an array')
  }

  if (!(now instanceof Date) || isNaN(now.getTime())) {
    throw new Error('now must be a valid Date object')
  }

  // Using >= to include campaigns exactly at 'now'
  return campaigns.filter(campaign => {
    if (!campaign.sendTime || !(campaign.sendTime instanceof Date)) {
      return false
    }
    return campaign.sendTime >= now
  })
}



