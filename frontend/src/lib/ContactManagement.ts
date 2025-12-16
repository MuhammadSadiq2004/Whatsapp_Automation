/**
 * Contact Management System
 * Demonstrates: Aggregation relationship and Open/Closed Principle (OCP)
 */

// Base Contact Interface
export interface IContact {
  id: string
  name: string
  phoneNumber: string
  isBlocked: boolean
  tags: string[]
  lastMessageDate?: Date
}

// Base Contact Class
export class Contact implements IContact {
  public id: string
  public name: string
  public phoneNumber: string
  public isBlocked: boolean
  public tags: string[]
  public lastMessageDate?: Date

  constructor(
    id: string,
    name: string,
    phoneNumber: string,
    isBlocked: boolean = false,
    tags: string[] = [],
    lastMessageDate?: Date
  ) {
    this.id = id
    this.name = name
    this.phoneNumber = phoneNumber
    this.isBlocked = isBlocked
    this.tags = tags
    this.lastMessageDate = lastMessageDate
  }

  public getDisplayName(): string {
    return this.name
  }

  public canReceiveMessages(): boolean {
    return !this.isBlocked
  }
}

/**
 * OCP: PremiumContact extends Contact without modifying it
 * Open for extension, closed for modification
 */
export class PremiumContact extends Contact {
  public premiumTier: 'gold' | 'silver' | 'platinum'
  public discountPercentage: number
  public prioritySupport: boolean

  constructor(
    id: string,
    name: string,
    phoneNumber: string,
    premiumTier: 'gold' | 'silver' | 'platinum',
    isBlocked: boolean = false,
    tags: string[] = []
  ) {
    super(id, name, phoneNumber, isBlocked, tags)
    this.premiumTier = premiumTier
    this.discountPercentage = this.calculateDiscount()
    this.prioritySupport = premiumTier === 'platinum'
  }

  private calculateDiscount(): number {
    switch (this.premiumTier) {
      case 'platinum': return 30
      case 'gold': return 20
      case 'silver': return 10
      default: return 0
    }
  }

  public getDisplayName(): string {
    const badge = this.premiumTier === 'platinum' ? '⭐' : 
                  this.premiumTier === 'gold' ? '🥇' : '🥈'
    return `${badge} ${this.name}`
  }
}

/**
 * OCP: WholesaleContact extends Contact for B2B customers
 */
export class WholesaleContact extends Contact {
  public companyName: string
  public taxId: string
  public creditLimit: number

  constructor(
    id: string,
    name: string,
    phoneNumber: string,
    companyName: string,
    taxId: string,
    creditLimit: number,
    isBlocked: boolean = false,
    tags: string[] = []
  ) {
    super(id, name, phoneNumber, isBlocked, tags)
    this.companyName = companyName
    this.taxId = taxId
    this.creditLimit = creditLimit
  }

  public getDisplayName(): string {
    return `${this.name} (${this.companyName})`
  }
}

/**
 * ContactGroup - Aggregation Relationship
 * 
 * RELATIONSHIP TYPE: AGGREGATION
 * - ContactGroup HAS contacts (part-of relationship)
 * - Contacts can exist independently of groups
 * - Contacts can belong to multiple groups
 * - Deleting a group does NOT delete contacts
 */
export class ContactGroup {
  public id: string
  public name: string
  public description?: string
  private contactIds: Set<string> = new Set()

  constructor(id: string, name: string, description?: string) {
    this.id = id
    this.name = name
    this.description = description
  }

  public addContact(contactId: string): void {
    this.contactIds.add(contactId)
  }

  public removeContact(contactId: string): boolean {
    return this.contactIds.delete(contactId)
  }

  public hasContact(contactId: string): boolean {
    return this.contactIds.has(contactId)
  }

  public getContactIds(): string[] {
    return Array.from(this.contactIds)
  }

  public getContactCount(): number {
    return this.contactIds.size
  }
}

/**
 * ContactManager - Manages contacts and groups
 */
export class ContactManager {
  private contacts: Map<string, Contact> = new Map()
  private groups: Map<string, ContactGroup> = new Map()

