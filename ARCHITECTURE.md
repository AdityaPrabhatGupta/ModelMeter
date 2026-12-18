# Architecture

## System overview

ModelMeter has a separate React client and Express API. The browser owns presentation and client-side input validation; the API owns environment configuration, request validation, database access, and future business logic.

```mermaid
flowchart LR
  Browser[React + Vite client] -->|HTTPS / JSON| API[Express API]
  API -->|Mongoose| Mongo[(MongoDB Atlas)]
  API -->|Groq-compatible API| LLM[Groq AI intake]
  API -. planned .-> Resend[Resend email]
```

## Communication

The client will call versioned API endpoints under `/api`. TanStack Query is available for server-state handling when those endpoints are introduced. API errors use a consistent object shape with an error code and message.

## Database

Mongoose models persist immutable `reports`, optional `leads`, fixed-window `ratelimitwindows`, `groqdailyquotas`, and `groqquotareservations`. Reports retain an immutable analysis/pricing snapshot; optional leads may reference a report privately. The rate window has a TTL index; quota reservations are retained for settlement/recovery auditing. This project uses MongoDB and Mongoose as an assignment implementation decision.

## Choices and trade-offs

React + Express keeps the product UI independent from a small, testable API that can be deployed separately. MongoDB + Mongoose suits the document-shaped workload data and provides schema validation without adding an ORM layer. Strict TypeScript and Zod constrain application and request boundaries early.

## Secrets

Configuration is read by the server from environment variables. `.env` is ignored by Git and `.env.example` includes placeholders only. LLM and Resend secrets remain server-only and must not be exposed through Vite variables.

## Lead capture and API protection

Public report pages can submit an email with optional company, role, spend band, and the report share ID. The server validates and normalizes this payload, resolves the report privately, and never includes lead data in public report DTOs. Email confirmation is attempted only after a lead is persisted; a Resend failure never rolls back the lead.

The API has a 1 MB JSON ceiling, strict Zod validation, restrictive single-origin CORS, security headers, and endpoint-specific MongoDB-backed fixed-window per-IP limits. A keyed SHA-256 hash (salted with `RATE_LIMIT_KEY_SALT`) is stored instead of a raw IP; compound unique indexes make increments shared by every API instance, and TTL indexes remove expired windows. If the shared limiter is unavailable, protected mutations fail closed with a safe 503.

## Report persistence and sharing

`POST /api/reports` accepts the same validated workload input as analysis and creates a server-calculated, immutable snapshot. The stored document contains the analysis, relevant verified pricing records, and calculation assumptions at save time; public reads never invoke the cost engine or current catalogue. An opaque, cryptographically random `shareId` is indexed and is the only identifier exposed by `GET /api/reports/:shareId`.

Saved share URLs resolve on the API origin. A normal browser is redirected to the React route (`/reports/:shareId`), which renders a read-only report from the public DTO. Recognized social crawlers receive minimal server-rendered Open Graph/Twitter metadata, and the dynamic SVG preview uses only saved report values. The rendered metadata is marked `noindex,nofollow`; report documents intentionally contain no email or lead fields.

## Planned flows

AI intake will turn plain-English workload descriptions into a reviewable structured draft, which the user can edit before calculation. The deterministic calculator will use verified provider pricing, workload volume, cache eligibility, batch eligibility, and routing alternatives to produce transparent current-cost and optimized-cost figures.

## Deterministic cost engine

`POST /api/cost/analyze` validates workload input with Zod and delegates to pure functions in `server/src/services/costEngine`. Pricing and tier eligibility are data modules, not embedded in the calculation service. Optimization is sequential: model replacement, caching, batch on the non-cache-optimized eligible traffic, routing on the remaining spend, then the assignment-only 20% Meterline committed-capacity discount. Each lever reduces a remaining ledger, so total savings cannot exceed original cost. The default routing split is configurable and starts at 70% of remaining easy traffic; the 20% Meterline discount is an assignment assumption, not a published Meterline offer.

## Analyzer integration

The React analyzer maps user-facing labels to the API's normalized enum values at submission time and uses a TanStack Query mutation to call the analysis endpoint. The response remains in client state only; it is not placed in URLs or persisted. Results render only API-returned totals, line items, savings contributions, configuration assumptions, and warnings.

The results presentation uses the API-returned `monthlySavings` value for two strict UI-only thresholds. Savings below $50 show an honest limited-opportunity message without offering a non-existent alert subscription. Savings above $1,000 surface a Meterline exploration opportunity, explicitly framed as non-guaranteed and based on the existing 20% committed-capacity assignment assumption. Values exactly at $50 or $1,000 receive neither special message; no cost-engine output is altered.

AI extraction drafts are also client-only and are kept separate from the React Hook Form workload field array. Each draft exposes its field-source metadata, missing fields, warnings, and clarification questions. A user may edit or remove a draft, and must explicitly confirm it before its values are appended to the analyzer. Models outside the copied, verified catalogue ID list require an additional acknowledgement; this never asserts that their pricing is available.

## AI workload intake

`POST /api/ai/parse-workload` is a server-only Groq OpenAI-compatible Chat Completions integration using configurable `GROQ_MODEL` (default `openai/gpt-oss-20b`) and optional `GROQ_FALLBACK_MODEL`. It attempts JSON Schema structured output first; if Groq rejects strict schema mode for the active model, it retries once with JSON mode and independently validates the result with Zod. On HTTP `429`, the provider retries at most once (honoring `Retry-After` up to a conservative wait cap) and, if still rate limited and `GROQ_FALLBACK_MODEL` is configured, tries the fallback model with the same structured-output and Zod checks while logging which model succeeded. It does not call the cost engine or persist anything. The request is limited to 5,000 characters and the extraction response is independently validated with Zod before it leaves the API. Missing facts are `null` and include field-source metadata, clarification questions, and warnings.

The endpoint uses MongoDB-backed rate limiting and UTC daily Groq quota documents. Before calling Groq, the service atomically reserves one configured request and `GROQ_MAX_INPUT_TOKENS + LLM_MAX_OUTPUT_TOKENS` only when both configured daily limits permit it. Retries and fallback attempts share that single reservation without reserving twice. Provider usage settles the reservation once to returned token use; absent usage (including timeouts or provider failures) conservatively settles the maximum reservation. A reservation can settle only once, and expired pending reservations release their token reservation at startup and before new reservations; request count remains consumed. MongoDB Atlas must support transactions (replica set). This gives cross-instance atomic quota reservation when transactions are available; a process crash before settlement is recovered after the reservation TTL, with the unavoidable ambiguity of whether the provider completed the in-flight call.
