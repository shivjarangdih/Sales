# Aditya Decor — Cloudflare Workers + D1 Backend

Free-tier serverless SQL API backend (zero external runtime dependencies) designed to connect directly to the `aditya-decor.pages.dev` frontend.

## Features
- **Cloudflare D1 (SQLite)** database (`aditya-decor-db`) storing all users, roles, products, orders, tracking timelines, billing documents, invoice templates, email settings, OTP tokens, and audit logs.
- **Web Crypto Security**: PBKDF2-SHA256 (100k iterations) password hashing, HS256 JWT tokens, CSPRNG 6-digit OTPs, SHA-256 OTP hashing, and timing-safe comparisons.
- **Optional Live Email Delivery**: Set `RESEND_API_KEY` as a Worker secret to send real external emails for OTPs, orders, invoices, and alerts. Without it, emails are still logged cleanly to D1 `email_logs`.
- **Observability Enabled**: Workers Logs & Traces are enabled in `cloudflare.config.ts`.

## One-Time Setup & Deploy (using official `cf` CLI)

```powershell
# 1. Install Cloudflare's official CLI (Node 22.18+)
npm install --global cf

# 2. Sign in to your Cloudflare account
cf auth login

# 3. Create the D1 database
cf d1 create aditya-decor-db

# 4. Copy the returned database UUID into cloudflare.config.ts (id: "<UUID>") if desired,
#    then apply schema and seed data:
cf d1 raw aditya-decor-db --file ./schema.sql
cf d1 raw aditya-decor-db --file ./seed.sql

# 5. Deploy the Worker API
cd worker
cf deploy

# 6. Set encrypted server-only secrets (NEVER put these in frontend!)
npx wrangler secret put JWT_SECRET --name aditya-decor-api
# Optional (for real external inbox delivery):
npx wrangler secret put RESEND_API_KEY --name aditya-decor-api
```

## Connect Frontend (Cloudflare Pages)
1. Go to **Cloudflare Dashboard → Workers & Pages → `aditya-decor` → Settings → Environment variables**.
2. Add **`VITE_API_URL`** = `https://aditya-decor-api.<your-subdomain>.workers.dev` (Production & Preview).
3. Click **Deployments → Retry deployment** on `aditya-decor`.
