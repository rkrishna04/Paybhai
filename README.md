# Paybhai Tracker (Neon PostgreSQL Edition)

Group expense tracker with **personal privacy**, **automatic +/- pairwise hisab**, **phone push notifications**, **installable mobile app (PWA)**, and **permanent Neon PostgreSQL storage**.

## Setup Neon PostgreSQL on Vercel (2 minutes)

1. Go to https://console.neon.tech → Create a free project (or open existing) → Copy the **Connection String** (`postgresql://...`).
2. Open your Vercel project → **Settings** → **Environment Variables**.
3. Add Key: `DATABASE_URL`, Value: your Neon connection string → **Save**.
4. Go to **Deployments** → click **Redeploy**.
5. Tables (`paybhai_users`, `paybhai_expenses`, `paybhai_payments`, `paybhai_sessions`, `paybhai_messages`, `paybhai_push_subscriptions`, `paybhai_settings`) and default users are created automatically on first request!
