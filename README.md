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
- MongoDB-backed rate windows and UTC LLM budget reservations for protected production endpoints.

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

`MONGODB_URI` is required for reports and lead capture. Set `CLIENT_URL`, `PUBLIC_API_URL`, `MONGODB_URI`, `LLM_API_KEY`, `LLM_INPUT_PRICE_PER_MILLION`, `LLM_OUTPUT_PRICE_PER_MILLION`, `RESEND_API_KEY`, and `EMAIL_FROM` in the API environment as applicable. `EMAIL_NOTIFICATION_TO` is optional. Keep all secrets server-side; only `VITE_API_URL` belongs in the Vercel client environment.

Lead capture is available on public report pages. It accepts an email and optional company, role, and spend band; emails are normalized and deduplicated. A saved lead remains stored if transactional email is unavailable. Resend is used only when both `RESEND_API_KEY` and `EMAIL_FROM` are configured.

## Deployment

Deploy the Vite `client` to Vercel (`npm run build --workspace=client`, output `client/dist`) and set `VITE_API_URL=https://your-api/api`. Deploy `server` to Render (`npm run build --workspace=server`, start `npm run start --workspace=server`) with a MongoDB Atlas URI. Configure `CLIENT_URL` to the Vercel origin and `PUBLIC_API_URL` to the Render API origin; then verify `GET /api/health` and a saved public report manually. No deployment URL is claimed in this repository.

The API uses strict JSON input validation, a 1 MB body cap, restrictive CORS, security headers, and MongoDB-backed fixed-window limits for lead creation, report creation, and AI parsing. Set `RATE_LIMIT_KEY_SALT` to a random server secret; raw IP addresses are not stored. AI budget accounting uses UTC and MongoDB transactions: each request reserves configured maximum input/output cost before the provider is called, then settles to actual usage or conservatively settles the maximum when usage is unavailable. Abandoned pending reservations are recovered after their TTL at startup and before new reservations. MongoDB Atlas must be a transaction-capable replica set; protected endpoints fail closed if MongoDB is unavailable.

## Repository and deployment status

No public repository URL or deployed URL has been verified in this workspace. Screenshots are not included because no browser capture was available during final QA. See [AUDIT.md](AUDIT.md) for the requirement-by-requirement status and manual deployment checklist.

## Current status

Days 1–5 deliver the analyzer, AI review, public reports, lead capture, and production safeguards. Day 6 finalizes the audit and launch documentation; external deployment, Atlas, customer-research, and browser verification remain explicitly outstanding.
