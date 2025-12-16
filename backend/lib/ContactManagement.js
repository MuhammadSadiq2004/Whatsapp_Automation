/**
 * Contact Management System (Q2)
 * Demonstrates: Aggregation relationship and Open/Closed Principle (OCP)
 */

/**
 * Base Contact Class
 */
class Contact {
  constructor(id, name, phoneNumber, isBlocked = false, tags = [], lastMessageDate = null) {
    this.id = id;
    this.name = name;
    this.phoneNumber = phoneNumber;
    this.isBlocked = isBlocked;
    this.tags = tags;
    this.lastMessageDate = lastMessageDate;
  }

  getDisplayName() {
    return this.name;
  }

  canReceiveMessages() {
    return !this.isBlocked;
  }
}

/**
 * OCP: PremiumContact extends Contact without modifying it
 */
class PremiumContact extends Contact {
  constructor(id, name, phoneNumber, premiumTier, isBlocked = false, tags = []) {
    super(id, name, phoneNumber, isBlocked, tags);
    this.premiumTier = premiumTier; // 'gold', 'silver', 'platinum'
    this.discountPercentage = this._calculateDiscount();
    this.prioritySupport = premiumTier === 'platinum';
  }

  _calculateDiscount() {
    switch (this.premiumTier) {
      case 'platinum': return 30;
      case 'gold': return 20;
      case 'silver': return 10;
      default: return 0;
    }
  }

  getDisplayName() {
    const badge = this.premiumTier === 'platinum' ? '⭐' : 
                  this.premiumTier === 'gold' ? '🥇' : '🥈';
    return `${badge} ${this.name}`;
  }
}

/**
 * OCP: WholesaleContact extends Contact for B2B customers
 */
class WholesaleContact extends Contact {
  constructor(id, name, phoneNumber, companyName, taxId, creditLimit, isBlocked = false, tags = []) {
    super(id, name, phoneNumber, isBlocked, tags);
    this.companyName = companyName;
    this.taxId = taxId;
    this.creditLimit = creditLimit;
  }

  getDisplayName() {
    return `${this.name} (${this.companyName})`;
  }
}

/**
 * ContactGroup - Aggregation Relationship
 * Contacts can exist independently of groups
 */
class ContactGroup {
  constructor(id, name, description = null) {
    this.id = id;
    this.name = name;
    this.description = description;
    this.contactIds = new Set();
  }

  addContact(contactId) {
    this.contactIds.add(contactId);
  }

  removeContact(contactId) {
    return this.contactIds.delete(contactId);
  }

  hasContact(contactId) {
    return this.contactIds.has(contactId);
  }

  getContactIds() {
    return Array.from(this.contactIds);
  }

  getContactCount() {
    return this.contactIds.size;
  }
}

/**
 * ContactManager - Manages contacts and groups
 */
class ContactManager {
  constructor() {
    this.contacts = new Map();
    this.groups = new Map();
  }

  addContact(contact) {
    this.contacts.set(contact.id, contact);
  }

  getContact(id) {
    return this.contacts.get(id);
  }

  getAllContacts() {
    return Array.from(this.contacts.values());
  }

  createGroup(name, description = null) {
    const id = `group-${Date.now()}`;
    const group = new ContactGroup(id, name, description);
    this.groups.set(id, group);
    return group;
  }

  getGroup(id) {
    return this.groups.get(id);
  }

  getAllGroups() {
    return Array.from(this.groups.values());
  }

  getContactsInGroup(groupId) {
    const group = this.groups.get(groupId);
    if (!group) return [];

    return group.getContactIds()
      .map(id => this.contacts.get(id))
      .filter(c => c !== undefined);
  }

  getGroupsForContact(contactId) {
    return Array.from(this.groups.values())
      .filter(group => group.hasContact(contactId));
  }

  addContactToGroup(contactId, groupId) {
    const contact = this.contacts.get(contactId);
    const group = this.groups.get(groupId);
    if (!contact || !group) return false;
    group.addContact(contactId);
    return true;
  }
}

/**
 * getBlockedContacts - Returns only blocked contacts (Q9)
 * IMMUTABLE: Does not modify original array
 */
function getBlockedContacts(contacts) {
  if (!Array.isArray(contacts)) {
    throw new Error('contacts must be an array');
  }
  
  return contacts.filter(contact => contact && contact.isBlocked === true);
}

// Demo function
function demoContactManagement() {
  console.log('=== Contact Management Demo (Q2) ===');
  
  const manager = new ContactManager();
  
  const regularContact = new Contact('c1', 'John Doe', '+923001234567');
  const premiumContact = new PremiumContact('c2', 'Jane Smith', '+923009876543', 'gold');
  const wholesaleContact = new WholesaleContact('c3', 'Bob Wilson', '+923005555555', 'ABC Corp', 'TAX123', 50000);
  
  manager.addContact(regularContact);
  manager.addContact(premiumContact);
  manager.addContact(wholesaleContact);
  
  console.log('Contact Display Names:');
  console.log(' - Regular:', regularContact.getDisplayName());
  console.log(' - Premium:', premiumContact.getDisplayName());
  console.log(' - Wholesale:', wholesaleContact.getDisplayName());
  
  const vipGroup = manager.createGroup('VIP Customers', 'Premium and wholesale customers');
  const allGroup = manager.createGroup('All Contacts', 'All customers');
  
  manager.addContactToGroup('c1', allGroup.id);
  manager.addContactToGroup('c2', allGroup.id);
  manager.addContactToGroup('c3', allGroup.id);
  manager.addContactToGroup('c2', vipGroup.id);
  manager.addContactToGroup('c3', vipGroup.id);
  
  console.log('\nGroup Memberships:');
  console.log(` - ${vipGroup.name}: ${vipGroup.getContactCount()} contacts`);
  console.log(` - ${allGroup.name}: ${allGroup.getContactCount()} contacts`);
  
  console.log('=== End Contact Management Demo ===');
}

module.exports = {
  Contact,
  PremiumContact,
  WholesaleContact,
  ContactGroup,
  ContactManager,
  getBlockedContacts,
  demoContactManagement
};
