/**
 * Campaign Sender with Error Handling and Debugging
 */

import { Campaign, CampaignStatus } from './Campaign'

/**
 * Sends a campaign with comprehensive error checking and logging
 * 
 * Error conditions:
 * 1. Campaign targetNumbers is empty
 * 2. Campaign status is already "sent"
 * 
 * Debug checks added:
 * - Input validation logging
 * - Campaign state logging
 * - Error logging with context
 * - Success logging
 */
export function sendCampaign(campaign: Campaign): void {
  // Debug: Log function entry
  console.log('[sendCampaign] Starting campaign send process')
  console.log('[sendCampaign] Campaign ID:', campaign.id)
  console.log('[sendCampaign] Campaign Title:', campaign.title)

  // Check 1: Validate campaign object exists
  if (!campaign) {
    console.error('[sendCampaign] ERROR: Campaign is null or undefined')
    throw new Error('Campaign cannot be null or undefined')
  }

  // Check 2: Validate targetNumbers is not empty
  console.log('[sendCampaign] Checking targetNumbers...')
  console.log('[sendCampaign] targetNumbers length:', campaign.targetNumbers?.length || 0)
  
  if (!campaign.targetNumbers || campaign.targetNumbers.length === 0) {
    console.error('[sendCampaign] ERROR: Campaign targetNumbers is empty')
    console.error('[sendCampaign] Campaign details:', {
      id: campaign.id,
      title: campaign.title,
      targetNumbers: campaign.targetNumbers
    })
    throw new Error('Cannot send campaign: targetNumbers is empty')
  }

  // Check 3: Validate campaign status is not already "sent"
  console.log('[sendCampaign] Checking campaign status...')
  console.log('[sendCampaign] Current status:', campaign.status)
  
  if (campaign.status === CampaignStatus.SENT) {
    console.error('[sendCampaign] ERROR: Campaign status is already "sent"')
    console.error('[sendCampaign] Campaign details:', {
      id: campaign.id,
      title: campaign.title,
      status: campaign.status
    })
    throw new Error('Cannot send campaign: campaign has already been sent')
  }

  // Additional validation checks
  console.log('[sendCampaign] Validating campaign data...')
  
  if (!campaign.title || campaign.title.trim().length === 0) {
    console.warn('[sendCampaign] WARNING: Campaign title is empty')
  }

  if (!campaign.message || campaign.message.trim().length === 0) {
    console.warn('[sendCampaign] WARNING: Campaign message is empty')
  }

  // Check sendTime
  if (!campaign.sendTime) {
    console.warn('[sendCampaign] WARNING: Campaign sendTime is not set')
  } else {
    const now = new Date()
    if (campaign.sendTime > now) {
      console.warn('[sendCampaign] WARNING: Campaign sendTime is in the future')
    }
  }

  // Log target numbers count
  console.log('[sendCampaign] Sending to', campaign.targetNumbers.length, 'recipients')

  // Simulate sending process
  try {
    console.log('[sendCampaign] Attempting to send campaign...')
    
    // Update status to sent
    campaign.status = CampaignStatus.SENT
    
    console.log('[sendCampaign] SUCCESS: Campaign sent successfully')
    console.log('[sendCampaign] Final status:', campaign.status)
    console.log('[sendCampaign] Recipients:', campaign.targetNumbers.length)
    
    // In a real implementation, you would:
    // 1. Send messages to each target number
    // 2. Track delivery status
    // 3. Handle errors per recipient
    // 4. Update campaign status based on results
    
  } catch (error) {
    console.error('[sendCampaign] ERROR: Exception during send process')
    console.error('[sendCampaign] Error details:', error)
    campaign.status = CampaignStatus.FAILED
    throw error
  }
}

/**
 * Example usage:
 * 
 * const campaign = new Campaign(
 *   'Test Campaign',
 *   'Hello World',
 *   new Date(),
 *   ['+1234567890']
 * )
 * 
 * sendCampaign(campaign) // Will send successfully
 * 
 * const emptyCampaign = new Campaign(
 *   'Empty Campaign',
 *   'Hello',
 *   new Date(),
 *   [] // Empty array
 * )
 * 
 * sendCampaign(emptyCampaign) // Will throw error: targetNumbers is empty
 */



