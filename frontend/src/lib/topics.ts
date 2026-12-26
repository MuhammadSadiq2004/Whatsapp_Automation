/**
 * Pages for people who search for one thing the bot does. Only say what the app really does,
 * and give each page its own answer: copies of the features page would not help anyone.
 */
export interface Topic {
  slug: string
  /** In the footer */
  label: string
  metaTitle: string
  description: string
  title: string
  intro: string
  chatTitle: string
  chatText: string
  chat: { from: 'customer' | 'bot'; text: string; urdu?: boolean }[]
  steps: { title: string; text: string }[]
  stepsTitle: string
  faq: { q: string; a: string }[]
}

export const TOPICS: Topic[] = [
  {
    slug: 'shopify',
    label: 'Shopify shops',
    metaTitle: 'WhatsApp Chatbot for Shopify Stores in Pakistan',
    description: 'Connect your Shopify store to a WhatsApp bot. It answers from your products, prices and stock, and creates each WhatsApp order in Shopify.',
    title: 'A WhatsApp bot for your Shopify shop',
    intro: 'Customers ask and order on WhatsApp. Your products, stock and orders stay in Shopify.',
    chatTitle: 'It knows what is in stock',
    chatText: 'Products, prices, stock and photos are copied from Shopify. When the customer confirms, the order is created there and the stock goes down.',
    chat: [
      { from: 'customer', text: 'Is the navy Classic Tee available in large?' },
      { from: 'bot', text: 'Yes, the Classic Tee in navy, large, is in stock for Rs. 1,500. Would you like to order it?' },
      { from: 'customer', text: 'Yes, 2 please' },
      { from: 'bot', text: 'Where should we deliver it?' },
    ],
    stepsTitle: 'How to connect Shopify to WhatsApp',
    steps: [
      { title: 'Create an account', text: 'The free trial has every feature, Shopify included.' },
      { title: 'Approve the connection', text: 'Open Products, click Shopify and approve it in Shopify. We never see your password.' },
      { title: 'Try the test chat', text: 'Ask about your own products before a customer does. Nothing is sent on WhatsApp.' },
      { title: 'Connect your number', text: 'We link your WhatsApp Business number with you, through Meta’s official connection.' },
    ],
    faq: [
      { q: 'Where do I change prices and stock?', a: 'In Shopify only. The changes are copied to the bot, so you keep one list.' },
      { q: 'What happens when I cancel an order?', a: 'Cancel a WhatsApp order in Karoobaat and it is cancelled in Shopify too.' },
      { q: 'Can I use it without Shopify?', a: 'Yes. Add products by hand, import them from your website, or upload a CSV or JSON file.' },
    ],
  },
  {
    slug: 'urdu',
    label: 'Urdu and Roman Urdu',
    metaTitle: 'Urdu WhatsApp Chatbot, Roman Urdu Too',
    description: 'A WhatsApp bot that replies in Urdu, Roman Urdu or English, the way your customer writes. It also understands voice messages and takes orders.',
    title: 'A WhatsApp bot that replies in Urdu',
    intro: 'Your customers write in Urdu, Roman Urdu or English, often all three. The bot answers the way they write.',
    chatTitle: 'Same shop, any language',
    chatText: 'You add your products and policies once, in English if you like. Customers can type or send a voice message.',
    chat: [
      { from: 'customer', text: 'Lahore delivery kitne din mein hoti hai?' },
      { from: 'bot', text: 'Lahore mein delivery 2 se 3 working days mein ho jati hai.' },
      { from: 'customer', text: 'کیا نیلی شرٹ مل جائے گی؟', urdu: true },
      { from: 'bot', text: 'جی ہاں، نیلی شرٹ دستیاب ہے۔ قیمت 1,500 روپے ہے۔', urdu: true },
    ],
    stepsTitle: 'What works in Urdu',
    steps: [
      { title: 'Questions', text: 'Price, stock, sizes and delivery, answered from your own information.' },
      { title: 'Voice messages', text: 'The bot writes them down and answers. You can read what was said in the Inbox.' },
      { title: 'Orders', text: 'The summary and confirmation come in English, Urdu or Roman Urdu, like the customer writes.' },
      { title: 'Your own style', text: 'Friendly, professional, casual or brief, or describe how the bot should talk.' },
    ],
    faq: [
      { q: 'Do I have to translate my products?', a: 'No. Write them once in the language you use. The bot answers in the customer’s language.' },
      { q: 'What if it can’t understand a voice message?', a: 'It asks the customer to send it again or type it.' },
      { q: 'What if it doesn’t know the answer?', a: 'It says so instead of guessing, and offers to pass the chat to you.' },
    ],
  },
  {
    slug: 'orders',
    label: 'Orders and payments',
    metaTitle: 'Take Orders on WhatsApp with JazzCash and Easypaisa',
    description: 'Let customers order inside WhatsApp. The bot asks for the address, confirms the total, and sends your JazzCash, Easypaisa or bank details.',
    title: 'Take orders on WhatsApp, day and night',
    intro: 'The bot writes down the items, asks for the address and confirms the total. You check the payment and send it out.',
    chatTitle: 'From question to confirmed order',
    chatText: 'Totals always use the prices you set. The order is placed only when the customer says yes, and then it is on your Orders page.',
    chat: [
      { from: 'customer', text: '2 classic tees in navy, large' },
      { from: 'bot', text: 'Where should we deliver it?' },
      { from: 'customer', text: 'House 12, Street 4, Lahore' },
      { from: 'bot', text: '2 × Classic Tee, navy, L. Total Rs. 3,000. Reply YES to confirm.' },
    ],
    stepsTitle: 'What happens after the customer says yes',
    steps: [
      { title: 'You get an alert', text: 'Turn alerts on once, and your phone or computer tells you, also while Karoobaat is closed.' },
      { title: 'The customer gets your payment details', text: 'JazzCash, Easypaisa or bank, if you switch it on. The bot asks for a screenshot.' },
      { title: 'You check the money', text: 'The screenshot appears with the order. The bot never marks an order as paid.' },
      { title: 'You send it out', text: 'Add the tracking number and the customer gets it on WhatsApp, within 24 hours of their last message.' },
    ],
    faq: [
      { q: 'Can a customer change the price in the chat?', a: 'No. Whatever they write, the total uses the prices in your product list.' },
      { q: 'Does Karoobaat take a share of my sales?', a: 'No. You pay one price a month, and customers pay you directly.' },
      { q: 'What if a customer never confirms?', a: 'You can switch on a reminder for orders that were not confirmed.' },
    ],
  },
]
