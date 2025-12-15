/**
 * Shared state module - NO DEPENDENCIES on other services
 * Used to share state between whatsappService and schedulerService
 * without creating circular dependencies
 */

// Store captured group JIDs for "get jid" feature
// Map<userEmail, Array<{jid, name}>>
const capturedGroupJids = new Map();

// Store "noting mode" status for users
// Set<userEmail>
const notingModeUsers = new Set();

/**
 * Start noting mode for a user
 */
const startNotingMode = (userEmail) => {
  notingModeUsers.add(userEmail);
  console.log(`📝 [SharedState] Noting mode started for user ${userEmail}`);
  return { success: true, message: 'Noting mode started. Send "get jid" to any group to capture its JID.' };
};

/**
 * Stop noting mode for a user
 */
const stopNotingMode = (userEmail) => {
  notingModeUsers.delete(userEmail);
  console.log(`📝 [SharedState] Noting mode stopped for user ${userEmail}`);
  return { success: true, message: 'Noting mode stopped.' };
};

/**
 * Check if user is in noting mode
 */
const isInNotingMode = (userEmail) => {
  return notingModeUsers.has(userEmail);
};

/**
 * Add a captured group JID for a user
 */
const addCapturedGroupJid = (userEmail, jid, name) => {
  if (!capturedGroupJids.has(userEmail)) {
    capturedGroupJids.set(userEmail, []);
  }
  
  const groups = capturedGroupJids.get(userEmail);
  
  // Check if already captured
  if (groups.some(g => g.jid === jid)) {
    console.log(`📱 [SharedState] Group ${jid} already captured for user ${userEmail}`);
    return { success: false, message: 'Group already captured' };
  }
  
  groups.push({ jid, name });
  console.log(`📱 [SharedState] Captured group JID for user ${userEmail}: ${jid} (${name})`);
  return { success: true, jid, name };
};

/**
 * Get all captured group JIDs for a user
 */
const getCapturedGroupJids = (userEmail) => {
  return capturedGroupJids.get(userEmail) || [];
};

/**
 * Clear captured group JIDs for a user
 */
const clearCapturedGroupJids = (userEmail) => {
  capturedGroupJids.delete(userEmail);
  console.log(`🗑️ [SharedState] Cleared captured groups for user ${userEmail}`);
  return { success: true };
};

module.exports = {
  startNotingMode,
  stopNotingMode,
  isInNotingMode,
  addCapturedGroupJid,
  getCapturedGroupJids,
  clearCapturedGroupJids
};
