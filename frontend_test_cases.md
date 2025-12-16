# 🖥️ Frontend Test Cases - Step by Step Guide

This guide shows **exactly what to input** on the frontend to test each exam question implementation.

---

## 📍 Page URLs Reference

| Page | URL | Purpose |
|------|-----|---------|
| Scheduler Dashboard | `/dashboard/scheduler` | Main scheduler overview |
| Create Schedule | `/dashboard/scheduler/create` | Create new scheduled message |
| View Messages | `/dashboard/scheduler/messages` | View all scheduled messages |
| Chatbot | `/dashboard/chatbot` | WhatsApp connection & products |
| Orders | `/dashboard/orders` | View & manage orders |

---

## Q4: createSchedule Preconditions

### Page: `/dashboard/scheduler/create`

### Test 4.1: Empty Message Validation
| Step | Action | Input |
|------|--------|-------|
| 1 | Go to URL | `http://localhost:3000/dashboard/scheduler/create` |
| 2 | Select recipient type | Click **"Group"** or **"Individual"** |
| 3 | Select a recipient | Choose any group or enter phone `923001234567` |
| 4 | Leave message empty | Don't type anything in message field |
| 5 | Select time | Pick any future time |
| 6 | Click Submit | Press **"Schedule Message"** button |

**✅ Expected Result:** Error toast: **"Message is required"**

---

### Test 4.2: Empty Recipient Validation
| Step | Action | Input |
|------|--------|-------|
| 1 | Go to URL | `http://localhost:3000/dashboard/scheduler/create` |
| 2 | Type message | `Hello World` |
| 3 | Don't select recipient | Leave recipient empty |
| 4 | Select time | Pick any future time |
| 5 | Click Submit | Press **"Schedule Message"** button |

**✅ Expected Result:** Error toast: **"Please select a recipient"**

---

### Test 4.3: Past Time Validation
| Step | Action | Input |
|------|--------|-------|
| 1 | Go to URL | `http://localhost:3000/dashboard/scheduler/create` |
| 2 | Type message | `Test message` |
| 3 | Select recipient | Choose any group or enter phone |
| 4 | Try to select past time | The datetime picker won't allow past times |

**✅ Expected Result:** Datetime picker only allows future times (min is now + 1 minute)

---

### Test 4.4: All Valid - Success
| Step | Action | Input |
|------|--------|-------|
| 1 | Go to URL | `http://localhost:3000/dashboard/scheduler/create` |
| 2 | Select "Individual" | Click Individual button |
| 3 | Enter phone | `923001234567` |
| 4 | Click "Convert to JID" | Wait for success message |
| 5 | Type message | `Hello! This is a test message.` |
| 6 | Select future time | Pick tomorrow at 10:00 AM |
| 7 | Click Submit | Press **"Schedule Message"** button |

**✅ Expected Result:** 
- Success toast: **"Message scheduled successfully!"**
- Redirects to `/dashboard/scheduler/messages`

---

## Q5: getUpcomingSchedules

### Page: `/dashboard/scheduler/messages`

### Test 5.1: View Only Future Schedules
| Step | Action | Expected |
|------|--------|----------|
| 1 | Go to URL | `http://localhost:3000/dashboard/scheduler/messages` |
| 2 | View list | Only schedules with future `send_time` shown |

**✅ Expected Result:** Past schedules (if any) are filtered out

### Test 5.2: Check Backend Console
```
[getUpcomingSchedules] Filtering schedules...
[getUpcomingSchedules] Found X upcoming schedules
```

---

## Q6: parseOrderMessage

### Page: `/dashboard/chatbot` (via WhatsApp)

### Test 6.1: Send Order via WhatsApp
| Step | Action | Input |
|------|--------|-------|
| 1 | Connect WhatsApp | Scan QR on `/dashboard/chatbot` |
| 2 | Send message from phone | Send to bot: `I want to order 2 Coffee` |

**✅ Expected Result:** 
- Bot parses: quantity=2, product=Coffee
- Order appears on `/dashboard/orders`

### Test 6.2: Complex Order Message
```
WhatsApp Message: "I want to order:
- 3 Coffee
- 2 Tea  
- 1 Cake"
```

**✅ Expected Result:** Bot extracts multiple items

---

