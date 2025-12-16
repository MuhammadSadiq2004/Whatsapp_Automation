/**
 * Centralized Schedule Limits (Q18)
 * No magic numbers in code - all limits defined here
 */

/**
 * Schedule system limits - centralized configuration
 */
const SCHEDULE_LIMITS = {
  // Message limits
  MAX_MESSAGE_LENGTH: 4096,
  MIN_MESSAGE_LENGTH: 1,
  
  // Time limits
  MIN_DELAY_SECONDS: 60,          // Minimum 1 minute in future
  MAX_DELAY_DAYS: 365,            // Maximum 1 year in advance
  
  // Retry configuration
  MAX_RETRY_ATTEMPTS: 3,
  RETRY_DELAY_MS: 5000,           // 5 seconds between retries
  
  // User limits
  MAX_SCHEDULES_PER_USER: 100,
  MAX_SCHEDULES_PER_DAY: 50,
  
  // Attachment limits
  MAX_ATTACHMENT_SIZE_MB: 16,
  MAX_ATTACHMENT_SIZE_BYTES: 16 * 1024 * 1024,
  ALLOWED_ATTACHMENT_TYPES: ['image/jpeg', 'image/png', 'image/gif', 'application/pdf', 'video/mp4'],
  
  // Batch processing limits
  MAX_BATCH_SIZE: 100,
  BATCH_DELAY_MS: 1000,
  
  // Rate limiting
  MAX_MESSAGES_PER_MINUTE: 30,
  MAX_MESSAGES_PER_HOUR: 500
};

/**
 * ScheduleValidator - Validates schedules against defined limits
 */
class ScheduleValidator {
  static validateMessage(message) {
    if (!message || message.length < SCHEDULE_LIMITS.MIN_MESSAGE_LENGTH) {
      return { isValid: false, error: 'Message is too short' };
    }
    
    if (message.length > SCHEDULE_LIMITS.MAX_MESSAGE_LENGTH) {
      return {
        isValid: false,
        error: `Message exceeds ${SCHEDULE_LIMITS.MAX_MESSAGE_LENGTH} characters`
      };
    }
    
    return { isValid: true };
  }

  static validateSendTime(sendTime) {
    const now = new Date();
    const sendDate = sendTime instanceof Date ? sendTime : new Date(sendTime);
    const minTime = new Date(now.getTime() + SCHEDULE_LIMITS.MIN_DELAY_SECONDS * 1000);
    const maxTime = new Date(now.getTime() + SCHEDULE_LIMITS.MAX_DELAY_DAYS * 24 * 60 * 60 * 1000);
    
    if (sendDate < minTime) {
      return {
        isValid: false,
        error: `Send time must be at least ${SCHEDULE_LIMITS.MIN_DELAY_SECONDS} seconds in the future`
      };
    }
    
    if (sendDate > maxTime) {
      return {
        isValid: false,
        error: `Send time cannot be more than ${SCHEDULE_LIMITS.MAX_DELAY_DAYS} days in the future`
      };
    }
    
    return { isValid: true };
  }

  static validateAttachment(file) {
    if (file.size > SCHEDULE_LIMITS.MAX_ATTACHMENT_SIZE_BYTES) {
      return {
        isValid: false,
        error: `File size exceeds ${SCHEDULE_LIMITS.MAX_ATTACHMENT_SIZE_MB}MB limit`
      };
    }
    
    if (!SCHEDULE_LIMITS.ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
      return {
        isValid: false,
        error: `File type "${file.type}" is not allowed`
      };
    }
    
    return { isValid: true };
  }

  static validate(data) {
    const errors = [];

    const messageResult = this.validateMessage(data.message);
    if (!messageResult.isValid) {
      errors.push(messageResult.error);
    }

    const timeResult = this.validateSendTime(data.sendTime);
    if (!timeResult.isValid) {
      errors.push(timeResult.error);
    }

    if (data.attachment) {
      const attachmentResult = this.validateAttachment(data.attachment);
      if (!attachmentResult.isValid) {
        errors.push(attachmentResult.error);
      }
    }

    return { isValid: errors.length === 0, errors };
  }
}

/**
 * Helper functions using centralized limits
 */
function canRetry(attemptCount) {
  return attemptCount < SCHEDULE_LIMITS.MAX_RETRY_ATTEMPTS;
}

function getRetryDelay(attemptCount) {
  return SCHEDULE_LIMITS.RETRY_DELAY_MS * Math.pow(2, attemptCount);
}

// Demo function
function demoScheduleLimits() {
  console.log('=== Schedule Limits Demo (Q18) ===\n');
  
  console.log('Centralized Limits:');
  console.log(`  Max Message Length: ${SCHEDULE_LIMITS.MAX_MESSAGE_LENGTH} chars`);
  console.log(`  Min Delay: ${SCHEDULE_LIMITS.MIN_DELAY_SECONDS} seconds`);
  console.log(`  Max Retries: ${SCHEDULE_LIMITS.MAX_RETRY_ATTEMPTS}`);
  console.log(`  Max Attachment: ${SCHEDULE_LIMITS.MAX_ATTACHMENT_SIZE_MB}MB`);
  
  console.log('\n--- Validation Tests ---\n');
  
  // Test valid
  console.log('Test 1: Valid schedule');
  const validResult = ScheduleValidator.validate({
    message: 'Hello World!',
    sendTime: new Date(Date.now() + 3600000)
  });
  console.log(`  Valid: ${validResult.isValid}`);
  
  // Test message too long
  console.log('\nTest 2: Message too long');
  const longResult = ScheduleValidator.validate({
    message: 'x'.repeat(5000),
    sendTime: new Date(Date.now() + 3600000)
  });
  console.log(`  Valid: ${longResult.isValid}`);
  console.log(`  Errors: ${longResult.errors.join(', ')}`);
  
  // Test time too soon
  console.log('\nTest 3: Time too soon');
  const soonResult = ScheduleValidator.validate({
    message: 'Test',
    sendTime: new Date(Date.now() + 10000)
  });
  console.log(`  Valid: ${soonResult.isValid}`);
  console.log(`  Errors: ${soonResult.errors.join(', ')}`);
  
  console.log('\n=== End Schedule Limits Demo ===');
}

module.exports = {
  SCHEDULE_LIMITS,
  ScheduleValidator,
  canRetry,
  getRetryDelay,
  demoScheduleLimits
};
