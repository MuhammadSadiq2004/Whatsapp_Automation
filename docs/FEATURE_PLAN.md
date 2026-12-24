# Feature plan: connectors, bot replies, support dashboard, broadcasts

Status: Phases 0–6 done (2026-12-21). On 2026-12-23 the app was connected to a real Supabase project (migrations 001–007, where 007 locks tables to the backend's secret key) and real Gemini; the test chat, product import, orders and Knowledge Base were checked end to end. Real Meta Cloud API traffic has not been tried yet.

UI pass (2026-12-23): the dashboard home shows real numbers, a setup checklist and recent activity (`GET /api/overview/:user_uuid`, plus `/badges` for the Inbox count in the menu). Products can be added, edited and deleted (`PUT`/`DELETE /api/products/:user_uuid/:product_id`, owner only, validated). Knowledge Base files can be deleted (`DELETE /api/documents/:user_uuid/:document_id`). The Chatbot page has the test chat built in (the old chat-demo page redirects there), Orders has status steps and filters, and Help is a real setup guide.

**Decisions (2026-12-20):**
- The Cloud API is the main transport. Baileys stays for local demos only, with broadcasting turned off.
- "Webhook connector" works in both directions: Meta's webhook into our backend (section 1), and outgoing webhooks from us to each brand's own systems (section 2.6).
- There's no Meta developer app yet. The Cloud API path is built and tested with simulated, correctly signed webhook calls; real credentials go into `backend/.env` later.

The four features asked for:

1. A webhook connector between WhatsApp and the web app
2. A WhatsApp connector, so each brand links its own number
3. Chatbot replies sent back on WhatsApp
4. A dashboard with complaint counts, how many are resolved, which need a human, common customer issues, and sales broadcasts to all of a brand's customers

---

## 1. What the research says

### Two ways to talk to WhatsApp

| | Baileys (what the code uses today) | WhatsApp Cloud API (Meta's official API) |
|---|---|---|
| How it connects | Pretends to be WhatsApp Web, linked by scanning a QR code | HTTPS API; Meta calls our **webhook** for each incoming message |
| Allowed by WhatsApp? | No. It breaks WhatsApp's terms, and numbers that send in bulk get banned | Yes |
| Incoming messages | A socket kept open in our process | A webhook POST, so it survives restarts and scales |
| Replies inside 24h of the customer's last message | Free | Free-form text, free |
| Sales broadcasts | Possible, but a quick way to get the number banned | Only through **pre-approved marketing templates**, billed per message by country |
| Onboarding a brand | Scan a QR code | Meta's **Embedded Signup** popup (the brand logs into Facebook and picks or creates a number); for local development, Meta's free test number |
| Delivery and read receipts | Partial | Webhook `statuses` events: sent, delivered, read, failed |

**Conclusion:** features 1, 2 and 4 (broadcasts) really describe the Cloud API. The "webhook connector" is the Cloud API's way of delivering messages, and broadcasting over Baileys would get brands' numbers banned. Recommendation: put both transports behind one interface. The Cloud API becomes the main one, and Baileys stays only for local demos (section 2.1).

### Webhook rules (Cloud API)

- **GET handshake:** Meta sends `hub.mode=subscribe`, `hub.verify_token`, `hub.challenge`. Reply with the challenge when the token matches. The existing stub already does this.
- **POST deliveries are signed:** the `X-Hub-Signature-256: sha256=<hex>` header is an HMAC-SHA256 of the **raw request body**, keyed with the **app secret**. The raw bytes must be kept before JSON parsing; recomputing from parsed JSON gives the wrong result. The verify token and the app secret are different values. Unsigned or wrongly signed requests must be rejected.
- **Payload:** `entry[].changes[].value` contains `metadata.phone_number_id` (which brand's number was messaged), `contacts[]` (the customer's profile name), `messages[]` (incoming text, button replies and so on) and `statuses[]` (delivery receipts for messages we sent).
- **Answer 200 fast, then process.** Meta retries deliveries, so each message is stored by its `wamid` id and duplicates are skipped.

### Sending

- `POST https://graph.facebook.com/v<version>/<phone_number_id>/messages` with a bearer token, `messaging_product: "whatsapp"`, `to`, and `type: "text"` or `type: "template"`.
- Messages a customer sends to the business are free. Free-form replies inside the 24h service window are free.
- Meta switched to per-message pricing on 2025-07-01. Every marketing template is charged, with no volume discount. Rates are set by country and change over time (Meta has announced another rate update for 2026), so check the pricing page before quoting costs to brands.

### Linking many brands (multi-tenant)

- To act as a platform for many brands, we register as a **Tech Provider** and use **Embedded Signup**. After signup we call the Register API to attach the brand's number to the Cloud API and store its `phone_number_id`, `waba_id` and a business token.
- Each brand pays Meta for its own messages and adds its own payment method; we bill separately for the platform.
- There's a cap on new brands per week. Meta's pages disagree on the number, so check it before any launch.
- A number already used in the WhatsApp Business **app** needs Meta's "Coexistence" flow, not the standard signup.
- **For this project:** start by pasting the `phone_number_id`, `waba_id` and token by hand (or using Meta's test number) on a settings page. Add Embedded Signup later; it needs Meta to approve the app.

---

## 2. Design

### 2.1 One messaging layer, two transports

```
                       ┌──────────────── messagingService ─────────────────┐
Meta webhook ──► /api/webhook/whatsapp ─┐                                   │
                                         ├─► handleInbound(tenant, msg) ──► botPipeline ──► send(tenant, to, payload)
Baileys socket (dev only) ─────────────┘                                   │                    │
                                                                            │        ┌───────────┴───────────┐
                                                                            │   cloudApiTransport    baileysTransport
                                                                            └────────────────────────────────┘
```

- New `services/transports/cloudApi.js` and `services/transports/baileys.js` (most of the current `whatsappService.js` moves here), both offering `send(account, to, message)`.
- New `services/messagingService.js`: `handleInbound()` stores the message, checks for duplicates, and runs the bot unless a human has taken over the conversation. `send()` picks the transport from the brand's `whatsapp_accounts.provider`.
- The tenant is found **from the account that received the message** (`phone_number_id`, or the Baileys socket's owner), never from a guess. This removes today's "use the only open socket" fallback, which could reply from another brand's number.

### 2.2 Bot reply pipeline (feature 3)

Today one Gemini prompt answers in free text or returns order JSON, which we pull out by counting braces. Replace that with **one Gemini call that returns structured JSON** (Gemini's `responseMimeType: "application/json"` plus a `responseSchema`):

```json
{
  "intent": "question | order | complaint | greeting | human_request | other",
  "reply": "text to send the customer",
  "order": { "items": [{ "name": "", "quantity": 1, "unit_price": 0 }] } ,
  "complaint": {
    "category": "delivery | product_quality | wrong_item | payment_refund | pricing | service | other",
    "summary": "one line",
    "severity": "low | medium | high",
    "needs_human": true,
    "reason": "why a human is needed"
  },
  "sentiment": "positive | neutral | negative"
}
```

- **Totals are computed by the server** from the brand's `products` prices, not taken from the model. This closes the gap where a customer could make the bot write an order at any price.
- The prompt includes the **last ~10 messages** of the conversation, so follow-ups like "yes, 2 of those" work.
- One call per message keeps Gemini usage, and its quota errors, the same as today.

### 2.3 Complaints and human handoff (feature 4, support side)

New `tickets` table (one row per complaint, linked to the conversation):

| column | notes |
|---|---|
| id, tenant, conversation_id, contact_phone | |
| category, summary, severity | from the model; categories come from a fixed list so the "common issues" counts group cleanly |
| status | `open` → `in_progress` → `resolved` (`resolved_by`: `bot` or `agent`) |
| needs_human, escalation_reason, escalated_at | |
| created_at, first_response_at, resolved_at | for resolution-time stats |

**When a complaint goes to a human.** Any one of these triggers it, and the rules are plain code, so they don't rely on the model alone:
- The model sets `needs_human`.
- The customer asks for a person ("agent", "human", "manager" and similar words).
- The topic is a refund or payment dispute, or `severity = high`.
- The bot found nothing relevant in the brand's documents for a complaint.
- Three negative messages in a row in the same conversation.

**On escalation:** the conversation gets `bot_paused = true`, so the bot stops replying, and the customer is told a person will follow up. Staff answer from a new **Inbox** page; replies go out through `messagingService.send()`. Resolving the ticket turns the bot back on.

**When the bot counts a complaint as resolved:** it answered from the brand's documents and the customer then confirmed ("thanks", "ok solved"), or there's been no reply for 24h. The fallback can be changed later.

### 2.4 Dashboard (feature 4, numbers)

One endpoint, `GET /api/analytics/support?from&to`, returns:

- **Tiles:** total complaints, resolved, resolution rate, open complaints that need a human, median time to resolve
- **Needs-human queue:** open escalated tickets, oldest first, each with customer, category, summary and wait time, and a link to the Inbox thread
- **Common issues:** counts per category, plus the top 3 most frequent complaint summaries in each
- **Trend:** complaints per day, opened vs. resolved

The frontend replaces the mock `Analytics` component with these. Polling every 30s is enough for now; Supabase Realtime can push updates later.

### 2.5 Sales broadcasts (feature 4, marketing side)

- **`contacts`:** every customer who has ever messaged the brand is added automatically, with name, phone, first and last seen, plus CSV import from the existing Bulk Upload page. Fields `opted_in` and `opted_out_at`. Replying **STOP** opts a customer out, and they are never sent marketing again.
- **Templates:** pulled from Meta (`GET /<waba_id>/message_templates`) and shown with their approval status. A campaign can only use an approved `MARKETING` template.
- **`campaigns` and `campaign_recipients`:** creating a campaign makes one row per opted-in contact (audience: all, or filtered by tag or last-seen date). An in-process worker sends queued rows at a fixed rate. Each row records `wamid` and `status`, and the webhook's `statuses` events move it to sent, delivered, read or failed. The dashboard shows delivered and read rates for each campaign.
- **With Baileys,** broadcasts stay disabled (or capped at a few test numbers) because the number would get banned.

### 2.6 Outgoing webhooks to brands' systems

Lets a brand connect its own CRM, helpdesk or Zapier to events in our app.

- **`webhook_endpoints`** (tenant, url, secret, events[], active) and **`webhook_deliveries`** (endpoint, event, payload, attempt, response_code, status, next_attempt_at).
- **Events:** `message.received`, `order.created`, `ticket.created`, `ticket.escalated`, `ticket.resolved`, `campaign.completed`.
- **Signing:** each request carries `X-Signature: sha256=<HMAC of the raw body using the endpoint's secret>`, plus `X-Event` and `X-Delivery-Id` headers. This is the same scheme Meta uses toward us, so brands can verify that requests really came from us.
- **Delivery:** the event is saved first, then posted by a background worker with a 10s timeout. Failures are retried with growing gaps (1m, 5m, 30m, 2h, 12h), and after 5 failures the delivery is marked failed. An endpoint that keeps failing is switched off automatically.
- **Settings page:** add a URL, pick events, see the secret once, send a test event, and view recent deliveries with their response codes.
- **Safety:** only `https` URLs are accepted, and URLs that resolve to private or localhost addresses are refused, so a brand can't make our server call internal services.

---

## 3. Fix first (the new features depend on these)

1. **Real login tokens.** At login, return a signed token (JWT). A middleware sets `req.tenant` from the token, and every route stops trusting the email in the URL. Without this, the complaints inbox and contact lists would be readable by anyone. The email can stay as the tenant key for now, so no data migration is needed yet.
2. Remove the public `GET /api/register` that lists every user.
3. Fix the "already connected" QR check (`socket.sock.user` → `socket.user`) and the broken web chat in `chatbotController.sendMessage`.
4. Replace the empty `DATABASE_MIGRATION.sql` with one migration file holding all the tables (users, whatsapp_accounts, conversations, messages, tickets, contacts, campaigns, campaign_recipients, products, orders, documents, embeddings).

## 4. Build order

| Phase | What gets built | Done when |
|---|---|---|
| 0 ✅ | Section 3 fixes and the schema migration (`backend/migrations/001_initial_schema.sql`) | Login returns a token, routes reject requests without one, and the migration runs cleanly on a fresh Supabase |
| 1 ✅ | Messaging layer, Cloud API transport, signed webhook, settings page for the account (`migrations/002_whatsapp_cloud_api.sql`) | A message to the Meta test number shows up in the database for the right brand and gets an echo reply |
| 2 ✅ | Structured bot pipeline with conversation history and server-side order totals (`migrations/003_structured_bot.sql`) | Questions are answered from the brand's documents and orders are saved with correct totals, on both transports |
| 3 ✅ | Tickets, escalation rules, bot pause, Inbox page with agent replies and resolve (`migrations/004_tickets.sql`) | A complaint creates a ticket; "I want a human" pauses the bot and the conversation appears in the Inbox |
| 4 ✅ | Support analytics endpoint and dashboard (no migration) | Tiles, queue, common issues and trend match the database |
| 5 ✅ | Contacts, STOP opt-out, template sync, campaigns, send worker, delivery tracking (`migrations/005_campaigns.sql`) | A campaign with an approved template reaches the test recipients and shows delivered and read counts |
| 6 ✅ | Outgoing webhooks: endpoints, signed delivery worker with retries, settings page (`migrations/006_webhooks.sql`) | A test endpoint receives correctly signed `ticket.created` and `order.created` events, and a failing endpoint is retried and then switched off |

Phases 1–2 and 3–4 build on each other; 5 needs only Phase 1; 6 needs Phases 2–3 for its events.

## 5. What you need to set up outside the code

- A Meta developer app with the WhatsApp product added. It includes a free test number and lets you add up to 5 recipient numbers for testing.
- A public HTTPS address for the webhook during development (a tunnel such as ngrok or cloudflared pointed at port 3001).
- `.env` additions: `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_GRAPH_VERSION`, `JWT_SECRET`, and an encryption key for stored access tokens.
- At least one approved marketing template before Phase 5 can be tested end to end.

## Sources

- [Meta: Create a webhook endpoint](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint)
- [Hookdeck: Verify WhatsApp webhooks](https://hookdeck.com/webhooks/whatsapp/verify)
- [Meta: Pricing on the WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing)
- [Meta: Marketing messages pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/marketing-messages/pricing)
- [Meta: Embedded Signup overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/overview/)
- [Meta: Onboarding customers as a Tech Provider](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-customers-as-a-tech-provider)
- [Telnyx: Embedded Signup and Coexistence](https://developers.telnyx.com/docs/messaging/whatsapp/embedded-signup/index)

## Webhooks to your own systems (Phase 6)

Dashboard → **Webhooks**: add up to 10 `https://` URLs, each with the events it wants.

| Event | Sent when |
|---|---|
| `message.received` | a customer sends a WhatsApp message |
| `order.created` | a customer confirms an order |
| `order.status_changed` | the brand changes an order's status |
| `ticket.created` | a complaint or request for a person is recorded |
| `ticket.escalated` | a chat is handed to a person |
| `ticket.resolved` | a ticket is resolved by staff or by the bot |
| `contact.opted_out` / `contact.opted_in` | STOP / START, or the brand changes it |
| `campaign.completed` | a campaign has sent every message (includes its stats) |

**Body:** `{ "id", "event", "created_at", "data" }`. Every endpoint receiving the same event gets the same `id`; receivers should skip ids they've already handled, because delivery is at least once.

**Headers:** `X-Signature: sha256=<HMAC-SHA256 of the raw body with the URL's secret>`, plus `X-Event`, `X-Delivery-Id` and `X-Timestamp`. The page shows a Node.js snippet for checking the signature.

**The secret:** shown once, when the URL is added or a new secret is made. It's stored encrypted with `TOKEN_ENCRYPTION_KEY`.

**Delivery rules:**
- The URL must answer 2xx within 10 seconds. Redirects count as failures and are not followed.
- Failures are retried after 1 min, 5 min, 30 min, 2 h and 12 h, then marked failed.
- If a delivery gives up and the URL hasn't succeeded for over a day, the URL is switched off. Turn it back on from the page; failed deliveries can be sent again by hand.
- Sending happens in the background, so a slow or broken URL never delays replies to customers.

**URLs that are refused:** local and private network addresses, including cloud metadata addresses and names that resolve to private addresses. The address is checked again when connecting, so a name that later points inside the network is still refused. Set `WEBHOOK_ALLOW_PRIVATE_URLS=true` only on a development machine to test against `http://localhost`.

**Not available yet:** the page has "Send test" and a per-URL delivery log, but no search across all deliveries. Old delivery rows are never deleted.

## Contacts, templates and campaigns (Phase 5)

**Contacts** (menu: Contacts):
- Everyone who messages the brand is added and subscribed. Running `005_campaigns.sql` also adds every existing chat customer.
- Replying exactly **STOP** (also "unsubscribe", "opt out", "band karo") unsubscribes them and gets a confirmation, even when a person has taken over the chat. **START** subscribes them again. A sentence that merely contains "stop" goes to the bot as usual.
- CSV import with columns phone, name, tags (separated by `;`). Imported people are subscribed only if the "they agreed" box is ticked.
- Numbers starting with 0 get `DEFAULT_COUNTRY_CODE` (default 92).
- The brand can unsubscribe anyone. A customer who replied STOP can only subscribe again by replying START.

**Templates** (menu: Templates):
- WhatsApp only allows marketing through templates Meta has approved. Create them in WhatsApp Manager, then click **Sync from Meta**.
- Syncing needs the WhatsApp Business Account ID on the connected number (Chatbot page).

**Campaigns** (menu: Campaigns):
- Pick an approved **Marketing** template and fill its placeholders. `{name}` inserts each customer's name.
- Choose the audience (tags, recently active), check the count, then send.
- Sending happens in the background at `CAMPAIGN_SEND_RATE` messages per second (default 20).
- Each card shows sent, delivered, read and failed counts with rates, updated from Meta's delivery receipts. It also explains why messages failed.
- Pause, resume and cancel are available.
- Consent is checked again just before each message, so someone who replies STOP mid-campaign is skipped. If Meta reports that a customer has turned off marketing messages, they are unsubscribed.
- A campaign pauses itself if Meta rejects the access token or the template.
- Campaigns only run on a WhatsApp Business number (Cloud API). They're refused on the QR connection because broadcasting from it gets numbers banned.
- If the server restarts mid-send, the few messages that were in flight are marked failed rather than risk sending twice.
- Meta charges per marketing message, and limits how many customers a new number can message per day (starting around 250). Large campaigns on a new number will see failures until Meta raises the limit.

## Support Analytics page (Phase 4)

Dashboard → **Support Analytics** (it replaces the old page of sample numbers). Data comes from `GET /api/analytics/:email/support?from&to&tz_offset`; the page sends the browser's time zone so days match the brand's calendar.

- **Tiles:** complaints (plus requests for a person), resolved (by the bot vs. your team), resolution rate, chats waiting for a person right now, median time to resolve and to the first staff reply.
- **Waiting for a person:** longest wait first; each row opens that chat in the Inbox.
- **Per day:** tickets opened vs. resolved (hover for numbers, or switch to a table).
- **Common issues:** tickets per category, with the most repeated summaries.
- **Customer mood:** happy / neutral / unhappy share of customer messages.

Counts cover tickets *opened* in the chosen range (7, 30 or 90 days); "waiting now" is always current. The page refreshes every 30 seconds. It reads at most 20,000 tickets or messages per range and says so if that limit is hit.

## How complaints and handoff work since Phase 3

- A complaint opens a ticket (category, summary, severity). A chat has at most one open ticket; later complaints are added to it and can raise its severity.
- A person takes over (the bot is paused for that chat) when any of these is true:
  - the customer asks for a person (also caught by a word list: human, agent, manager, customer service, insaan, kisi se baat, ...);
  - the AI says a person is needed;
  - it is a refund or payment complaint, or a high-severity one;
  - the brand's documents have nothing on the complaint;
  - the customer's last 3 messages were all unhappy.
- When that happens the customer is told a person will reply. While paused, the bot answers nothing and the chat waits in **Inbox → Needs a person**.
- Staff reply from the Inbox; the reply goes out on the same connection the customer used. Meta refuses normal replies more than 24 hours after the customer's last message; the Inbox warns about this, and sending templates comes in Phase 5.
- **Resolve** closes the ticket and turns the bot back on. Staff can also take over or hand back any chat by hand.
- Complaints the bot handled alone are closed when the customer thanks it, or automatically after 24 hours with no reply from the customer.
- The Inbox refreshes every few seconds; it does not push live updates.

## How ordering works since Phase 2

- The AI only names products (by catalog ref) and quantities. The server prices them from the `products` table and replies with the summary; the AI's own wording is not used for order replies.
- The order is saved only after the customer confirms. A plain "YES", "ok" or "haan" confirms without another AI call; "no" or "cancel" drops it. A draft expires after 24 hours.
- Uploading a JSON or CSV catalog with name and price fields adds or updates those products. Re-uploading updates them, and nothing is deleted.
- Set `DEFAULT_CURRENCY` in `.env` for products without a currency field (default "Rs.").
- Stock is not checked or reduced yet.
- The dashboard's test chat runs the same bot but never saves orders.

## Trying Phase 1 with a real WhatsApp number

1. Run `backend/migrations/002_whatsapp_cloud_api.sql` in the Supabase SQL Editor, after 001.
2. In [Meta for Developers](https://developers.facebook.com/apps), create an app of type **Business** and add the **WhatsApp** product. It comes with a free test number; add your own phone as a test recipient.
3. Fill in `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` and `TOKEN_ENCRYPTION_KEY` in `backend/.env` (see `.env.example`) and restart the backend.
4. Expose the backend publicly: `ngrok http 3001`.
5. In Meta's WhatsApp > Configuration page, set the callback URL to `https://<ngrok address>/api/webhook/whatsapp` and the verify token to your `WHATSAPP_VERIFY_TOKEN`, then subscribe to the **messages** field.
6. In the dashboard's Chatbot page, enter the test number's **Phone number ID** and an access token. The temporary token from the API Setup page lasts 24 hours; a system-user token doesn't expire.
7. Send a WhatsApp message from your phone to the test number. The bot replies, and the conversation appears in `chatbot_conversations` and `chatbot_messages`.

