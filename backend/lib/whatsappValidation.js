/**
 * WhatsApp Number Validation (Q19)
 */

/**
 * isValidWhatsappNumber - Validates WhatsApp phone numbers
 */
function isValidWhatsappNumber(number) {
  if (!number) return false;
  if (typeof number !== 'string') return false;
  
  const cleaned = number.trim();
  if (cleaned.length === 0) return false;
  
  const normalized = cleaned.replace(/[\s\-\(\)\.]/g, '');
  
  // Check for letters (invalid)
  if (/[a-zA-Z]/.test(normalized)) return false;
  
  const digitsOnly = normalized.replace(/\D/g, '');
  
  // 10-15 digits for international numbers
  if (digitsOnly.length < 10) return false;
  if (digitsOnly.length > 15) return false;
  
  // Must start with 1-9 (country codes don't start with 0)
  if (!/^\+?[1-9]\d{9,14}$/.test(normalized)) return false;
  
  return true;
}

/**
 * isValidPakistaniNumber - Validates Pakistani WhatsApp numbers
 */
function isValidPakistaniNumber(number) {
  if (!isValidWhatsappNumber(number)) return false;
  
  const normalized = number.replace(/[\s\-\(\)\.+]/g, '');
  
  if (normalized.startsWith('92') && normalized.length === 12) return true;
  if (normalized.startsWith('0') && normalized.length === 11) return true;
  
  return false;
}

/**
 * formatWhatsappNumber - Formats number for WhatsApp API
 */
function formatWhatsappNumber(number) {
  if (!number) return '';
  
  let digits = number.replace(/\D/g, '');
  
  // Handle Pakistani numbers starting with 0
  if (digits.startsWith('0') && digits.length === 11) {
    digits = '92' + digits.substring(1);
  }
  
  return digits;
}

/**
 * toWhatsappJid - Converts phone number to WhatsApp JID
 */
function toWhatsappJid(number) {
  const formatted = formatWhatsappNumber(number);
  return `${formatted}@s.whatsapp.net`;
}

/**
 * Run validation tests (Q19)
 */
function runValidationTests() {
  console.log('=== WhatsApp Validation Tests (Q19) ===\n');
  
  const testCases = [
    // Valid
    { input: '+923001234567', expected: true, desc: 'Valid Pakistani with +' },
    { input: '923001234567', expected: true, desc: 'Valid Pakistani without +' },
    { input: '+14155551234', expected: true, desc: 'Valid US number' },
    { input: '92 300 1234567', expected: true, desc: 'Valid with spaces' },
    
    // Invalid
    { input: '12345', expected: false, desc: 'Too short' },
    { input: 'abc123', expected: false, desc: 'Contains letters' },
    { input: '', expected: false, desc: 'Empty string' },
    { input: null, expected: false, desc: 'Null value' },
    { input: '0000000000', expected: false, desc: 'Starts with 0' },
  ];
  
  let passed = 0;
  let failed = 0;
  
  for (const test of testCases) {
    const result = isValidWhatsappNumber(test.input);
    const status = result === test.expected;
    
    if (status) {
      passed++;
      console.log(`✅ ${test.desc}: "${test.input}" → ${result}`);
    } else {
      failed++;
      console.log(`❌ ${test.desc}: "${test.input}" → ${result} (expected ${test.expected})`);
    }
  }
  
  console.log(`\nResults: ${passed} passed, ${failed} failed`);
  
  // Formatting tests
  console.log('\n--- Formatting Tests ---');
  console.log(`formatWhatsappNumber("+923001234567") = "${formatWhatsappNumber('+923001234567')}"`);
  console.log(`formatWhatsappNumber("03001234567") = "${formatWhatsappNumber('03001234567')}"`);
  console.log(`toWhatsappJid("+923001234567") = "${toWhatsappJid('+923001234567')}"`);
  
  console.log('\n=== End WhatsApp Validation Tests ===');
}

module.exports = {
  isValidWhatsappNumber,
  isValidPakistaniNumber,
  formatWhatsappNumber,
  toWhatsappJid,
  runValidationTests
};
