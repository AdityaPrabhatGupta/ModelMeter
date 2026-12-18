# ModelMeter

ModelMeter is a developer-focused web application for understanding LLM API usage and finding documented cost-optimization opportunities. It is a lead-generation product for the fictional company Meterline.

## Problem

LLM usage spans providers, task types, token volumes, and quality expectations. ModelMeter starts by collecting those workload inputs in one clear interface, providing the foundation for deterministic cost analysis and optimization recommendations in later phases.

## Stack

- Client: React, TypeScript, Vite, Material UI, React Router, TanStack Query, React Hook Form, Recharts
- API: Node.js, Express, TypeScript, Mongoose, MongoDB Atlas
- Validation and testing: Zod, Vitest, Supertest

## Features

- Multi-workload deterministic cost analysis across six provider catalogues.
- Transparent model, cache, batch, routing, and assignment-only committed-capacity levers.
- Review-first AI workload extraction; it never silently changes manual workloads.
- Immutable saved analysis snapshots, public read-only reports, and crawler-ready social previews.
- Optional lead capture and server-side transactional email.
- MongoDB-backed rate windows and UTC Groq request/token quota reservations for protected production endpoints.

## Structure

```
client/     React application
server/     Express API and Mongoose models
docs/       Supporting project documentation
```

## Local development

1. Copy `.env.example` to `.env` and set values appropriate to your environment.
2. Install dependencies: `npm install`
3. Start the client: `npm run dev:client`
4. Start the API: `npm run dev:server`

The client runs on Vite's default port (normally `5173`). The API default is `5000`, with health available at `GET /api/health`.

## Verification commands

```bash
npm run typecheck --workspace=server
npm test --workspace=server
npm run build --workspace=server
npm run typecheck --workspace=client
npm test --workspace=client
npm run build --workspace=client
```

## Environment

`MONGODB_URI` is required for reports, lead capture, and protected AI parsing. To enable AI parsing, set `AI_PROVIDER=groq`, `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_DAILY_REQUEST_LIMIT`, and `GROQ_DAILY_TOKEN_LIMIT`; set limits from the active Groq account rather than assuming a free-tier allowance. `GROQ_FALLBACK_MODEL` is optional and is used only when the primary `GROQ_MODEL` is rate limited (`429`). `GROQ_MAX_INPUT_TOKENS`, `LLM_MAX_OUTPUT_TOKENS` (default `1200`), and `LLM_RETRY_ESTIMATE_SECONDS` (default `30`) define the maximum tokens reserved per request and the conservative wait estimate when Groq omits `Retry-After`. Set `CLIENT_URL`, `PUBLIC_API_URL`, `RESEND_API_KEY`, and `EMAIL_FROM` as applicable. `EMAIL_NOTIFICATION_TO` is optional. Keep all secrets server-side; only `VITE_API_URL` belongs in the Vercel client environment.

The default `GROQ_MODEL=openai/gpt-oss-20b` was selected because Groq documents it as a strict JSON Schema structured-output model. The parser retries a transient `429` at most once (honoring `Retry-After` up to a conservative wait cap) before optionally trying `GROQ_FALLBACK_MODEL`, falls back to JSON object mode if strict schema mode is unavailable for a model, and normalizes harmless output differences before performing Zod validation itself. Create and keep `GROQ_API_KEY` only in the server environment; see Groq's [compatibility guide](https://console.groq.com/docs/openai) and [structured-output model list](https://console.groq.com/docs/structured-outputs).

Lead capture is available on public report pages. It accepts an email and optional company, role, and spend band; emails are normalized and deduplicated. A saved lead remains stored if transactional email is unavailable. Resend is used only when both `RESEND_API_KEY` and `EMAIL_FROM` are configured.

## Deployment

- **Live Frontend (Vercel):** https://model-meter-eight.vercel.app
- **Live Backend API (Render):** https://modelmeter.onrender.com (Health: https://modelmeter.onrender.com/api/health)
- **GitHub Repository:** https://github.com/AdityaPrabhatGupta/ModelMeter

Deploy the Vite `client` to Vercel from the repository root (`npm run build --workspace=client`, output `client/dist`, SPA rewrites configured in [vercel.json](vercel.json)) and set `VITE_API_URL=https://your-api/api`. Deploy `server` to Render (`npm run build --workspace=server`, start `npm run start --workspace=server`) with a MongoDB Atlas URI. Configure `CLIENT_URL` to the Vercel origin and `PUBLIC_API_URL` to the Render API origin; then verify `GET /api/health` and a saved public report manually.

The API uses strict JSON input validation, a 1 MB body cap, restrictive CORS, security headers, and MongoDB-backed fixed-window limits for lead creation, report creation, and AI parsing. Set `RATE_LIMIT_KEY_SALT` to a random server secret; raw IP addresses are not stored. Groq accounting uses UTC and MongoDB transactions: each parse reserves one request plus configured maximum input/output tokens before the provider is called, then settles to returned token usage or conservatively settles the maximum when usage is unavailable. Pending reservations are released after their TTL at startup and before new reservations. MongoDB Atlas must be a transaction-capable replica set; protected endpoints fail closed if MongoDB is unavailable.

## Repository and deployment status

The live frontend, Render API, MongoDB Atlas replica set, crawler metadata, and deterministic cost engine have been audited (see [FINAL_PRODUCTION_QA_REPORT.md](FINAL_PRODUCTION_QA_REPORT.md) and [AUDIT.md](AUDIT.md)). Customer practitioner interviews in [CUSTOMER_CONVERSATIONS.md](CUSTOMER_CONVERSATIONS.md) and live Resend email delivery verification remain outstanding.

## Current status

Days 1–5 deliver the analyzer, AI review, public reports, lead capture, and production safeguards. Day 6 and subsequent production QA remediation hardened Groq `429` retry/fallback handling, AI extraction normalization, Vercel SPA routing, mobile drawer navigation, and JSON/payload error handling; external redeployment of the latest fixes and practitioner interviews remain outstanding.