## Q10: updateOrderStatus (Immutable)

### Page: `/dashboard/orders`

### Test 10.1: Mark Order Complete
| Step | Action | Input |
|------|--------|-------|
| 1 | Go to URL | `http://localhost:3000/dashboard/orders` |
| 2 | Find pending order | Look for yellow "Pending" badge |
| 3 | Click "Mark as Completed" | Press the green button |

**✅ Expected Result:**
- Status changes to "Completed" (green)
- Backend console shows immutable update log
- Original order data preserved in database

---

## Q13 & Q14: sendScheduledMessage with Logging

### Page: Backend Console (while processing)

### Test 13.1: Watch Step-by-Step Logging
| Step | Action |
|------|--------|
| 1 | Create a schedule for 1 minute in future |
| 2 | Watch backend console |

**✅ Expected Backend Console Output:**
```
[Step 1/5] Validating schedule abc123...
   To: Test User
   Type: individual
   User: test@test.com
[Step 1/5] ✓ PASSED - Schedule validated
[Step 2/5] Preparing message...
   Message length: 50 characters
   Has attachment: No
[Step 2/5] ✓ PASSED
[Step 3/5] Connecting to WhatsApp API...
[Step 3/5] ✓ PASSED - Connected
[Step 4/5] Sending message...
[Step 4/5] ✓ COMPLETED - Message sent
[Step 5/5] Finalizing...
[Step 5/5] ✓ DONE
   Duration: 234ms
   Status: SUCCESS
```

---

## Q18: Schedule Limits (Centralized Constants)

### Page: `/dashboard/scheduler/create`

### Test 18.1: Message Too Long
| Step | Action | Input |
|------|--------|-------|
| 1 | Go to URL | `http://localhost:3000/dashboard/scheduler/create` |
| 2 | Select recipient | Any group or individual |
| 3 | Type very long message | Copy-paste 5000+ characters (type 'a' x 5000) |
| 4 | Select future time | Any future time |
| 5 | Click Submit | Press **"Schedule Message"** button |

**✅ Expected Result:** Error toast: **"Message exceeds maximum length of 4096 characters"**

### Test 18.2: Character Counter
| Step | Action | Expected |
|------|--------|----------|
| 1 | Type in message field | `Hello World` |
| 2 | Look below message box | Shows **"11 characters"** |

**✅ Expected Result:** Character count updates in real-time

### Test 18.3: Verify Limits Used
| Limit | Value | Where Used |
|-------|-------|------------|
| MAX_MESSAGE_LENGTH | 4096 | Message validation |
| MIN_DELAY_SECONDS | 60 | Time picker min |
| MAX_ATTACHMENT_SIZE_MB | 16 | File upload |

---

## Q19: isValidWhatsappNumber

### Page: `/dashboard/scheduler/create`

### Test 19.1: Valid Phone Number
| Step | Action | Input |
|------|--------|-------|
| 1 | Go to URL | `http://localhost:3000/dashboard/scheduler/create` |
| 2 | Select "Individual" | Click Individual button |
| 3 | Enter phone | `923001234567` |
| 4 | Click "Convert to JID" | Press the button |

**✅ Expected Result:** 
- Success toast: **"Phone number converted to JID"**
- Shows: `✓ JID: 923001234567@s.whatsapp.net`

---

### Test 19.2: Invalid Phone - Contains Letters
| Step | Action | Input |
|------|--------|-------|
| 1 | Select "Individual" | Click Individual button |
| 2 | Enter phone | `abc123xyz` |
| 3 | Click "Convert to JID" | Press the button |

**✅ Expected Result:** Error toast: **"Invalid phone number format. Please enter a valid WhatsApp number (10-15 digits)"**

---

### Test 19.3: Invalid Phone - Too Short
| Step | Action | Input |
|------|--------|-------|
| 1 | Select "Individual" | Click Individual button |
| 2 | Enter phone | `12345` |
| 3 | Click "Convert to JID" | Press the button |

**✅ Expected Result:** Error toast: **"Invalid phone number format..."**

---

### Test 19.4: Invalid Phone - Empty
| Step | Action | Input |
|------|--------|-------|
| 1 | Select "Individual" | Click Individual button |
| 2 | Leave phone empty | Don't type anything |
| 3 | Click "Convert to JID" | Press the button |

