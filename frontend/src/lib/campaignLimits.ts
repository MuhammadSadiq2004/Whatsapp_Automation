/**
 * Campaign Scheduler Limits Configuration
 * Organizes all magic numbers into a centralized configuration object
 * This makes it easy to update limits and avoids hardcoding values throughout the codebase
 */

/**
 * Centralized configuration for campaign limits
 * All magic numbers are defined here as constants
 */
export const CAMPAIGN_LIMITS = {
  // Maximum number of recipients per campaign
  MAX_RECIPIENTS: 500,
  
  // Maximum message length in characters
  MAX_MESSAGE_LENGTH: 1000,
  
  // Minimum delay between campaign sends in seconds
  MIN_DELAY_SECONDS: 5,
  
  // Maximum number of retry attempts for failed sends
  MAX_RETRY_ATTEMPTS: 3,
  
  // Additional limits that might be useful
  MIN_MESSAGE_LENGTH: 1,
  MAX_TITLE_LENGTH: 200,
  MAX_IMAGE_SIZE_MB: 10,
  MAX_CAMPAIGNS_PER_DAY: 100
} as const

/**
 * Type-safe access to limits
 */
export type CampaignLimit = typeof CAMPAIGN_LIMITS[keyof typeof CAMPAIGN_LIMITS]

/**
 * Campaign Validator using the centralized limits
 */
export class CampaignValidator {
  /**
   * Validates campaign against all limits
   */
  public static validate(campaign: {
    targetNumbers: string[]
    message: string
    title?: string
  }): { isValid: boolean; errors: string[] } {
    const errors: string[] = []

    // Check recipient limit
    if (campaign.targetNumbers.length > CAMPAIGN_LIMITS.MAX_RECIPIENTS) {
      errors.push(
        `Exceeds maximum recipients: ${campaign.targetNumbers.length} > ${CAMPAIGN_LIMITS.MAX_RECIPIENTS}`
      )
    }

    // Check message length
    if (campaign.message.length > CAMPAIGN_LIMITS.MAX_MESSAGE_LENGTH) {
      errors.push(
        `Message too long: ${campaign.message.length} > ${CAMPAIGN_LIMITS.MAX_MESSAGE_LENGTH} characters`
      )
    }

    if (campaign.message.length < CAMPAIGN_LIMITS.MIN_MESSAGE_LENGTH) {
      errors.push(
        `Message too short: ${campaign.message.length} < ${CAMPAIGN_LIMITS.MIN_MESSAGE_LENGTH} characters`
      )
    }

    // Check title length if provided
    if (campaign.title && campaign.title.length > CAMPAIGN_LIMITS.MAX_TITLE_LENGTH) {
      errors.push(
        `Title too long: ${campaign.title.length} > ${CAMPAIGN_LIMITS.MAX_TITLE_LENGTH} characters`
      )
    }

    return {
      isValid: errors.length === 0,
      errors
    }
  }

  /**
   * Validates delay between campaigns
   */
  public static validateDelay(seconds: number): boolean {
    return seconds >= CAMPAIGN_LIMITS.MIN_DELAY_SECONDS
  }

  /**
   * Validates retry attempts
   */
  public static validateRetryAttempts(attempts: number): boolean {
    return attempts <= CAMPAIGN_LIMITS.MAX_RETRY_ATTEMPTS
  }
}

/**
 * Example usage:
 * 
 * const validation = CampaignValidator.validate({
 *   targetNumbers: Array(600).fill('+1234567890'), // Exceeds limit
 *   message: 'A'.repeat(1500), // Exceeds limit
 *   title: 'Test Campaign'
 * })
 * 
 * if (!validation.isValid) {
 *   console.error('Validation errors:', validation.errors)
 * }
 */



