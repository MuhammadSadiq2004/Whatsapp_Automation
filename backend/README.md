# Karoobaat backend

Express server between the dashboard, WhatsApp, Shopify and the Supabase database.

## Start it

1. Node.js 20 or newer, and a Supabase project.
2. In Supabase's SQL Editor, run every file in `migrations/` in order, starting with `001_initial_schema.sql`.
   Each one can be run again safely.
3. `cp .env.example .env` and fill it in. The file explains every setting. Use Supabase's **secret** key; the public
   one has no access to the tables.
4. `npm install`, then `npm run dev` (restarts when code changes) or `npm start`.

It runs on `http://localhost:3001`; `GET /health` answers when it is up.

## Tests

`npm test` takes about two minutes. The tests use a temporary in-memory database and a fake WhatsApp API, so they need
no `.env`, never touch real data and send no real messages.

## Plans and payments

Works after `migrations/015_billing.sql` has run. Before that, nothing is limited. The Growth plan also needs
`migrations/017_growth_plan.sql`.

- Prices, messages per plan and the size of the free trial: `config/plans.json`. The website has its own copy in `frontend/src/lib/plans.json`; change both (a test checks they are equal).
- Put your own login email in `ADMIN_EMAILS` in `.env`. That account then gets a "Billing admin" page, to approve payments, make promo codes, change a shop's plan, and write down how shops pay you.
- One bot answer or one campaign message counts as one. When the time or the messages run out, the bot and campaigns pause; the Inbox keeps working.
- There is no payment gateway yet. When you add one, it should save the payment and then call the database function `billing_approve`, as the admin page does.

## Finding products by picture

Works after `migrations/016_photo_search.sql` has run, for shops that switch it on under Products > Settings.

- The server reads new and changed product photos in the background, about 60 a minute, with Google's
  `gemini-embedding-2`. Only JPEG and PNG up to 5 MB. A photo that fails is tried five times.
- A customer's picture is compared with that shop's photos only. The AI then looks at the closest five and decides
  which are the same, similar or neither. It also tells a payment screenshot from a product photo.
- A customer's picture counts as one message, like text. The dashboard's test chat isn't counted, so it takes
  50 pictures a day per shop. A restart of the server starts that count again.
- Use a paid Gemini key for real customers: Google may use what is sent with a free one to improve its products.

## How the bot finds products

`services/productSearchService.js` picks the products the AI sees. Up to 80 are all sent. A bigger shop is searched by
the words of the message and chat, category and budget; if the AI's own words for it ("joote" is "shoes") find
something better, it answers a second time. Sizes and colours of one product count as one.

## Alerts for the shop owner

Works after `migrations/018_owner_alerts.sql` has run. The owner turns alerts on per device, and gets one for a new
order and when a customer needs a person. The signing key comes from `TOKEN_ENCRYPTION_KEY`, so there is nothing to set.

## On a public server

Step by step for Railway and Vercel: `docs/DEPLOY.md`.

The server refuses to start when the first four are wrong.

- `NODE_ENV=production`
- `FRONTEND_URL` is the website's `https://` address. Only that site may call this server from a browser.
- `TRUST_PROXY` is the number of proxies in front of this server (usually 1, or 0 for none). With a wrong number,
  the limits on login attempts count the wrong visitor. On a host that gives the address in its own header, set
  `CLIENT_IP_HEADER` instead (Railway: `x-real-ip`).
- `WEBHOOK_ALLOW_PRIVATE_URLS` is not `true`.
- Put it behind https (nginx, Caddy or your host does this).
- Run **one** copy of it. WhatsApp logins, limits and the campaign sender live in this one process. A second copy
  would take over the WhatsApp connection.
- Keep `auth_states/` on a disk that survives a restart. It holds the logins of WhatsApp numbers linked by QR code:
  anyone who has these files can read and send as that number.
- Use something that starts it again when it stops (systemd, pm2, or your host). It stops cleanly on SIGTERM.
- Keep `TOKEN_ENCRYPTION_KEY` safe and unchanged. Without it, every shop must enter its access tokens again.
- Build the frontend with `NEXT_PUBLIC_API_URL` set to this server's public address ending in `/api`.