**✅ Expected Result:** Error toast: **"Please enter a phone number"**

---

### Test 19.5: Valid Formats Table
| Input | Valid? | Result |
|-------|--------|--------|
| `923001234567` | ✅ Yes | Converts to JID |
| `+923001234567` | ✅ Yes | Converts to JID |
| `03001234567` | ✅ Yes | Converts to JID |
| `92-300-1234567` | ✅ Yes | Dashes allowed |
| `abc123` | ❌ No | Error - letters |
| `12345` | ❌ No | Error - too short |
| `` (empty) | ❌ No | Error - empty |

---

## Q21: createOrder with Tests

### Page: WhatsApp → `/dashboard/orders`

### Test 21.1: Create Order via WhatsApp
| Step | Action | Input |
|------|--------|-------|
| 1 | Connect WhatsApp | Scan QR on `/dashboard/chatbot` |
| 2 | Send order message | `order 2 Coffee` |

**✅ Expected Result:**
- Bot confirms order creation
- Order appears on `/dashboard/orders`
- Order status is "Pending"

### Test 21.2: View Order Details
| Field | Expected |
|-------|----------|
| Order ID | Auto-generated UUID |
| Contact | Customer's WhatsApp number |
| Quantity | 2 |
| Status | Pending (yellow) |
| Total Price | Calculated from product price |

---

## 🎯 Complete Testing Flow

### Full Test Scenario: Schedule Creation

```
1. LOGIN
   URL: http://localhost:3000
   Email: your-email@test.com
   Password: your-password

2. NAVIGATE TO SCHEDULER
   URL: http://localhost:3000/dashboard/scheduler

3. CREATE NEW SCHEDULE
   URL: http://localhost:3000/dashboard/scheduler/create
   
   - Select: Individual
   - Phone: 923001234567
   - Click: Convert to JID
   - Message: "Hello! This is a test scheduled message."
   - Time: [Tomorrow 10:00 AM]
   - Click: Schedule Message

4. VERIFY SCHEDULE CREATED
   URL: http://localhost:3000/dashboard/scheduler/messages
   - New schedule should appear in list
   - Status: Pending

5. WATCH BACKEND CONSOLE
   - When time arrives, watch for Q13/Q14 logging
```

---

## 📱 WhatsApp Testing Flow

### Test Order Creation (Q6, Q21)

```
1. CONNECT WHATSAPP
   URL: http://localhost:3000/dashboard/chatbot
   - Click "Connect WhatsApp"
   - Scan QR code with your phone

2. SEND TEST MESSAGE (from your phone)
   Send to the connected number:
   "I want to order 2 Coffee"

3. VERIFY ORDER
   URL: http://localhost:3000/dashboard/orders
   - Order should appear
   - Click "Mark as Completed" to test Q10
```

---

## 📋 Quick Input Reference Table

| Question | Page | Input to Test |
|----------|------|---------------|
| Q4.1 | /scheduler/create | Empty message → Submit |
| Q4.2 | /scheduler/create | No recipient → Submit |
| Q4.3 | /scheduler/create | Past time (blocked by picker) |
| Q5 | /scheduler/messages | View filtered list |
| Q6 | WhatsApp | "order 2 Coffee" |
| Q10 | /orders | Click "Mark as Completed" |
| Q13/Q14 | Backend console | Watch scheduled message process |
| Q18.1 | /scheduler/create | 5000+ character message → Submit |
| Q18.2 | /scheduler/create | Type any message, see char count |
| Q19.1 | /scheduler/create | Phone: `923001234567` → Convert |
| Q19.2 | /scheduler/create | Phone: `abc123` → Convert |
| Q19.3 | /scheduler/create | Phone: `12345` → Convert |
| Q21 | WhatsApp → /orders | Send order, view in dashboard |

---

## 🔍 Validation Error Messages Reference

| Input Error | Error Message Shown |
|-------------|-------------------|
| Empty message | "Message is required" |
| Empty recipient | "Please select a recipient" |
| Past time | Time picker blocks past times |
| Message too long | "Message exceeds maximum length of 4096 characters" |
| Invalid phone (letters) | "Invalid phone number format..." |
| Invalid phone (too short) | "Invalid phone number format..." |
| Empty phone | "Please enter a phone number" |

