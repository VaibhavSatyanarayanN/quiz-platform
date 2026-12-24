# Inquizia AI — Production Deployment Guide

This guide covers deploying all 3 application services (`web`, `api`, `ai`) plus PostgreSQL and Redis.

## Pre-Launch Checklist

1. **Secrets (generate unique 32+ character random values):**
   - `JWT_ACCESS_SECRET`
   - `JWT_REFRESH_SECRET`
   - `AI_INTERNAL_API_KEY` (must match in both `api` and `ai`)
   - `DB_PASSWORD` and `REDIS_PASSWORD`
2. **LLM Provider:**
   - Set `GEMINI_API_KEY` (and optionally `GROQ_API_KEY`) in `apps/ai`.
3. **Email Delivery (Forgot / Reset Password):**
   - Set `RESEND_API_KEY` and `EMAIL_FROM` (verified domain in Resend) OR `EMAIL_WEBHOOK_URL`.
   - Set `APP_PUBLIC_URL` to your production domain (e.g., `https://inquizia.ai`).
4. **Razorpay Live INR Billing:**
   - Verify live pages are reachable on your domain for Razorpay KYC approval:
     - `/privacy`, `/terms`, `/refund-policy`, `/contact`
   - Create Starter, Institute, and Pro subscription plans in Razorpay Dashboard and set:
     - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
     - `RAZORPAY_PLAN_STARTER_ID`, `RAZORPAY_PLAN_INSTITUTE_ID`, `RAZORPAY_PLAN_PRO_ID`
   - Point Razorpay webhook to `https://<your-domain>/api/billing/webhook` (or `https://api.<your-domain>/billing/webhook`).
   - Note: Sandbox checkout is automatically disabled when `NODE_ENV=production`. Set `ALLOW_SANDBOX_BILLING=true` only on private staging servers.

---

## Option A — Single VPS Deployment (Recommended, Lowest Cost)

Works on Hetzner, DigitalOcean, Hostinger VPS, AWS Lightsail, or Linode (2 vCPU / 4 GB RAM).

1. Install Docker & Docker Compose plugin on the server.
2. Create `apps/.env.prod` with your production values (`DB_USERNAME`, `DB_PASSWORD`, `REDIS_PASSWORD`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `AI_INTERNAL_API_KEY`, `GEMINI_API_KEY`, `APP_PUBLIC_URL=https://yourdomain.com`, `CORS_ORIGIN=https://yourdomain.com`, `VITE_CUSTOM_PLAN_EMAIL`, `VITE_SUPPORT_EMAIL`, `RESEND_API_KEY`, `RAZORPAY_*`).
3. Build and start all services from `apps/`:
   ```bash
   docker compose --env-file .env.prod -f docker-compose.prod.yaml up -d --build
   ```
4. Run PostgreSQL migrations:
   ```bash
   docker compose --env-file .env.prod -f docker-compose.prod.yaml exec api npm run migration:run:prod
   ```
5. Put **Caddy** or **Cloudflare Tunnel / Nginx + Certbot** in front of `WEB_PORT` (or `127.0.0.1:8080`) for automatic HTTPS/TLS.
6. Verify health endpoints:
   - `https://yourdomain.com/api/health`
   - `https://yourdomain.com/privacy`

---

## Option B — Managed Cloud Split (Vercel + Render/Railway + Neon + Upstash)

1. **Database (Neon / Supabase / Render Postgres):**
   - Copy connection string into `DATABASE_URL` and set `DB_SSL=true`.
2. **Redis (Upstash / Render Redis):**
   - Copy `rediss://...` URL into `REDIS_URL` (TLS is enabled automatically for `rediss://`, or set `REDIS_TLS=true`).
3. **Python AI Service (Render / Railway private service):**
   - Deploy `apps/ai` using `apps/ai/Dockerfile`.
   - Set `APP_ENV=production`, `AI_INTERNAL_API_KEY`, `GEMINI_API_KEY`.
4. **NestJS API (Render / Railway web service):**
   - Deploy `apps/api` using `apps/api/Dockerfile`.
   - Set `NODE_ENV=production`, `TRUST_PROXY=true`, `DATABASE_URL`, `DB_SSL=true`, `REDIS_URL`, `AI_SERVICE_URL` (HTTPS or private internal URL), `AI_INTERNAL_API_KEY`, `CORS_ORIGIN=https://yourdomain.com`, `APP_PUBLIC_URL=https://yourdomain.com`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `RESEND_API_KEY`, `RAZORPAY_*`.
   - Run `npm run migration:run:prod` as your release/pre-deploy command.
5. **Web Frontend (Vercel):**
   - Root directory: `apps/web` (SPA rewrites & headers are already configured in `apps/web/vercel.json`).
   - Build-time env vars:
     - `VITE_API_BASE_URL=https://api.yourdomain.com`
     - `VITE_WS_URL=https://api.yourdomain.com`
     - `VITE_CUSTOM_PLAN_EMAIL=sales@yourdomain.com`
     - `VITE_SUPPORT_EMAIL=support@yourdomain.com`
