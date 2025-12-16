/**
 * Threaded Message Structure (Q12)
 */

/**
 * countMessages - Recursively counts all messages including nested replies
 * 
 * Base Case: Message has no replies → Return 1
 * Recursive Case: Return 1 + sum of counts from all replies
 */
function countMessages(thread) {
  let count = 1;

  if (!thread.replies || thread.replies.length === 0) {
    return count;
  }

  for (const reply of thread.replies) {
    count += countMessages(reply);
  }

  return count;
}

/**
 * getMaxThreadDepth - Returns the maximum depth of nested replies
 */
function getMaxThreadDepth(thread) {
  if (!thread.replies || thread.replies.length === 0) {
    return 1;
  }

  let maxReplyDepth = 0;
  for (const reply of thread.replies) {
    const replyDepth = getMaxThreadDepth(reply);
    if (replyDepth > maxReplyDepth) {
      maxReplyDepth = replyDepth;
    }
  }

  return 1 + maxReplyDepth;
}

/**
 * getAllMessageTexts - Returns flat array of all message texts
 */
function getAllMessageTexts(thread) {
  const texts = [thread.text];

  if (!thread.replies || thread.replies.length === 0) {
    return texts;
  }

  for (const reply of thread.replies) {
    texts.push(...getAllMessageTexts(reply));
  }

  return texts;
}

/**
 * findMessageById - Recursively searches for a message by ID
 */
function findMessageById(thread, id) {
  if (thread.id === id) {
    return thread;
  }

  if (!thread.replies || thread.replies.length === 0) {
    return null;
  }

  for (const reply of thread.replies) {
    const found = findMessageById(reply, id);
    if (found) {
      return found;
    }
  }

  return null;
}

/**
 * printThread - Recursively prints entire thread with indentation
 */
function printThread(thread, depth = 0) {
  const indent = '  '.repeat(depth);
  console.log(`${indent}[${thread.author}]: ${thread.text}`);

  if (!thread.replies || thread.replies.length === 0) {
    return;
  }

  for (const reply of thread.replies) {
    printThread(reply, depth + 1);
  }
}

// Sample threaded conversation
const sampleThread = {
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
};

// Demo function
function demoThreadedMessages() {
  console.log('=== Threaded Messages Demo (Q12) ===\n');
  
  console.log('Thread Structure:');
  printThread(sampleThread);
  
  console.log('\nMessage Count:', countMessages(sampleThread));
  console.log('Max Thread Depth:', getMaxThreadDepth(sampleThread));
  
  console.log('\nAll Message Texts:');
  getAllMessageTexts(sampleThread).forEach((text, i) => console.log(`  ${i + 1}. "${text}"`));
  
  console.log('\nFind Message ID "3":', findMessageById(sampleThread, '3')?.text);
  
  console.log('\n=== End Threaded Messages Demo ===');
}

module.exports = {
  countMessages,
  getMaxThreadDepth,
  getAllMessageTexts,
  findMessageById,
  printThread,
  sampleThread,
  demoThreadedMessages
};