---

## ✅ Test Checklist

### Scheduler Create Page Tests
- [ ] Q4.1: Submit with empty message
- [ ] Q4.2: Submit without recipient
- [ ] Q4.3: Verify time picker blocks past
- [ ] Q4.4: Create valid schedule
- [ ] Q18.1: Test message length limit
- [ ] Q18.2: Verify character counter
- [ ] Q19.1: Valid phone number
- [ ] Q19.2: Invalid phone (letters)
- [ ] Q19.3: Invalid phone (too short)
- [ ] Q19.4: Empty phone number

### Orders Page Tests
- [ ] Q10: Mark order as completed
- [ ] Q21: View order created via WhatsApp

### Backend Console Tests
- [ ] Q13: Error checking logs
- [ ] Q14: Step-by-step logging
- [ ] Q5: Upcoming schedules filtering

### WhatsApp Tests
- [ ] Q6: Parse order message
- [ ] Q21: Create order via chat

---

---

## Q1: Schedule Class (SRP) - Single Responsibility Principle

### Testing Location: Browser Console

### Test 1.1: Run Demo in Browser Console
| Step | Action |
|------|--------|
| 1 | Open any page in the app |
| 2 | Press `F12` to open DevTools |
| 3 | Go to **Console** tab |
| 4 | Paste and run the code below |

```javascript
// Test Q1: Schedule Class with SRP
import('/src/lib/Schedule.ts').then(m => {
  // Test Schedule object
  const schedule = new m.Schedule(
    'test@test.com',
    'Hello World',
    new Date(Date.now() + 3600000),
    'individual',
    '923001234567@s.whatsapp.net'
  );
  console.log('Schedule created:', schedule);
  console.log('Default status:', schedule.status); // Should be 'pending'
  
  // Test ScheduleStorage (separate class - SRP)
  const storage = new m.ScheduleStorage();
  storage.save(schedule);
  console.log('Saved schedules:', storage.findAll());
  
  // Test ScheduleProcessor (separate class - SRP)
  const processor = new m.ScheduleProcessor();
  console.log('Processor created - handles scheduling logic separately');
});
```

**✅ Expected Result:**
- Schedule object created with `status: 'pending'`
- Three separate classes demonstrate SRP

---

## Q2: Contact Management (OCP) - Open/Closed Principle

### Testing Location: Browser Console

### Test 2.1: Base Contact and Extensions
```javascript
// Test Q2: OCP - Contact can be extended without modification
import('/src/lib/ContactManagement.ts').then(m => {
  // Base Contact
  const contact = new m.Contact('1', 'John', '+923001234567', false, ['customer']);
  console.log('Base Contact:', contact.getDisplayName()); // "John"
  
  // PremiumContact extends Contact (OCP)
  const premium = new m.PremiumContact('2', 'Jane', '+923009999999', 'platinum');
  console.log('Premium Contact:', premium.getDisplayName()); // "⭐ Jane"
  console.log('Discount:', premium.discountPercentage + '%'); // "30%"
  
  // WholesaleContact extends Contact (OCP)
  const wholesale = new m.WholesaleContact('3', 'Bob', '+923008888888', 'ABC Corp', 'TAX123', 50000);
  console.log('Wholesale Contact:', wholesale.getDisplayName()); // "Bob (ABC Corp)"
});
```

### Test 2.2: ContactGroup Aggregation
```javascript
// Test Aggregation relationship
import('/src/lib/ContactManagement.ts').then(m => {
  const manager = new m.ContactManager();
  
  // Add contacts
  manager.addContact(new m.Contact('1', 'John', '+923001111111'));
  manager.addContact(new m.Contact('2', 'Jane', '+923002222222'));
  
  // Create group (Aggregation - contacts exist independently)
  const group = manager.createGroup('VIP Customers');
  manager.addContactToGroup('1', group.id);
  manager.addContactToGroup('2', group.id);
  
  console.log('Group contacts:', manager.getContactsInGroup(group.id));
  console.log('Contact can be in multiple groups - Aggregation demonstrated');
});
```

**✅ Expected Result:**
- PremiumContact/WholesaleContact extend Contact without modifying it
- ContactGroup uses Aggregation (contacts exist independently)

---

