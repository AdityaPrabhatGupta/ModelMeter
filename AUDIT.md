# Compliance and production audit

| Requirement | Implementation location | Verification | Status |
| --- | --- | --- | --- |
| Deterministic multi-provider analysis | `server/src/services/costEngine`, pricing catalogue, tier data | 14 fixture-based engine tests + live API/UI verification (`$5,100.00 -> $146.42`) | Complete and verified |
| Provider pricing provenance | `PRICING_SOURCES.md`, catalogue `verifiedAt` | Static review; dated 2026-12-15 | Needs periodic external re-verification |
| Review-first AI intake & normalization | AI controller/service, `extractionSchema.ts`, `AiIntakeReview.tsx` | Automated backend/frontend tests + live Groq verification (local fixes pending redeployment) | Local remediation complete; redeploy pending |
| Groq daily request/token quotas | `groqQuotaService.ts` | Unit tests + read-only Atlas inspection (`atlas-11cl7s-shard-0`, `21/21` reservations settled) | Verified on Atlas |
| Public immutable report & SPA routing | Report model/service/controllers, `vercel.json` | Backend DTO verified live; `vercel.json` added locally for `/reports/:shareId` and `/analyze` | Local fix ready; Vercel redeploy required |
| Social metadata/SVG | `reportController.ts` | Crawler HTML (`Twitterbot/1.0`) and `preview.svg` verified live on Render (`200`) | Verified live |
| Lead capture and email | Lead model/controller/service and `LeadCapture.tsx` | Live `400` validation verified; UI form blocked until `vercel.json` deploys; Resend delivery unverified | Needs post-deploy UI check and authorized test mailbox |
| Distributed limiting | `mongoRateLimit.ts`, middleware/models | Fail-closed route test + Atlas `ratelimitwindows` index check (`key_1_windowStart_1`, TTL `expiresAt_1`) | Verified in code and Atlas indexes |
| Security controls | CORS, JSON cap, `errorHandler.ts`, `app.ts`, security headers, DTO serializers | Live headers scanned; `400`/`413` parser error mapping and `x-powered-by` removal added locally | Local remediation complete; redeploy pending |
| $1,000/$50 recommendation thresholds | `ResultsDashboard.tsx` | Frontend boundary tests + live UI check for `<$50` and `>$1,000` | Complete and verified |
| CI | `.github/workflows/ci.yml` | Script review; local workspace `typecheck`/`test`/`build` passed with scoped `typeRoots` | Needs GitHub Actions run after push |
| Deployment | `README.md`, `vercel.json`, Render API | Live `/` and Render API verified; `f847f9a` and QA remediation pending push/redeploy | Redeploy required |
| Customer conversations | `CUSTOMER_CONVERSATIONS.md` | Honest disclosure (`0` conversations conducted) | Outstanding |
| Git commit history | `git log` in `AdityaPrabhatGupta/ModelMeter` | Verified 4 commits across `2026-12-16` (`d718584`, `ec40c49`, `f2d5a53`) and `2026-12-18` (`f847f9a`) | Verified accurately; history not rewritten |

## Cost-engine findings

The engine uses documented model prices, calculates input and output separately, and uses a remaining-spend ledger so model replacement, caching, batching, routing, and the 20% Meterline assignment assumption cannot exceed current spend. Unknown or unavailable pricing returns a warning and excludes that workload from totals rather than inventing a rate. Aggregate/annual consistency is covered by a regression test and verified on the live API. Tier eligibility remains descriptive, not a benchmark claim; see `MODEL_TIERS.md`.

## Remaining verification checklist after next deploy

1. Push approved remediation commit to `origin/main` and verify Vercel Root Directory matches `vercel.json` (`.`, build `npm run build --workspace=client`, output `client/dist`).
2. Re-verify direct load and refresh on `https://model-meter-eight.vercel.app/analyze` and `https://modelmeter.onrender.com/reports/:shareId`.
3. Exercise `LeadCapture` on a rendered `PublicReportPage` and verify Resend delivery with an authorized test mailbox.
4. Re-test live Groq AI intake on Sample 2 (`Claude Sonnet` summarization) and an ambiguous description.
5. Complete 3 practitioner interviews and record factual summaries in `CUSTOMER_CONVERSATIONS.md` if required by the submission rubric.
