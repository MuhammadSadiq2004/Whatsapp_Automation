/**
 * Schedule Class - Demonstrates SOLID Principles
 * 
 * This maps to the exam's "Campaign" concept but uses our actual system terminology.
 * 
 * SOLID Principles Applied:
 * 1. Single Responsibility Principle (SRP): Schedule class only holds data
 * 2. Open/Closed Principle (OCP): Can be extended without modification
 * 3. Liskov Substitution Principle (LSP): Subclasses can substitute the base
 * 4. Interface Segregation Principle (ISP): Clean, focused interface
 * 5. Dependency Inversion Principle (DIP): Depends on abstractions
 */

export type ScheduleStatus = 'pending' | 'sent' | 'failed'
export type SendToType = 'group' | 'individual'

/**
 * Schedule class - holds scheduled message data
 * Maps to exam's "Campaign" with fields:
 * - message (exam: message)
 * - attachmentUrl (exam: imageUrl)
 * - sendTime (exam: sendTime)
 * - sendToJid (exam: targetNumbers - but single target in our system)
 */
export class Schedule {
  public id?: string
  public userEmail: string
  public message: string
  public attachmentUrl?: string
  public sendTime: Date
  public sendToType: SendToType
  public sendToJid: string
  public sendToName?: string
  public status: ScheduleStatus

  constructor(
    userEmail: string,
    message: string,
    sendTime: Date,
    sendToType: SendToType,
    sendToJid: string,
    sendToName?: string,
    attachmentUrl?: string,
    id?: string
  ) {
    this.id = id
    this.userEmail = userEmail
    this.message = message
    this.attachmentUrl = attachmentUrl
    this.sendTime = sendTime
    this.sendToType = sendToType
    this.sendToJid = sendToJid
    this.sendToName = sendToName
    this.status = 'pending'
  }

  /**
   * Validates schedule data
   * Returns true if schedule is valid, false otherwise
   */
  public validate(): boolean {
    return (
      this.message.trim().length > 0 &&
      this.sendToJid.trim().length > 0 &&
      this.sendTime > new Date()
    )
  }

  /**
   * Get a title derived from message (first line or first 50 chars)
   */
  public getTitle(): string {
    const firstLine = this.message.split('\n')[0]
    return firstLine.length > 50 ? firstLine.substring(0, 47) + '...' : firstLine
  }
}

/**
 * ScheduleStorage - Handles data persistence (SRP: Separate responsibility)
 * This class is responsible ONLY for storing and retrieving schedules
 */
export class ScheduleStorage {
  private schedules: Schedule[] = []

  public save(schedule: Schedule): void {
    if (!schedule.id) {
      schedule.id = `schedule-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    }
    this.schedules.push(schedule)
    console.log(`[ScheduleStorage] Saved schedule: ${schedule.id}`)
  }

  public findById(id: string): Schedule | undefined {
    return this.schedules.find(s => s.id === id)
  }

  public findAll(): Schedule[] {
    return [...this.schedules] // Return copy to prevent external modification
  }

  public findByUserEmail(userEmail: string): Schedule[] {
    return this.schedules.filter(s => s.userEmail === userEmail)
  }

  public update(schedule: Schedule): boolean {
    const index = this.schedules.findIndex(s => s.id === schedule.id)
    if (index !== -1) {
      this.schedules[index] = schedule
      console.log(`[ScheduleStorage] Updated schedule: ${schedule.id}`)
      return true
    }
    return false
  }

  public delete(id: string): boolean {
    const index = this.schedules.findIndex(s => s.id === id)
    if (index !== -1) {
      this.schedules.splice(index, 1)
      console.log(`[ScheduleStorage] Deleted schedule: ${id}`)
      return true
    }
    return false
  }
}

/**
 * ScheduleProcessor - Handles scheduling logic (SRP: Separate responsibility)
 * This class is responsible ONLY for processing scheduled messages
 */
export class ScheduleProcessor {
  private scheduledJobs: Map<string, ReturnType<typeof setTimeout>> = new Map()

  /**
   * Schedule a message to be sent at the specified time
   */
  public schedule(schedule: Schedule, onSend: (schedule: Schedule) => void): void {
    if (schedule.status !== 'pending') {
      throw new Error(`Cannot schedule with status: ${schedule.status}`)
    }

    const now = new Date()
    const delay = schedule.sendTime.getTime() - now.getTime()

    if (delay <= 0) {
      throw new Error('Cannot schedule message in the past')
    }

    const timeoutId = setTimeout(() => {
      schedule.status = 'sent'
      onSend(schedule)
      this.scheduledJobs.delete(schedule.id!)
    }, delay)

    this.scheduledJobs.set(schedule.id!, timeoutId)
    console.log(`[ScheduleProcessor] Scheduled message for ${schedule.sendTime.toISOString()}`)
  }

  /**
   * Cancel a scheduled message
   */
  public cancel(scheduleId: string): boolean {
    const timeoutId = this.scheduledJobs.get(scheduleId)
    if (timeoutId) {
      clearTimeout(timeoutId)
      this.scheduledJobs.delete(scheduleId)
      console.log(`[ScheduleProcessor] Cancelled schedule: ${scheduleId}`)
      return true
    }
    return false
  }

  public getScheduledIds(): string[] {
    return Array.from(this.scheduledJobs.keys())
  }
}

/**
 * SOLID Principles Explanation:
 * 
 * 1. Single Responsibility Principle (SRP):
 *    - Schedule: Only holds data and validates itself
 *    - ScheduleStorage: Only handles persistence
 *    - ScheduleProcessor: Only handles scheduling logic
 * 
 * 2. Open/Closed Principle (OCP):
 *    - Schedule class can be extended (e.g., RecurringSchedule) without modification
 * 
 * 3. Liskov Substitution Principle (LSP):
 *    - Any subclass of Schedule should work where Schedule is expected
 * 
 * 4. Interface Segregation Principle (ISP):
 *    - ScheduleStorage only exposes storage methods
 *    - ScheduleProcessor only exposes scheduling methods
 * 
 * 5. Dependency Inversion Principle (DIP):
 *    - Higher-level modules depend on abstractions (interfaces)
 */

// Demo function to test Schedule functionality
export function demoSchedule(): void {
  console.log('=== Schedule Demo (Q1) ===')
  
  const storage = new ScheduleStorage()
  const processor = new ScheduleProcessor()
  
  // Create a schedule
  const schedule = new Schedule(
    'user@test.com',
    'Hello! This is a test message.',
    new Date(Date.now() + 60000), // 1 minute from now
    'individual',
    '923001234567@s.whatsapp.net',
    'Test User'
  )
  
  console.log('Created schedule:', schedule.getTitle())
  console.log('Valid:', schedule.validate())
  
  // Save to storage
  storage.save(schedule)
  console.log('Saved schedule ID:', schedule.id)
  
  // Find by ID
  const found = storage.findById(schedule.id!)
  console.log('Found by ID:', found?.getTitle())
  
  console.log('=== End Schedule Demo ===')
}
