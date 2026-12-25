/**
 * The bot's own messages, the ones the AI doesn't write, in the languages
 * most customers in Pakistan use. Everything missing in one falls back to English.
 *   en: English, roman: Roman Urdu, ur: Urdu
 */

const en = {
  yourOrder: "Here's your order:",
  each: (price) => `${price} each`,
  total: 'Total',
  deliverTo: 'Deliver to:',
  sameAddress: 'same as your last order',
  askAddress: '*Where should we deliver it?* Please send the full address: house and street, area and city.',
  askFullAddress: (part) => `I have "${part}". Please send the full address so the courier can find you: house and street (or a landmark), area and city.`,
  checkAddress: 'Is everything right, including the address?',
  replyYes: 'Reply *YES* to confirm, or tell me what to change.',
  changed: 'Your order has changed since then. This is the latest one:',
  notOpen: 'That order is no longer open. Tell me what you would like and I will start a new one.',
  whatChange: 'What would you like to change? You can change the items, the quantities or the delivery address.',
  quantity: (max) => `Please tell me a quantity between 1 and ${max}.`,
  notFound: "Sorry, I couldn't find that product in our catalog. Could you tell me the exact product name?",
  onlyLeft: (name, left) => `Sorry, we only have ${left} of *${name}* left. How many would you like?`,
  soldOut: (name) => `Sorry, *${name}* is sold out right now. Would you like something else?`,
  cancelled: "No problem, I've cancelled that order. Anything else I can help with?",
  alreadyPlaced: 'That order is already placed.',
  placed: 'Order placed!',
  number: (n) => `Your order number is *${n}*.`,
  processing: "We'll process it shortly. You can ask about it here any time.",
  confirmButton: 'Confirm order', // buttons: 20 characters at most
  changeButton: 'Change something',
  cancelButton: 'Cancel order',
  rephrase: "Sorry, I didn't quite get that. Could you rephrase?",
  found: "Here's what I found:",

  howToPay: 'How to pay',
  sendProof: 'After paying, please send a screenshot of the payment here.',
  orCod: 'Or pay in cash when your order arrives.',
  proofReceived: (n) => `Thank you! We have your picture for order *${n}*. Our team will check the payment and tell you here.`,
  proofFailed: "Sorry, I couldn't open that picture. Please send it again as a photo.",
  proofEnough: (n) => `We already have several pictures for order *${n}*. Our team will check them and tell you here.`,
  paid: (n) => `We have received your payment for order *${n}*. Thank you!`,
  payAgain: (n) => `We couldn't confirm your payment for order *${n}*. Please check it and send a clear screenshot here.`,

  status: {
    confirmed: (n) => `Your order *${n}* is confirmed.`,
    processing: (n) => `Your order *${n}* is being prepared.`,
    shipped: (n) => `Your order *${n}* is out for delivery.`,
    completed: (n) => `Your order *${n}* is complete. Thank you for ordering with us!`,
    cancelled: (n) => `Your order *${n}* has been cancelled. Reply here if you have a question about it.`
  },
  courier: 'Courier',
  tracking: 'Tracking number',

  reminder: 'Your order is waiting and is not placed yet:',
  reminderYes: 'Would you like it? Reply *YES* to place the order or *NO* to cancel it.',

  unsupported: 'Sorry, I can only read text and voice messages for now. Please type your question.',
  voiceFailed: "Sorry, I couldn't understand that voice message. Please send it again or type it.",
  photoSame: 'This looks like the one in your picture:',
  photoSimilar: "I couldn't find exactly this one, but these look similar:",
  photoSoldOut: 'The one in your picture is sold out right now, but these look similar:',
  photoNone: "Sorry, I couldn't find anything like this in our product photos. Tell me what you're looking for and I'll check, or ask for a person.",
  photoOther: 'Thanks for the picture. What would you like to know about it?',
  photoPayment: "Thanks for the picture. I don't see an order of yours that is waiting for a payment. If you have paid for something, tell me and I'll pass it to our team.",
  photoFailed: "Sorry, I couldn't open that picture. Please send it again as a photo, or tell me what you're looking for.",
  busy: "I'm processing many requests right now. Please try again in a minute!",
  error: "I'm having trouble processing your message right now. Please try again later.",
  handoff: "I've passed this to our team. A person will reply to you here as soon as possible.",
  stopped: "You've been unsubscribed and won't receive promotional messages from us. Reply START to subscribe again. You can still message us any time.",
  started: "You're subscribed again and will receive our offers. Reply STOP any time to unsubscribe.",

  lookingFor: 'What are you looking for?',
  listFooter: 'Reply with a number or a name',
  orTellMe: ', or tell me what you need',
  toSeeIt: ' to see it',
  orMore: ', or *more* for the next ones',
  from: (price) => `from ${price}`,
  available: 'Available',
  whichVersion: (name) => `Which *${name}* would you like?`,
  soldOutMark: 'sold out',
  of: 'of'
};

