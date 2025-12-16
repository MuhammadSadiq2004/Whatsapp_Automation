/**
 * Threaded Message Structure
 * Q12: countMessages - Recursively counts all messages including nested replies
 */

export interface ThreadedMessage {
  id: string
  text: string
  author: string
  timestamp: Date
  replies: ThreadedMessage[]
}

/**
 * countMessages - Recursively counts all messages including nested replies
 * 
 * Base Case: Message has no replies (replies.length === 0) → Return 1
 * Recursive Case: Return 1 + sum of counts from all replies
 * 
 * @param thread - The root message to count from
 * @returns Total count of messages in the thread
 */
export function countMessages(thread: ThreadedMessage): number {
  // Start with 1 for the current message
  let count = 1

  // Base case: no replies
  if (!thread.replies || thread.replies.length === 0) {
    return count
  }

  // Recursive case: count all replies
  for (const reply of thread.replies) {
    count += countMessages(reply)
  }

  return count
}

/**
 * getMaxThreadDepth - Returns the maximum depth of nested replies
 * 
 * @param thread - Root message
 * @returns Maximum nesting depth (root = 1)
 */
export function getMaxThreadDepth(thread: ThreadedMessage): number {
  // Base case: no replies
  if (!thread.replies || thread.replies.length === 0) {
    return 1
  }

  // Recursive case: find max depth among replies
  let maxReplyDepth = 0
  for (const reply of thread.replies) {
    const replyDepth = getMaxThreadDepth(reply)
    if (replyDepth > maxReplyDepth) {
      maxReplyDepth = replyDepth
    }
  }

  return 1 + maxReplyDepth
}

/**
 * getAllMessageTexts - Returns flat array of all message texts
 * 
 * @param thread - Root message
 * @returns Array of all message texts
 */
export function getAllMessageTexts(thread: ThreadedMessage): string[] {
  // Start with current message text
  const texts: string[] = [thread.text]

  // Base case: no replies
  if (!thread.replies || thread.replies.length === 0) {
    return texts
  }

  // Recursive case: add texts from all replies
  for (const reply of thread.replies) {
    texts.push(...getAllMessageTexts(reply))
  }

  return texts
}

/**
 * findMessageById - Recursively searches for a message by ID
 * 
 * @param thread - Root message to search from
 * @param id - ID to search for
 * @returns Found message or undefined
 */
export function findMessageById(thread: ThreadedMessage, id: string): ThreadedMessage | undefined {
  // Check current message
  if (thread.id === id) {
    return thread
  }

  // Base case: no replies
  if (!thread.replies || thread.replies.length === 0) {
    return undefined
  }

  // Recursive case: search in replies
  for (const reply of thread.replies) {
    const found = findMessageById(reply, id)
    if (found) {
      return found
    }
  }

  return undefined
}

/**
 * printThread - Recursively prints entire thread with indentation
 * 
 * @param thread - Root message
 * @param depth - Current indentation depth
 */
export function printThread(thread: ThreadedMessage, depth: number = 0): void {
  const indent = '  '.repeat(depth)
  const dateStr = thread.timestamp.toLocaleTimeString()
  console.log(`${indent}[${thread.author} at ${dateStr}]: ${thread.text}`)

  // Base case: no replies
  if (!thread.replies || thread.replies.length === 0) {
    return
  }

  // Recursive case: print all replies
  for (const reply of thread.replies) {
    printThread(reply, depth + 1)
  }
}

/**
 * getMessagesByAuthor - Recursively finds all messages by a specific author
 * 
 * @param thread - Root message
 * @param author - Author name to filter by
 * @returns Array of messages by the author
 */
export function getMessagesByAuthor(thread: ThreadedMessage, author: string): ThreadedMessage[] {
  const messages: ThreadedMessage[] = []

  // Check current message
  if (thread.author === author) {
    messages.push(thread)
  }

  // Base case: no replies
  if (!thread.replies || thread.replies.length === 0) {
    return messages
  }

  // Recursive case: check all replies
  for (const reply of thread.replies) {
    messages.push(...getMessagesByAuthor(reply, author))
  }

  return messages
}

// Sample threaded conversation for testing
export const sampleThread: ThreadedMessage = {
  id: '1',
  text: 'Hello everyone!',
  author: 'Alice',
  timestamp: new Date('2024-01-15T10:00:00'),
  replies: [
    {
      id: '2',
      text: 'Hi Alice!',
      author: 'Bob',
      timestamp: new Date('2024-01-15T10:05:00'),
      replies: [
        {
          id: '3',
          text: 'How are you doing?',
          author: 'Alice',
          timestamp: new Date('2024-01-15T10:06:00'),
          replies: [
            {
              id: '5',
              text: 'I am great, thanks!',
              author: 'Bob',
              timestamp: new Date('2024-01-15T10:07:00'),
              replies: []
            }
          ]
        }
      ]
    },
    {
      id: '4',
      text: 'Hey there!',
      author: 'Charlie',
      timestamp: new Date('2024-01-15T10:08:00'),
      replies: []
    }
  ]
}

// Demo function to test threaded messages
export function demoThreadedMessages(): void {
  console.log('=== Threaded Messages Demo (Q12) ===\n')
  
  // Print the thread
  console.log('Thread Structure (printThread):')
  printThread(sampleThread)
  
  // Count messages
  console.log('\nMessage Count (countMessages):')
  console.log(`Total messages: ${countMessages(sampleThread)}`)
  
  // Get max depth
  console.log('\nMax Thread Depth (getMaxThreadDepth):')
  console.log(`Max depth: ${getMaxThreadDepth(sampleThread)}`)
  
  // Get all texts
  console.log('\nAll Message Texts (getAllMessageTexts):')
  const texts = getAllMessageTexts(sampleThread)
  texts.forEach((text, i) => console.log(`  ${i + 1}. "${text}"`))
  
  // Find message by ID
  console.log('\nFind Message ID "3" (findMessageById):')
  const found = findMessageById(sampleThread, '3')
  console.log(`Found: "${found?.text}" by ${found?.author}`)
  
  // Get messages by author
  console.log('\nMessages by Alice (getMessagesByAuthor):')
  const aliceMessages = getMessagesByAuthor(sampleThread, 'Alice')
  aliceMessages.forEach(m => console.log(`  - "${m.text}"`))
  
  console.log('\n=== End Threaded Messages Demo ===')
}
