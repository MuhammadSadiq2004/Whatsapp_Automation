/**
 * Campaign Class - Demonstrates SOLID Principles
 * 
 * SOLID Principles Applied:
 * 1. Single Responsibility Principle (SRP): Campaign class only holds data
 * 2. Open/Closed Principle (OCP): Can be extended without modification
 * 3. Liskov Substitution Principle (LSP): Can be substituted with any Campaign implementation
 * 4. Interface Segregation Principle (ISP): Clean, focused interface
 * 5. Dependency Inversion Principle (DIP): Depends on abstractions (storage and scheduler interfaces)
 */

export enum CampaignStatus {
  DRAFT = 'draft',
  SCHEDULED = 'scheduled',
  SENT = 'sent',
  FAILED = 'failed'
}

export class Campaign {
  public id?: string
  public title: string
  public message: string
  public imageUrl?: string
  public sendTime: Date
  public targetNumbers: string[]
  public status: CampaignStatus

  constructor(
    title: string,
    message: string,
    sendTime: Date,
    targetNumbers: string[],
    imageUrl?: string,
    id?: string
  ) {
    this.id = id
    this.title = title
    this.message = message
    this.imageUrl = imageUrl
    this.sendTime = sendTime
    this.targetNumbers = targetNumbers
    this.status = CampaignStatus.DRAFT
  }

  /**
   * Validates campaign data
   * Returns true if campaign is valid, false otherwise
   */
  public validate(): boolean {
    return (
      this.title.trim().length > 0 &&
      this.message.trim().length > 0 &&
      this.targetNumbers.length > 0 &&
      this.sendTime > new Date()
    )
  }
}

/**
 * CampaignStorage - Handles data persistence (SRP: Separate responsibility)
 * This class is responsible ONLY for storing and retrieving campaigns
 */
export class CampaignStorage {
  private campaigns: Campaign[] = []

  public save(campaign: Campaign): void {
    if (!campaign.id) {
      campaign.id = `campaign-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    }
    this.campaigns.push(campaign)
    console.log(`[CampaignStorage] Saved campaign: ${campaign.id}`)
  }

  public findById(id: string): Campaign | undefined {
    return this.campaigns.find(c => c.id === id)
  }

  public findAll(): Campaign[] {
    return [...this.campaigns] // Return copy to prevent external modification
  }

  public update(campaign: Campaign): boolean {
    const index = this.campaigns.findIndex(c => c.id === campaign.id)
    if (index !== -1) {
      this.campaigns[index] = campaign
      console.log(`[CampaignStorage] Updated campaign: ${campaign.id}`)
      return true
    }
    return false
  }

  public delete(id: string): boolean {
    const index = this.campaigns.findIndex(c => c.id === id)
    if (index !== -1) {
      this.campaigns.splice(index, 1)
      console.log(`[CampaignStorage] Deleted campaign: ${id}`)
      return true
    }
    return false
  }
}

/**
 * CampaignScheduler - Handles scheduling logic (SRP: Separate responsibility)
 * This class is responsible ONLY for scheduling campaigns
 */
export class CampaignScheduler {
  private scheduledJobs: Map<string, NodeJS.Timeout> = new Map()

  /**
   * Schedule a campaign to be sent at the specified time
   */
  public schedule(campaign: Campaign, onSend: (campaign: Campaign) => void): void {
    if (campaign.status !== CampaignStatus.SCHEDULED && campaign.status !== CampaignStatus.DRAFT) {
      throw new Error(`Cannot schedule campaign with status: ${campaign.status}`)
    }

    const now = new Date()
    const delay = campaign.sendTime.getTime() - now.getTime()

    if (delay <= 0) {
      throw new Error('Cannot schedule campaign in the past')
    }

    const timeoutId = setTimeout(() => {
      campaign.status = CampaignStatus.SENT
      onSend(campaign)
      this.scheduledJobs.delete(campaign.id!)
    }, delay)

    this.scheduledJobs.set(campaign.id!, timeoutId)
    campaign.status = CampaignStatus.SCHEDULED
    console.log(`[CampaignScheduler] Scheduled campaign "${campaign.title}" for ${campaign.sendTime.toISOString()}`)
  }

  /**
   * Cancel a scheduled campaign
   */
  public cancel(campaignId: string): boolean {
    const timeoutId = this.scheduledJobs.get(campaignId)
    if (timeoutId) {
      clearTimeout(timeoutId)
      this.scheduledJobs.delete(campaignId)
      console.log(`[CampaignScheduler] Cancelled campaign: ${campaignId}`)
      return true
    }
    return false
  }

  /**
   * Get all scheduled campaign IDs
   */
  public getScheduledIds(): string[] {
    return Array.from(this.scheduledJobs.keys())
  }
}

/**
 * Example usage demonstrating SRP separation
 */
export function demonstrateSRP() {
  // Create storage instance (handles data)
  const storage = new CampaignStorage()

  // Create scheduler instance (handles scheduling)
  const scheduler = new CampaignScheduler()

  // Create a campaign
  const campaign = new Campaign(
    'Summer Sale',
    'Get 30% off all products!',
    new Date(Date.now() + 3600000), // 1 hour from now
    ['+1234567890', '+0987654321'],
    'https://example.com/sale.jpg'
  )

  // Save campaign (storage responsibility)
  storage.save(campaign)

  // Schedule campaign (scheduler responsibility)
  scheduler.schedule(campaign, (camp) => {
    console.log(`Sending campaign: ${camp.title}`)
    // Update status in storage
    storage.update(camp)
  })

  // The two classes have separate responsibilities:
  // - CampaignStorage: Only manages data persistence
  // - CampaignScheduler: Only manages scheduling logic
}



