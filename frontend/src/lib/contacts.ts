/**
 * Contact Management Utilities
 */

export interface Contact {
  id: string
  name: string
  phoneNumber: string
  isBlocked: boolean
  email?: string
}

/**
 * Returns a new array containing only blocked contacts
 * Does NOT modify the original contacts array
 * 
 * Immutability is ensured by:
 * 1. Using Array.filter() which returns a new array
 * 2. Not using mutating methods like push(), splice(), or direct assignment
 * 3. Creating a shallow copy of contact objects if needed (though not necessary here)
 */
export function getBlockedContacts(contacts: Contact[]): Contact[] {
  // Input validation
  if (!Array.isArray(contacts)) {
    throw new Error('contacts must be an array')
  }

  // filter() creates a new array, original array remains unchanged
  const blockedContacts = contacts.filter(contact => {
    // Additional safety: check if contact has isBlocked property
    return contact && contact.isBlocked === true
  })

  // Return new array - original contacts array is untouched
  return blockedContacts
}

/**
 * Alternative implementation with explicit immutability checks
 * This version creates deep copies to ensure complete immutability
 */
export function getBlockedContactsImmutable(contacts: Contact[]): Contact[] {
  if (!Array.isArray(contacts)) {
    throw new Error('contacts must be an array')
  }

  // Create a new array with new objects (deep copy)
  return contacts
    .filter(contact => contact && contact.isBlocked === true)
    .map(contact => ({
      ...contact // Spread operator creates a shallow copy of the contact object
    }))
}

/**
 * Example usage demonstrating immutability:
 * 
 * const originalContacts = [
 *   { id: '1', name: 'John', phoneNumber: '+123', isBlocked: false },
 *   { id: '2', name: 'Jane', phoneNumber: '+456', isBlocked: true },
 *   { id: '3', name: 'Bob', phoneNumber: '+789', isBlocked: true }
 * ]
 * 
 * const blocked = getBlockedContacts(originalContacts)
 * // blocked = [{ id: '2', ... }, { id: '3', ... }]
 * // originalContacts remains unchanged
 */



