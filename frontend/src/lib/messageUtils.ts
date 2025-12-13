/**
 * Message Utilities
 */

/**
 * Recursive function that repeats a message n times
 * 
 * Base case: n === 0, return empty string
 * Recursive case: n > 0, return message + repeatMessage(message, n-1)
 * 
 * @param message - The message to repeat
 * @param n - Number of times to repeat (must be non-negative integer)
 * @returns A single string with message repeated n times
 */
export function repeatMessage(message: string, n: number): string {
  // Input validation
  if (typeof message !== 'string') {
    throw new Error('message must be a string')
  }

  if (!Number.isInteger(n) || n < 0) {
    throw new Error('n must be a non-negative integer')
  }

  // Base case: if n is 0, return empty string
  if (n === 0) {
    return ''
  }

  // Recursive case: return message + result of repeating (n-1) times
  return message + repeatMessage(message, n - 1)
}

/**
 * Example usage:
 * repeatMessage("Hello", 3) 
 * Returns: "HelloHelloHello"
 * 
 * repeatMessage("Hi", 0)
 * Returns: ""
 * 
 * repeatMessage("Test", 5)
 * Returns: "TestTestTestTestTest"
 */

/**
 * Alternative iterative implementation (for comparison):
 */
export function repeatMessageIterative(message: string, n: number): string {
  if (typeof message !== 'string') {
    throw new Error('message must be a string')
  }

  if (!Number.isInteger(n) || n < 0) {
    throw new Error('n must be a non-negative integer')
  }

  let result = ''
  for (let i = 0; i < n; i++) {
    result += message
  }
  return result
}