const roman = {
  yourOrder: 'Aap ka order:',
  each: (price) => `${price} fi adad`,
  total: 'Total',
  deliverTo: 'Delivery ka pata:',
  sameAddress: 'wohi jo pichle order mein tha',
  askAddress: '*Order kahan deliver karna hai?* Poora pata bhej dein: ghar aur gali, ilaqa aur sheher.',
  askFullAddress: (part) => `Mere paas "${part}" hai. Poora pata bhej dein taake courier aap tak pahunch sake: ghar aur gali (ya koi mashhoor jagah), ilaqa aur sheher.`,
  checkAddress: 'Kya sab theek hai, pata bhi?',
  replyYes: 'Confirm karne ke liye *YES* likhein, ya batayein kya badalna hai.',
  changed: 'Aap ka order us ke baad badal gaya hai. Ab order yeh hai:',
  notOpen: 'Woh order ab khula nahi hai. Batayein kya chahiye, naya order ban jayega.',
  whatChange: 'Kya badalna hai? Aap cheezein, tadaad ya delivery ka pata badal sakte hain.',
  quantity: (max) => `Tadaad 1 se ${max} ke darmiyan batayein.`,
  notFound: 'Maazrat, yeh cheez hamari list mein nahi mili. Is ka poora naam bata dein?',
  onlyLeft: (name, left) => `Maazrat, *${name}* sirf ${left} bache hain. Aap ko kitne chahiye?`,
  soldOut: (name) => `Maazrat, *${name}* abhi khatam ho gaya hai. Kuch aur dekhna chahenge?`,
  cancelled: 'Koi baat nahi, order cancel kar diya hai. Aur kuch chahiye?',
  alreadyPlaced: 'Yeh order pehle hi ho chuka hai.',
  placed: 'Order ho gaya!',
  number: (n) => `Aap ka order number *${n}* hai.`,
  processing: 'Hum jald is par kaam shuru karenge. Aap kisi bhi waqt yahan is ke baare mein pooch sakte hain.',
  confirmButton: 'Order confirm karein',
  changeButton: 'Kuch badalna hai',
  cancelButton: 'Order cancel karein',
  rephrase: 'Maazrat, samajh nahi aaya. Dobara bata dein?',
  found: 'Yeh mila hai:',

  howToPay: 'Payment ka tareeqa',
  sendProof: 'Payment ke baad us ka screenshot yahan bhej dein.',
  orCod: 'Ya order milne par cash de dein.',
  proofReceived: (n) => `Shukriya! Order *${n}* ke liye aap ki tasveer mil gayi hai. Hamari team payment check kar ke yahan bata degi.`,
  proofFailed: 'Maazrat, tasveer khul nahi saki. Dobara photo ki shakal mein bhej dein.',
  proofEnough: (n) => `Order *${n}* ke liye kai tasveerein mil chuki hain. Hamari team check kar ke yahan bata degi.`,
  paid: (n) => `Order *${n}* ki payment mil gayi hai. Shukriya!`,
  payAgain: (n) => `Order *${n}* ki payment confirm nahi ho saki. Payment dekh kar saaf screenshot yahan bhej dein.`,

  status: {
    confirmed: (n) => `Aap ka order *${n}* confirm ho gaya hai.`,
    processing: (n) => `Aap ka order *${n}* tayyar ho raha hai.`,
    shipped: (n) => `Aap ka order *${n}* delivery ke liye nikal gaya hai.`,
    completed: (n) => `Aap ka order *${n}* mukammal ho gaya hai. Hum se order karne ka shukriya!`,
    cancelled: (n) => `Aap ka order *${n}* cancel ho gaya hai. Koi sawal ho to yahan likh dein.`
  },
  courier: 'Courier',
  tracking: 'Tracking number',

  reminder: 'Aap ka order abhi confirm nahi hua:',
  reminderYes: 'Kya aap yeh lena chahte hain? Order karne ke liye *YES* likhein ya cancel karne ke liye *NO*.',

  unsupported: 'Maazrat, abhi sirf text aur voice message samajh aate hain. Apna sawal likh dein.',
  voiceFailed: 'Maazrat, voice message samajh nahi aaya. Dobara bhej dein ya likh dein.',
  photoSame: 'Aap ki tasveer wali cheez yeh lagti hai:',
  photoSimilar: 'Bilkul yehi cheez nahi mili, lekin yeh is se milti julti hain:',
  photoSoldOut: 'Aap ki tasveer wali cheez abhi khatam ho gayi hai, lekin yeh is se milti julti hain:',
  photoNone: 'Maazrat, hamari tasveeron mein aisi koi cheez nahi mili. Batayein kya chahiye to main dekh leta hoon, ya kisi shakhs se baat karne ka keh dein.',
  photoOther: 'Tasveer ke liye shukriya. Aap is ke baare mein kya poochna chahte hain?',
  photoPayment: 'Tasveer ke liye shukriya. Aap ka koi aisa order nazar nahi aa raha jis ki payment baqi ho. Agar aap payment kar chuke hain to batayein, baat hamari team tak pahunch jayegi.',
  photoFailed: 'Maazrat, tasveer khul nahi saki. Dobara photo ki shakal mein bhej dein, ya batayein kya chahiye.',
  busy: 'Is waqt bohat se messages aa rahe hain. Ek minute baad dobara koshish karein!',
  error: 'Is waqt aap ka message samajhne mein masla aa raha hai. Thori der baad dobara koshish karein.',
  handoff: 'Aap ki baat hamari team tak pahuncha di hai. Koi jald yahan aap ko jawab dega.',
  stopped: 'Aap ko ab hamare offers ke messages nahi aayenge. Dobara shuru karne ke liye START likhein. Aap hamein kabhi bhi message kar sakte hain.',
  started: 'Aap ko ab hamare offers phir se milenge. Band karne ke liye kabhi bhi STOP likhein.',

  lookingFor: 'Aap kya dekhna chahte hain?',
  listFooter: 'Number ya naam likhein',
  orTellMe: ', ya batayein kya chahiye',
  toSeeIt: '',
  orMore: ', ya mazeed ke liye *more* likhein',
  from: (price) => `${price} se shuru`,
  available: 'Dastiyab',
  whichVersion: (name) => `*${name}* mein kaunsa chahiye?`,
  soldOutMark: 'khatam',
  of: '/'
};
const ur = {
  yourOrder: 'آپ کا آرڈر:',
  each: (price) => `فی عدد ${price}`,
  total: 'کل رقم',
  deliverTo: 'ڈیلیوری کا پتہ:',
  sameAddress: 'وہی جو پچھلے آرڈر میں تھا',
  askAddress: '*آرڈر کہاں پہنچانا ہے؟* مکمل پتہ بھیج دیں: گھر اور گلی، علاقہ اور شہر۔',
  askFullAddress: (part) => `میرے پاس "${part}" ہے۔ مکمل پتہ بھیج دیں تاکہ کوریئر آپ تک پہنچ سکے: گھر اور گلی (یا کوئی مشہور جگہ)، علاقہ اور شہر۔`,
  checkAddress: 'کیا سب درست ہے، پتہ بھی؟',
  replyYes: 'تصدیق کے لیے *جی ہاں* لکھیں، یا بتائیں کیا بدلنا ہے۔',
  changed: 'آپ کا آرڈر اس کے بعد بدل گیا ہے۔ اب آرڈر یہ ہے:',
  notOpen: 'وہ آرڈر اب کھلا نہیں ہے۔ بتائیں کیا چاہیے، نیا آرڈر بن جائے گا۔',
  whatChange: 'کیا بدلنا ہے؟ آپ چیزیں، تعداد یا ڈیلیوری کا پتہ بدل سکتے ہیں۔',
  quantity: (max) => `تعداد 1 سے ${max} کے درمیان بتائیں۔`,
  notFound: 'معذرت، یہ چیز ہماری فہرست میں نہیں ملی۔ اس کا پورا نام بتا دیں؟',
  onlyLeft: (name, left) => `معذرت، *${name}* صرف ${left} باقی ہیں۔ آپ کو کتنے چاہئیں؟`,
  soldOut: (name) => `معذرت، *${name}* ابھی ختم ہو گیا ہے۔ کچھ اور دیکھنا چاہیں گے؟`,
  cancelled: 'کوئی بات نہیں، آرڈر منسوخ کر دیا ہے۔ کچھ اور چاہیے؟',
  alreadyPlaced: 'یہ آرڈر پہلے ہی ہو چکا ہے۔',
  placed: 'آرڈر ہو گیا!',
  number: (n) => `آپ کا آرڈر نمبر *${n}* ہے۔`,
  processing: 'ہم جلد اس پر کام شروع کریں گے۔ آپ کسی بھی وقت یہاں اس کے بارے میں پوچھ سکتے ہیں۔',
  confirmButton: 'آرڈر کی تصدیق',
  changeButton: 'کچھ بدلنا ہے',
  cancelButton: 'آرڈر منسوخ کریں',
  rephrase: 'معذرت، سمجھ نہیں آیا۔ دوبارہ بتا دیں؟',
  found: 'یہ ملا ہے:',

  howToPay: 'ادائیگی کا طریقہ',
  sendProof: 'ادائیگی کے بعد اس کا اسکرین شاٹ یہاں بھیج دیں۔',
  orCod: 'یا آرڈر ملنے پر نقد ادا کر دیں۔',
  proofReceived: (n) => `شکریہ! آرڈر *${n}* کے لیے آپ کی تصویر مل گئی ہے۔ ہماری ٹیم ادائیگی چیک کر کے یہاں بتا دے گی۔`,
  proofFailed: 'معذرت، تصویر کھل نہیں سکی۔ دوبارہ تصویر کی شکل میں بھیج دیں۔',
  proofEnough: (n) => `آرڈر *${n}* کے لیے کئی تصویریں مل چکی ہیں۔ ہماری ٹیم چیک کر کے یہاں بتا دے گی۔`,
  paid: (n) => `آرڈر *${n}* کی ادائیگی مل گئی ہے۔ شکریہ!`,
  payAgain: (n) => `آرڈر *${n}* کی ادائیگی کی تصدیق نہیں ہو سکی۔ ادائیگی دیکھ کر صاف اسکرین شاٹ یہاں بھیج دیں۔`,

  status: {
    confirmed: (n) => `آپ کے آرڈر *${n}* کی تصدیق ہو گئی ہے۔`,
    processing: (n) => `آپ کا آرڈر *${n}* تیار ہو رہا ہے۔`,
    shipped: (n) => `آپ کا آرڈر *${n}* ڈیلیوری کے لیے نکل گیا ہے۔`,
    completed: (n) => `آپ کا آرڈر *${n}* مکمل ہو گیا ہے۔ ہم سے آرڈر کرنے کا شکریہ!`,
    cancelled: (n) => `آپ کا آرڈر *${n}* منسوخ ہو گیا ہے۔ کوئی سوال ہو تو یہاں لکھ دیں۔`
  },
  courier: 'کوریئر',
  tracking: 'ٹریکنگ نمبر',

  reminder: 'آپ کے آرڈر کی ابھی تصدیق نہیں ہوئی:',
  reminderYes: 'کیا آپ یہ لینا چاہتے ہیں؟ آرڈر کرنے کے لیے *جی ہاں* لکھیں یا منسوخ کرنے کے لیے *نہیں*۔',

  unsupported: 'معذرت، ابھی صرف تحریری اور وائس میسج سمجھ آتے ہیں۔ اپنا سوال لکھ دیں۔',
  voiceFailed: 'معذرت، وائس میسج سمجھ نہیں آیا۔ دوبارہ بھیج دیں یا لکھ دیں۔',
  photoSame: 'آپ کی تصویر والی چیز یہ لگتی ہے:',
  photoSimilar: 'بالکل یہی چیز نہیں ملی، لیکن یہ اس سے ملتی جلتی ہیں:',
  photoSoldOut: 'آپ کی تصویر والی چیز ابھی ختم ہو گئی ہے، لیکن یہ اس سے ملتی جلتی ہیں:',
  photoNone: 'معذرت، ہماری تصویروں میں ایسی کوئی چیز نہیں ملی۔ بتائیں کیا چاہیے تو دیکھ لیتے ہیں، یا کسی شخص سے بات کرنے کا کہہ دیں۔',
  photoOther: 'تصویر کے لیے شکریہ۔ آپ اس کے بارے میں کیا پوچھنا چاہتے ہیں؟',
  photoPayment: 'تصویر کے لیے شکریہ۔ آپ کا کوئی ایسا آرڈر نظر نہیں آ رہا جس کی ادائیگی باقی ہو۔ اگر آپ ادائیگی کر چکے ہیں تو بتائیں، بات ہماری ٹیم تک پہنچ جائے گی۔',
  photoFailed: 'معذرت، تصویر کھل نہیں سکی۔ دوبارہ تصویر کی شکل میں بھیج دیں، یا بتائیں کیا چاہیے۔',
  busy: 'اس وقت بہت سے پیغامات آ رہے ہیں۔ ایک منٹ بعد دوبارہ کوشش کریں!',
  error: 'اس وقت آپ کا پیغام سمجھنے میں مسئلہ آ رہا ہے۔ تھوڑی دیر بعد دوبارہ کوشش کریں۔',
  handoff: 'آپ کی بات ہماری ٹیم تک پہنچا دی ہے۔ کوئی جلد یہاں آپ کو جواب دے گا۔',
  stopped: 'آپ کو اب ہماری آفرز کے پیغامات نہیں آئیں گے۔ دوبارہ شروع کرنے کے لیے START لکھیں۔ آپ ہمیں کبھی بھی پیغام بھیج سکتے ہیں۔',
  started: 'آپ کو اب ہماری آفرز پھر سے ملیں گی۔ بند کرنے کے لیے کبھی بھی STOP لکھیں۔',

  lookingFor: 'آپ کیا دیکھنا چاہتے ہیں؟',
  listFooter: 'نمبر یا نام لکھیں',
  orTellMe: '، یا بتائیں کیا چاہیے',
  toSeeIt: '',
  orMore: '، یا مزید کے لیے *more* لکھیں',
  from: (price) => `${price} سے شروع`,
  available: 'دستیاب',
  whichVersion: (name) => `*${name}* میں کون سا چاہیے؟`,
  soldOutMark: 'ختم',
  of: '/'
};

const LANGUAGES = { en, roman: { ...en, ...roman }, ur: { ...en, ...ur } };

/** The messages in one language; anything unknown gets English. */
const textsFor = (language) => (Object.hasOwn(LANGUAGES, language || '') ? LANGUAGES[language] : en);

const codeOf = (name) => (/roman/i.test(name || '') ? 'roman' : /urdu/i.test(name || '') ? 'ur' : name ? 'en' : null);

/**
 * The chat's language after a message. A word or two ("2 tees", "ok") says
 * little about it, so the chat then stays in the language it was in.
 */
const nextLanguage = (previous, aiLanguage, body) => {
  const now = codeOf(aiLanguage);
  const words = String(body).match(/\p{L}{2,}/gu) || [];
  if (!now) return previous || 'en';
  return previous && words.length < 3 && !/\p{Script=Arabic}/u.test(body) ? previous : now;
};

module.exports = { textsFor, nextLanguage, LANGUAGES };