  public addContact(contact: Contact): void {
    this.contacts.set(contact.id, contact)
  }

  public getContact(id: string): Contact | undefined {
    return this.contacts.get(id)
  }

  public getAllContacts(): Contact[] {
    return Array.from(this.contacts.values())
  }

  public createGroup(name: string, description?: string): ContactGroup {
    const id = `group-${Date.now()}`
    const group = new ContactGroup(id, name, description)
    this.groups.set(id, group)
    return group
  }

  public getGroup(id: string): ContactGroup | undefined {
    return this.groups.get(id)
  }

  public getAllGroups(): ContactGroup[] {
    return Array.from(this.groups.values())
  }

  public getContactsInGroup(groupId: string): Contact[] {
    const group = this.groups.get(groupId)
    if (!group) return []

    return group.getContactIds()
      .map(id => this.contacts.get(id))
      .filter((c): c is Contact => c !== undefined)
  }

  public getGroupsForContact(contactId: string): ContactGroup[] {
    return Array.from(this.groups.values())
      .filter(group => group.hasContact(contactId))
  }

  public addContactToGroup(contactId: string, groupId: string): boolean {
    const contact = this.contacts.get(contactId)
    const group = this.groups.get(groupId)
    if (!contact || !group) return false
    group.addContact(contactId)
    return true
  }

  public removeContactFromGroup(contactId: string, groupId: string): boolean {
    const group = this.groups.get(groupId)
    if (!group) return false
    return group.removeContact(contactId)
  }
}

/**
 * Relationship Justification - AGGREGATION:
 * 
 * 1. Contacts exist independently - can exist without any group
 * 2. Multiple groups can reference the same contact
 * 3. Deleting a group does NOT delete contacts
 * 4. ContactGroup stores contact IDs (references), not Contact objects
 */

// Demo function to test ContactManagement functionality
export function demoContactManagement(): void {
  console.log('=== Contact Management Demo (Q2) ===')
  
  const manager = new ContactManager()
  
  // Create different types of contacts (OCP demonstration)
  const regularContact = new Contact('c1', 'John Doe', '+923001234567')
  const premiumContact = new PremiumContact('c2', 'Jane Smith', '+923009876543', 'gold')
  const wholesaleContact = new WholesaleContact('c3', 'Bob Wilson', '+923005555555', 'ABC Corp', 'TAX123', 50000)
  
  manager.addContact(regularContact)
  manager.addContact(premiumContact)
  manager.addContact(wholesaleContact)
  
  console.log('Contact Display Names:')
  console.log(' - Regular:', regularContact.getDisplayName())
  console.log(' - Premium:', premiumContact.getDisplayName())
  console.log(' - Wholesale:', wholesaleContact.getDisplayName())
  
  // Create groups (Aggregation demonstration)
  const vipGroup = manager.createGroup('VIP Customers', 'Premium and wholesale customers')
  const allGroup = manager.createGroup('All Contacts', 'All customers')
  
  // Add contacts to groups
  manager.addContactToGroup('c1', allGroup.id)
  manager.addContactToGroup('c2', allGroup.id)
  manager.addContactToGroup('c3', allGroup.id)
  manager.addContactToGroup('c2', vipGroup.id)
  manager.addContactToGroup('c3', vipGroup.id)
  
  console.log('\nGroup Memberships:')
  console.log(` - ${vipGroup.name}: ${vipGroup.getContactCount()} contacts`)
  console.log(` - ${allGroup.name}: ${allGroup.getContactCount()} contacts`)
  
  // Show contacts in VIP group
  console.log('\nVIP Group Contacts:')
  manager.getContactsInGroup(vipGroup.id).forEach(c => {
    console.log(` - ${c.getDisplayName()}`)
  })
  
  // Show groups for a contact
  console.log('\nGroups for Premium Contact:')
  manager.getGroupsForContact('c2').forEach(g => {
    console.log(` - ${g.name}`)
  })
  
  console.log('\n=== End Contact Management Demo ===')
}
