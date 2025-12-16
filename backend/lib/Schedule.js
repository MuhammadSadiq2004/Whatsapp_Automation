/**
 * Schedule Class - Demonstrates SOLID Principles (Q1)
 * 
 * SOLID Principles Applied:
 * 1. Single Responsibility Principle (SRP): Schedule class only holds data
 * 2. Open/Closed Principle (OCP): Can be extended without modification
 * 3. Liskov Substitution Principle (LSP): Subclasses can substitute the base
 * 4. Interface Segregation Principle (ISP): Clean, focused interface
 * 5. Dependency Inversion Principle (DIP): Depends on abstractions
 */

/**
 * Schedule class - holds scheduled message data
 * Maps to exam's "Campaign" with fields:
 * - message (exam: message)
 * - attachmentUrl (exam: imageUrl)
 * - sendTime (exam: sendTime)
 * - sendToJid (exam: targetNumbers - but single target in our system)
 */
class Schedule {
  constructor(userEmail, message, sendTime, sendToType, sendToJid, sendToName = null, attachmentUrl = null, id = null) {
    this.id = id;
    this.userEmail = userEmail;
    this.message = message;
    this.attachmentUrl = attachmentUrl;
    this.sendTime = sendTime instanceof Date ? sendTime : new Date(sendTime);
    this.sendToType = sendToType; // 'group' or 'individual'
    this.sendToJid = sendToJid;
    this.sendToName = sendToName;
    this.status = 'pending'; // 'pending', 'sent', 'failed'
  }

  /**
   * Validates schedule data
   */
  validate() {
    return (
      this.message && this.message.trim().length > 0 &&
      this.sendToJid && this.sendToJid.trim().length > 0 &&
      this.sendTime > new Date()
    );
  }

  /**
   * Get a title derived from message
   */
  getTitle() {
    const firstLine = this.message.split('\n')[0];
    return firstLine.length > 50 ? firstLine.substring(0, 47) + '...' : firstLine;
  }

  /**
   * Convert to plain object for database storage
   */
  toJSON() {
    return {
      id: this.id,
      user_email: this.userEmail,
      message: this.message,
      attachment_url: this.attachmentUrl,
      send_time: this.sendTime.toISOString(),
      send_to_type: this.sendToType,
      send_to_jid: this.sendToJid,
      send_to_name: this.sendToName,
      status: this.status
    };
  }

  /**
   * Create Schedule from database row
   */
  static fromDB(row) {
    const schedule = new Schedule(
      row.user_email,
      row.message,
      new Date(row.send_time),
      row.send_to_type,
      row.send_to_jid,
      row.send_to_name,
      row.attachment_url,
      row.id
    );
    schedule.status = row.status || 'pending';
    return schedule;
  }
}

/**
 * ScheduleStorage - Handles data persistence (SRP: Separate responsibility)
 */
class ScheduleStorage {
  constructor() {
    this.schedules = [];
  }

  save(schedule) {
    if (!schedule.id) {
      schedule.id = `schedule-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
    this.schedules.push(schedule);
    console.log(`[ScheduleStorage] Saved schedule: ${schedule.id}`);
    return schedule;
  }

  findById(id) {
    return this.schedules.find(s => s.id === id);
  }

  findAll() {
    return [...this.schedules]; // Return copy
  }

  findByUserEmail(userEmail) {
    return this.schedules.filter(s => s.userEmail === userEmail);
  }

  update(schedule) {
    const index = this.schedules.findIndex(s => s.id === schedule.id);
    if (index !== -1) {
      this.schedules[index] = schedule;
      console.log(`[ScheduleStorage] Updated schedule: ${schedule.id}`);
      return true;
    }
    return false;
  }

  delete(id) {
    const index = this.schedules.findIndex(s => s.id === id);
    if (index !== -1) {
      this.schedules.splice(index, 1);
      console.log(`[ScheduleStorage] Deleted schedule: ${id}`);
      return true;
    }
    return false;
  }
}

/**
 * ScheduleProcessor - Handles scheduling logic (SRP: Separate responsibility)
 */
class ScheduleProcessor {
  constructor() {
    this.scheduledJobs = new Map();
  }

  schedule(schedule, onSend) {
    if (schedule.status !== 'pending') {
      throw new Error(`Cannot schedule with status: ${schedule.status}`);
    }

    const now = new Date();
    const delay = schedule.sendTime.getTime() - now.getTime();

    if (delay <= 0) {
      throw new Error('Cannot schedule message in the past');
    }

    const timeoutId = setTimeout(() => {
      schedule.status = 'sent';
      onSend(schedule);
      this.scheduledJobs.delete(schedule.id);
    }, delay);

    this.scheduledJobs.set(schedule.id, timeoutId);
    console.log(`[ScheduleProcessor] Scheduled message for ${schedule.sendTime.toISOString()}`);
  }

  cancel(scheduleId) {
    const timeoutId = this.scheduledJobs.get(scheduleId);
    if (timeoutId) {
      clearTimeout(timeoutId);
      this.scheduledJobs.delete(scheduleId);
      console.log(`[ScheduleProcessor] Cancelled schedule: ${scheduleId}`);
      return true;
    }
    return false;
  }

  getScheduledIds() {
    return Array.from(this.scheduledJobs.keys());
  }
}

// Demo function
function demoSchedule() {
  console.log('=== Schedule Demo (Q1) ===');
  
  const storage = new ScheduleStorage();
  const processor = new ScheduleProcessor();
  
  const schedule = new Schedule(
    'user@test.com',
    'Hello! This is a test message.',
    new Date(Date.now() + 60000),
    'individual',
    '923001234567@s.whatsapp.net',
    'Test User'
  );
  
  console.log('Created schedule:', schedule.getTitle());
  console.log('Valid:', schedule.validate());
  
  storage.save(schedule);
  console.log('Saved schedule ID:', schedule.id);
  
  const found = storage.findById(schedule.id);
  console.log('Found by ID:', found?.getTitle());
  
  console.log('=== End Schedule Demo ===');
}

module.exports = {
  Schedule,
  ScheduleStorage,
  ScheduleProcessor,
  demoSchedule
};