## Q3: Architecture Diagram

### Testing Location: `docs/architecture.md`

### Test 3.1: Verify Diagram Components
| Component | Check Present |
|-----------|---------------|
| Frontend (Next.js) | ⬜ |
| Backend API (Node.js + Express) | ⬜ |
| Database (Supabase/PostgreSQL) | ⬜ |
| WhatsApp Integration (Baileys) | ⬜ |
| Queue/Scheduler | ⬜ |
| Data flow arrows | ⬜ |

### Test 3.2: Open the File
```
File Location: d:\Semester5\Whatsapp_Automation\docs\architecture.md
```

---

## Q7: markScheduleSent (Immutable Update)

### Testing Location: Browser Console

### Test 7.1: Verify Immutability
```javascript
// Test Q7: markScheduleSent returns NEW object, doesn't modify original
import('/src/lib/scheduleMutation.ts').then(m => {
  // Create original schedule
  const Schedule = (await import('/src/lib/Schedule.ts')).Schedule;
  const original = new Schedule(
    'test@test.com',
    'Hello',
    new Date(Date.now() + 3600000),
    'individual',
    '923001234567@s.whatsapp.net'
  );
  
  console.log('BEFORE - Original status:', original.status); // 'pending'
  
  // Mark as sent (immutable)
  const updated = m.markScheduleSent(original);
  
  console.log('AFTER - Original status:', original.status); // Still 'pending' ✓
  console.log('AFTER - Updated status:', updated.status);   // 'sent' ✓
  console.log('Different objects?', original !== updated);  // true ✓
});
```

**✅ Expected Result:**
- Original schedule status remains `'pending'`
- Updated schedule status is `'sent'`
- They are different objects

---

## Q9: getBlockedContacts (Filter with Immutability)

### Testing Location: Browser Console

### Test 9.1: Filter Blocked Contacts
```javascript
// Test Q9: getBlockedContacts returns new array
import('/src/lib/contacts.ts').then(m => {
  const contacts = [
    { id: '1', name: 'John', phoneNumber: '+123', isBlocked: false },
    { id: '2', name: 'Jane', phoneNumber: '+456', isBlocked: true },
    { id: '3', name: 'Bob', phoneNumber: '+789', isBlocked: true }
  ];
  
  const blocked = m.getBlockedContacts(contacts);
  
  console.log('Original contacts:', contacts.length); // 3
  console.log('Blocked contacts:', blocked.length);   // 2
  console.log('Blocked names:', blocked.map(c => c.name)); // ['Jane', 'Bob']
  console.log('Original unchanged?', contacts.length === 3); // true ✓
});
```

**✅ Expected Result:**
- Returns only blocked contacts (isBlocked: true)
- Original array is NOT modified

---

## Q10b: Product Categories (Recursion)

### Testing Location: Browser Console

### Test 10b.1: Run Category Demo
```javascript
// Test Q10b: Recursive category traversal
import('/src/lib/categories.ts').then(m => {
  // Run the demo function
  m.demoCategories();
});
```

**✅ Expected Console Output:**
```
=== Categories Demo (Q10b) ===

Category Tree (printCategoryNames):
- Electronics
  - Mobiles
    - Samsung
    - iPhone
    - Xiaomi
  - Laptops
    - Dell
    - HP
    - MacBook
  - Accessories
    - Chargers
    - Cases

All Category Names (getAllCategoryNames):
Electronics, Mobiles, Samsung, iPhone, Xiaomi, Laptops, Dell, HP, MacBook, Accessories, Chargers, Cases

Total Categories (countCategories):
Count: 12

Find "MacBook" (findCategory):
Found: MacBook

Max Depth (getMaxDepth):
Depth: 3

Path to "MacBook" (getCategoryPath):
Path: Electronics > Laptops > MacBook

=== End Categories Demo ===
```

---

## Q11: repeatMessage (Recursion)

### Testing Location: Browser Console

### Test 11.1: Test Recursive Repeat
```javascript
// Test Q11: Recursive repeatMessage
import('/src/lib/messageUtils.ts').then(m => {
  console.log('Repeat "Hello" 0 times:', m.repeatMessage('Hello', 0)); // ""
  console.log('Repeat "Hello" 1 time:', m.repeatMessage('Hello', 1));  // "Hello"
  console.log('Repeat "Hi" 3 times:', m.repeatMessage('Hi', 3));       // "HiHiHi"
  console.log('Repeat "Test" 5 times:', m.repeatMessage('Test', 5));   // "TestTestTestTestTest"
});
```

