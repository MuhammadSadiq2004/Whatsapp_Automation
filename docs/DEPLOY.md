# Putting Karoobaat online

The website (`frontend`) goes on Vercel. The backend (`backend`) goes on Railway, because it has to run all the time:
it holds the WhatsApp connections and sends campaigns and reminders. The database stays on Supabase.

Type secrets only into Railway's own Variables page. Never put them in GitHub, in Vercel or in a chat.

## Before you start

- The code you want online must be on GitHub, in the `main` branch.
- Railway and Vercel each need access to the GitHub repository. Its owner gives that access when connecting GitHub.
- The migrations in `backend/migrations/` must have run on the database.

## 1. Railway: create the backend

1. Create a project, choose to deploy from GitHub, and pick this repository. The first deploy will fail. That is
   expected: the settings are still missing.
2. In the service's Settings:
   - Root Directory: `/backend`
   - Start command: `node server.js`
   - Healthcheck path: `/health`
   - Replicas: 1. A second copy would take over the WhatsApp connections.
   - Serverless (sleeping): off, on plans that let you choose
3. Attach a volume to the service with the mount path `/data`. It keeps the WhatsApp logins.
4. Under Networking, generate a public domain. Write it down. Below it is called `BACKEND`, for example
   `https://something.up.railway.app`.

## 2. Vercel: create the website

1. Import the same repository.
2. Root Directory: `frontend`. Vercel recognises Next.js by itself.
3. Add one environment variable: `NEXT_PUBLIC_API_URL` = `BACKEND/api`, for example
   `https://something.up.railway.app/api`.
4. Deploy, and write down the main address. Below it is called `WEBSITE`.

The backend address is built into the pages. If it changes, change the variable and deploy again.

## 3. Railway: add the variables

Set these to exactly this:

| Name | Value |
|---|---|
| `NODE_ENV` | `production` |
| `FRONTEND_URL` | `WEBSITE`, with `https://` |
| `PUBLIC_API_URL` | `BACKEND`, without `/api` |
| `CLIENT_IP_HEADER` | `x-real-ip` |
| `WHATSAPP_AUTH_DIR` | `/data/auth_states` |
| `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` | `10` |
| `ADMIN_EMAILS` | the email you log in to Karoobaat with |

Copy these from your own `backend/.env`:

`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`,
`DEFAULT_CURRENCY`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `TOKEN_ENCRYPTION_KEY`, `WHATSAPP_VERIFY_TOKEN`,
`WHATSAPP_APP_SECRET`, `WHATSAPP_GRAPH_VERSION`, `CAMPAIGN_SEND_RATE`, `DEFAULT_COUNTRY_CODE`,
`SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET`

- `TOKEN_ENCRYPTION_KEY` must be the same as before. With another one, saved access tokens can't be read.
- Leave out `PORT` (Railway gives its own), `TRUST_PROXY` and `WEBHOOK_ALLOW_PRIVATE_URLS`.

Deploy. If a setting is unsafe, the log says "Not started" and names it.

## 4. Stop the backend on your own computer

Both would use the same database, and both would send campaigns and reminders. From now on, run only one of them
against this database.

## 5. Check it

1. `BACKEND/health` answers "Server is running".
2. Log in on `WEBSITE`. If the page can't reach the server, `FRONTEND_URL` differs from the address in the browser.
3. Send a message in the test chat.
4. Link WhatsApp again with the QR code: the login on your own computer isn't copied.
5. Deploy the backend once more. WhatsApp must still be connected afterwards. If not, check the volume and
   `WHATSAPP_AUTH_DIR`.

## 6. Tell Meta and Shopify

- Meta, webhook address: `BACKEND/api/webhook/whatsapp`, with the same verify token as `WHATSAPP_VERIFY_TOKEN`.
- Shopify, app address: `WEBSITE`. Allowed redirection address: `WEBSITE/dashboard/shopify`.

## 7. Logins (Supabase Auth)

Supabase keeps the passwords. The `users` table is still the account, matched by email.

**Once, for a database that already has accounts, before deploying this code:** run this in `backend`, first without
`--go` to see what it would do. It can be run again safely.

```
node scripts/move-logins-to-supabase.js --go
```

**Password reset emails.** Supabase's own mailer only reaches your team's addresses, so give it an email service:

1. Supabase > Authentication > Emails > SMTP Settings: enter the service's host, port, user and password.
2. Authentication > URL Configuration: Site URL `WEBSITE`. Add the redirect URLs `WEBSITE/reset-password` and
   `WEBSITE/auth/google`.
3. Name the email service in the privacy page's list.
4. Railway: set `PASSWORD_RESET_EMAILS` to `on`.

**Continue with Google.**

1. Google Cloud console > Google Auth Platform > Clients: create a "Web application" client. Its authorised redirect
   URI is the callback address shown in Supabase > Authentication > Sign In / Providers > Google.
2. Paste the client ID and secret into that Supabase page and switch the provider on.
3. Set the URL Configuration above.
4. Railway: set `GOOGLE_SIGN_IN` to `on`.

The website never talks to Supabase with a key, so it needs no new variable.

## Good to know

- Each new backend version means a short break, because the disk can only belong to one running copy.
- Only the address in `FRONTEND_URL` can log in. Vercel's preview addresses can't.
- With your own domain later: change `FRONTEND_URL`, and the addresses at Shopify. If the backend's address
  changes too, also change `PUBLIC_API_URL`, `NEXT_PUBLIC_API_URL` and the address at Meta.
- Set a spending alert at Railway. At a hard limit, Railway stops the backend and the bots go silent.
