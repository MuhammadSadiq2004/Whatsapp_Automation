/**
 * Order Message Parser
 * Parses order messages in the format "ORDER: <quantity> x <itemName>"
 */

export interface ParsedOrder {
  quantity: number
  itemName: string
}

/**
 * Preconditions (must be true before function executes):
 * 1. text must be a non-empty string
 * 2. text must start with "ORDER:" (case-insensitive)
 * 3. text must contain a valid quantity (positive integer)
 * 4. text must contain an item name after the quantity
 * 5. text must follow the pattern: "ORDER: <number> x <item>"
 * 
 * Postconditions (must be true after function executes):
 * 1. Returned object must have a quantity property that is a positive integer
 * 2. Returned object must have an itemName property that is a non-empty string
 * 3. The itemName must be trimmed of leading/trailing whitespace
 * 4. The quantity must be greater than 0
 */
export function parseOrderMessage(text: string): ParsedOrder {
  // Precondition checks
  if (typeof text !== 'string') {
    throw new Error('Precondition violated: text must be a string')
  }

  if (text.trim().length === 0) {
    throw new Error('Precondition violated: text must not be empty')
  }

  // Normalize the text: convert to uppercase and trim
  const normalizedText = text.trim().toUpperCase()

  // Check if text starts with "ORDER:"
  if (!normalizedText.startsWith('ORDER:')) {
    throw new Error('Precondition violated: text must start with "ORDER:"')
  }

  // Extract the part after "ORDER:"
  const orderPart = text.substring(6).trim() // "ORDER:" is 6 characters

  // Pattern: <number> x <item> or <number>x<item>
  const pattern = /^(\d+)\s*x\s*(.+)$/i
  const match = orderPart.match(pattern)

  if (!match) {
    throw new Error('Precondition violated: text must follow pattern "ORDER: <quantity> x <itemName>"')
  }

  const quantity = parseInt(match[1], 10)
  const itemName = match[2].trim()

  // Additional precondition checks
  if (isNaN(quantity) || quantity <= 0) {
    throw new Error('Precondition violated: quantity must be a positive integer')
  }

  if (itemName.length === 0) {
    throw new Error('Precondition violated: itemName must not be empty')
  }

  // Postcondition: Create and return the parsed order
  const result: ParsedOrder = {
    quantity,
    itemName
  }

  // Verify postconditions
  if (result.quantity <= 0) {
    throw new Error('Postcondition violated: quantity must be greater than 0')
  }

  if (result.itemName.trim().length === 0) {
    throw new Error('Postcondition violated: itemName must not be empty')
  }

  return result
}

/**
 * Example usage:
 * parseOrderMessage("ORDER: 3 x Coffee") 
 * Returns: { quantity: 3, itemName: "Coffee" }
 * 
 * parseOrderMessage("ORDER: 5 x Pizza")
 * Returns: { quantity: 5, itemName: "Pizza" }
 */



