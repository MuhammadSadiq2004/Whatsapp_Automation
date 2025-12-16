/**
 * CSV Importer for Contacts (Q16)
 */

/**
 * importContactsFromCsv - Import contacts from CSV lines
 * 
 * Code Review Checklist:
 * ✅ Clear variable names
 * ✅ Handle empty lines
 * ✅ Skip invalid phone numbers
 * ✅ Don't crash on bad input
 */
function importContactsFromCsv(lines) {
  if (!lines || !Array.isArray(lines)) {
    console.warn('[importContactsFromCsv] Invalid input: lines is not an array');
    return [];
  }

  const importedContacts = [];
  const skippedLines = [];

  console.log(`[importContactsFromCsv] Processing ${lines.length} lines...`);

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex];
    const lineNumber = lineIndex + 1;

    // Skip empty lines
    if (!line || line.trim().length === 0) {
      continue;
    }

    const parts = line.split(',').map(part => part.trim());
    
    if (parts.length < 2) {
      console.warn(`[importContactsFromCsv] Line ${lineNumber}: Skipped - not enough fields`);
      skippedLines.push({ lineNumber, reason: 'Not enough fields' });
      continue;
    }

    const [name, phoneNumber, email] = parts;

    if (!name || name.length === 0) {
      console.warn(`[importContactsFromCsv] Line ${lineNumber}: Skipped - missing name`);
      skippedLines.push({ lineNumber, reason: 'Missing name' });
      continue;
    }

    if (!isValidPhoneNumber(phoneNumber)) {
      console.warn(`[importContactsFromCsv] Line ${lineNumber}: Skipped - invalid phone: ${phoneNumber}`);
      skippedLines.push({ lineNumber, reason: `Invalid phone: ${phoneNumber}` });
      continue;
    }

    try {
      const contact = {
        id: `imported-${Date.now()}-${lineIndex}`,
        name: name.trim(),
        phoneNumber: normalizePhoneNumber(phoneNumber),
        isBlocked: false,
        email: email && email.length > 0 ? email.trim() : null
      };
      importedContacts.push(contact);
    } catch (error) {
      console.warn(`[importContactsFromCsv] Line ${lineNumber}: Error - ${error.message}`);
      skippedLines.push({ lineNumber, reason: error.message });
    }
  }

  console.log(`[importContactsFromCsv] Import complete:`);
  console.log(`  - Imported: ${importedContacts.length}`);
  console.log(`  - Skipped: ${skippedLines.length}`);

  return importedContacts;
}

/**
 * isValidPhoneNumber - Validates phone number format
 */
function isValidPhoneNumber(phone) {
  if (!phone) return false;
  const cleaned = phone.replace(/[\s\-\(\)\.]/g, '');
  if (!/^\+?\d+$/.test(cleaned)) return false;
  const digitsOnly = cleaned.replace(/\D/g, '');
  return digitsOnly.length >= 10 && digitsOnly.length <= 15;
}

/**
 * normalizePhoneNumber - Normalizes phone number to standard format
 */
function normalizePhoneNumber(phone) {
  let cleaned = phone.replace(/[\s\-\(\)\.]/g, '');
  
  // Handle Pakistan numbers starting with 0
  if (cleaned.startsWith('0')) {
    cleaned = '92' + cleaned.substring(1);
  }
  
  if (!cleaned.startsWith('+')) {
    cleaned = '+' + cleaned;
  }
  
  return cleaned;
}

/**
 * exportContactsToCsv - Export contacts to CSV format
 */
function exportContactsToCsv(contacts) {
  const header = 'Name,Phone Number,Email';
  const lines = contacts.map(contact => {
    const name = contact.name.includes(',') ? `"${contact.name}"` : contact.name;
    return `${name},${contact.phoneNumber},${contact.email || ''}`;
  });
  
  return [header, ...lines].join('\n');
}

// Demo function
function demoCsvImporter() {
  console.log('=== CSV Importer Demo (Q16) ===\n');
  
  const csvLines = [
    'John Doe,+923001234567,john@example.com',
    'Jane Smith,923009876543,jane@example.com',
    'Bob Wilson,03001234567,bob@example.com',
    '',
    'Invalid Phone,12345',
    'Missing Phone',
    'Alice Brown,+923005555555',
    'Letters,abc123phone,test@test.com',
  ];
  
  console.log('Input CSV lines:');
  csvLines.forEach((line, i) => console.log(`  ${i + 1}. "${line}"`));
  
  console.log('\nProcessing...\n');
  
  const contacts = importContactsFromCsv(csvLines);
  
  console.log('\nImported Contacts:');
  contacts.forEach(contact => {
    console.log(`  - ${contact.name}: ${contact.phoneNumber}`);
  });
  
  console.log('\n=== End CSV Importer Demo ===');
}

module.exports = {
  importContactsFromCsv,
  isValidPhoneNumber,
  normalizePhoneNumber,
  exportContactsToCsv,
  demoCsvImporter
};