**✅ Expected Result:**
| Input | Output |
|-------|--------|
| `repeatMessage('Hello', 0)` | `""` |
| `repeatMessage('Hello', 1)` | `"Hello"` |
| `repeatMessage('Hi', 3)` | `"HiHiHi"` |
| `repeatMessage('Test', 5)` | `"TestTestTestTestTest"` |

---

## Q12: countMessages (Threaded Messages Recursion)

### Testing Location: Browser Console

### Test 12.1: Run Threaded Messages Demo
```javascript
// Test Q12: Recursive message counting
import('/src/lib/threadedMessages.ts').then(m => {
  // Run the demo function
  m.demoThreadedMessages();
});
```

**✅ Expected Console Output:**
```
=== Threaded Messages Demo (Q12) ===

Thread Structure (printThread):
[Alice at 10:00:00 AM]: Hello everyone!
  [Bob at 10:05:00 AM]: Hi Alice!
    [Alice at 10:06:00 AM]: How are you doing?
      [Bob at 10:07:00 AM]: I am great, thanks!
  [Charlie at 10:08:00 AM]: Hey there!

Message Count (countMessages):
Total messages: 5

Max Thread Depth (getMaxThreadDepth):
Max depth: 4

All Message Texts (getAllMessageTexts):
  1. "Hello everyone!"
  2. "Hi Alice!"
  3. "How are you doing?"
  4. "I am great, thanks!"
  5. "Hey there!"

=== End Threaded Messages Demo ===
```

---

## Q15: testManyTargets (Bulk Testing)

### Testing Location: Browser Console

### Test 15.1: Create 60 Schedules
```javascript
// Test Q15: Bulk schedule creation
import('/src/lib/Schedule.ts').then(m => {
  const schedules = [];
  
  // Create 60 schedules
  for (let i = 0; i < 60; i++) {
    const schedule = new m.Schedule(
      'test@test.com',
      `Test message ${i + 1}`,
      new Date(Date.now() + 3600000 + (i * 60000)), // Staggered times
      'individual',
      `92300${1000000 + i}@s.whatsapp.net`
    );
    schedule.id = `test-${i}`;
    schedules.push(schedule);
  }
  
  console.log(`Created ${schedules.length} schedules`);
  console.log('First schedule:', schedules[0]);
  console.log('Last schedule:', schedules[59]);
  
  // Test sending all (simulation)
  let successCount = 0;
  let failCount = 0;
  
  schedules.forEach(schedule => {
    if (schedule.sendToJid && schedule.message) {
      successCount++;
    } else {
      failCount++;
    }
  });
  
  console.log(`Results: ${successCount} valid, ${failCount} invalid`);
});
```

**✅ Expected Result:**
- 60 schedules created successfully
- All 60 schedules are valid

---

## Q16: importContactsFromCsv (Code Review)

### Testing Location: Browser Console

### Test 16.1: Run CSV Import Demo
```javascript
// Test Q16: CSV Import with error handling
import('/src/lib/csvImporter.ts').then(m => {
  // Run the demo function
  m.demoCsvImporter();
});
```

**✅ Expected Console Output:**
```
=== CSV Importer Demo (Q16) ===

Input CSV lines:
  1. "John Doe,+923001234567,john@example.com"
  2. "Jane Smith,923009876543,jane@example.com"
  3. "Bob Wilson,03001234567,bob@example.com"
  4. ""
  5. "Invalid Phone,12345"
  6. "Missing Phone"
  7. "Alice Brown,+923005555555"
  8. "Special, Name,+923006666666,special@test.com"
  9. "Letters,abc123phone,test@test.com"

Processing...

[importContactsFromCsv] Line 4: Skipped (empty)
[importContactsFromCsv] Line 5: Skipped - Invalid phone number: "12345"
[importContactsFromCsv] Line 6: Skipped - Not enough fields
[importContactsFromCsv] Line 9: Skipped - Invalid phone number: "abc123phone"

Imported Contacts:
  - John Doe: +923001234567 (john@example.com)
  - Jane Smith: +923009876543 (jane@example.com)
  - Bob Wilson: +923001234567 (bob@example.com)
  - Alice Brown: +923005555555
  - Special, Name: +923006666666 (special@test.com)

=== End CSV Importer Demo ===
```

