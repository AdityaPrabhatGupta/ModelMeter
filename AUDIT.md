# Day 6 compliance audit

| Requirement | Implementation location | Verification | Status |
| --- | --- | --- | --- |
| Deterministic multi-provider analysis | `server/src/services/costEngine`, pricing catalogue, tier data | 14 fixture-based engine tests | Complete in automated tests |
| Provider pricing provenance | `PRICING_SOURCES.md`, catalogue `verifiedAt` | Static review; dated 2026-12-15 | Needs periodic external re-verification |
| Review-first AI intake | AI controller/service, `AiIntakeReview.tsx` | 18 backend and 6 analyzer tests | Complete in automated tests |
| Groq daily request/token quotas | `groqQuotaService.ts` | Provider and service seams cover reserve rejection/settlement; no live Atlas test | Needs external Mongo verification |
| Public immutable report | Report model/service/controllers | Report service and route tests | Complete in automated tests |
| Social metadata/SVG | `reportController.ts` | Crawler route test; HTML/SVG generation test | Complete in automated tests; public hosting unverified |
| Lead capture and email | lead model/controller/service and `LeadCapture.tsx` | Lead schema tests; email behavior is mocked | Needs live Mongo/Resend verification |
| Distributed limiting | `mongoRateLimit.ts`, middleware/models | Fail-closed route test and static review | Needs concurrent Mongo integration verification |
| Security controls | CORS, JSON cap, Zod, security headers, DTO serializers | Static review and route tests | Complete in code; production header scan outstanding |
| $1,000/$50 recommendation thresholds | `ResultsDashboard.tsx` | Frontend boundary tests for $0, $49.99, $50, $500, $1,000, and $1,000.01 | Complete in automated tests |
| CI | `.github/workflows/ci.yml` | Script review; local equivalents run | Needs GitHub Actions run |
| Deployment | README deployment instructions | Builds passed locally | Needs external deployment and health check |
| Customer conversations | `CUSTOMER_CONVERSATIONS.md` | Honest disclosure | Outstanding |
| Commit day/history requirement | `git log` from enclosing repository | Only two visible dates (2025-11-14, 2026-03-11); ModelMeter is an untracked directory in that repository | Incomplete; history not rewritten |

## Cost-engine findings

The engine uses documented model prices, calculates input and output separately, and uses a remaining-spend ledger so model replacement, caching, batching, routing, and the 20% Meterline assignment assumption cannot exceed current spend. Unknown or unavailable pricing returns a warning and excludes that workload from totals rather than inventing a rate. Aggregate/annual consistency is covered by a regression test. Tier eligibility remains descriptive, not a benchmark claim; see `MODEL_TIERS.md`.

## Manual production verification checklist

1. Deploy API to a transaction-capable MongoDB Atlas-backed Render service and set every required server environment variable.
2. Deploy `client/dist` to Vercel with `VITE_API_URL` pointing at the API `/api` origin.
3. Verify `/api/health`, CORS from the Vercel domain, and a saved public report in a fresh browser.
4. Inspect the initial crawler HTML and dynamic SVG URL, not only the React page.
5. Exercise lead persistence and optional Resend delivery with a test mailbox.
6. Run concurrent requests against the Atlas deployment to verify shared rate windows and Groq quota transactions.