### Test 16.2: Upload Page (Alternative)
| Step | Action |
|------|--------|
| 1 | Go to `/dashboard/bulk-upload` |
| 2 | Upload a CSV file with contacts |
| 3 | View uploaded documents list |

---

## Q17: createSchedule Split (Function Decomposition)

### Testing Location: Browser Console

### Test 17.1: Test Split Functions
```javascript
// Test Q17: createSchedule split into smaller functions
import('/src/lib/scheduleCreation.ts').then(m => {
  // Step 1: Parse form data
  const formData = {
    message: '  Hello World  ',
    sendTime: '2025-12-20T10:00:00',
    sendToType: 'individual',
    sendToJid: '923001234567@s.whatsapp.net',
    sendToName: 'John'
  };
  
  const parsed = m.parseScheduleFormData(formData);
  console.log('Step 1 - Parsed data:', parsed);
  
  // Step 2: Validate
  const validation = m.validateScheduleForm(parsed);
  console.log('Step 2 - Validation:', validation);
  
  // Step 3: Full flow (if storage available)
  console.log('Functions are split following SRP:');
  console.log('  - parseScheduleFormData()');
  console.log('  - validateScheduleForm()');
  console.log('  - saveSchedule()');
  console.log('  - sendConfirmation()');
  console.log('  - createScheduleFlow() - orchestrates all');
});
```

**✅ Expected Result:**
- Each step has its own function
- Functions are small and focused (SRP)

---

## Q20: filterUpcomingSchedules Tests

### Same as Q5
Refer to [Q5: getUpcomingSchedules](#q5-getupcomingschedules) - same implementation.

---

## 📋 Complete Question Coverage Summary

| Question | Type | Where to Test |
|----------|------|---------------|
| **Q1** | SRP Classes | Browser Console |
| **Q2** | OCP Extension | Browser Console |
| **Q3** | Architecture | `docs/architecture.md` |
| **Q4** | Preconditions | `/scheduler/create` UI |
| **Q5** | Filter Future | `/scheduler/messages` |
| **Q6** | Parse Order | WhatsApp → `/orders` |
| **Q7** | Immutable Update | Browser Console |
| **Q9** | Filter Blocked | Browser Console |
| **Q10** | Immutable Status | `/orders` UI |
| **Q10b** | Recursion Categories | Browser Console |
| **Q11** | Recursion Repeat | Browser Console |
| **Q12** | Recursion Threads | Browser Console |
| **Q13** | Error Checking | Backend Console |
| **Q14** | Step Logging | Backend Console |
| **Q15** | Bulk Testing | Browser Console |
| **Q16** | CSV Import | Browser Console |
| **Q17** | Function Split | Browser Console |
| **Q18** | Limits | `/scheduler/create` UI |
| **Q19** | Phone Validation | `/scheduler/create` UI |
| **Q20** | Filter Tests | Same as Q5 |
| **Q21** | Order Creation | WhatsApp → `/orders` |

---

## 🎯 Quick Testing Cheatsheet

### UI Tests (Click & Type)
```
Q4, Q18, Q19 → /dashboard/scheduler/create
Q5, Q20      → /dashboard/scheduler/messages  
Q10, Q21     → /dashboard/orders
Q6           → WhatsApp chat
```

### Browser Console Tests (Copy & Paste)
```
Q1   → Schedule class demo
Q2   → ContactManagement demo
Q7   → markScheduleSent demo
Q9   → getBlockedContacts demo
Q10b → demoCategories()
Q11  → repeatMessage tests
Q12  → demoThreadedMessages()
Q15  → Bulk schedule creation
Q16  → demoCsvImporter()
Q17  → createSchedule split demo
```

### Backend Console Tests (Watch Output)
```
Q13, Q14 → Watch when schedule processes
Q4, Q21  → Watch precondition logs
```

### Documentation Tests
```
Q3 → Open docs/architecture.md
```

---

*Use this guide to manually test all exam question implementations through the frontend UI.*
