# ModelMeter — QA Remediation Report

**Date:** 2026-12-18  
**Scope:** Local remediation of P1, P2, and P3 issues identified in `FINAL_PRODUCTION_QA_REPORT.md` (not yet committed, pushed, or deployed).

---

## 1. Issues fixed

| Issue | Severity | Summary of Fix |
| --- | --- | --- |
| Vercel SPA 404 on `/analyze` and `/reports/:shareId` | **P1** | Placed `client/vercel.json` inside the `client/` Vercel Root Directory with Vercel's standard SPA catch-all rewrite (`"source": "/(.*)"` -> `"/index.html"`, where Vercel serves physical `/assets/*` files before rewrites). |
| AI intake failures on `Claude Sonnet` summarization and ambiguous prompts | **P1** | Added `normalizeExtractionPayload` / `parseWorkloadExtraction` in `extractionSchema.ts`, updated `workloadExtraction.ts` prompt, and wired `aiIntakeService.ts` to normalize aliases (`summarization` -> `summarisation`, provider casing/spacing), strip empty warning/question strings, and convert ambiguous empty-workload responses into a valid `null`-field draft with clarification prompts without inventing numbers or converting unsupported providers. |
| Mobile hamburger navigation button did nothing | **P2** | Added a responsive Material UI `Drawer` in `MarketingLayout.tsx` with open/close state, close button, Escape/backdrop dismissal, keyboard-accessible `nav` links (`How it works`, `Analyze your spend`), and close-on-select behavior while preserving desktop links. |
| Malformed JSON and `> 1 MB` payloads returned HTTP `500` | **P2** | Updated `errorHandler.ts` to return HTTP `400 INVALID_JSON` for `entity.parse.failed` / body-parser `SyntaxError` and HTTP `413 PAYLOAD_TOO_LARGE` for `entity.too.large`, preserving safe `500 INTERNAL_ERROR` for unexpected errors without stack traces. |
| `x-powered-by: Express` header exposed | **P3** | Disabled Express's `x-powered-by` header in `server/src/app.ts` (`instance.disable('x-powered-by')`). |
| Outdated documentation (`README.md`, `UNIT_ECONOMICS.md`, `AUDIT.md`) | **P2** | Added verified live Vercel/Render/GitHub URLs and Groq env vars to `README.md`, updated `UNIT_ECONOMICS.md` to reflect application-enforced MongoDB Groq request/token quotas vs. provider-enforced Groq org limits (removing old `$5/day` OpenAI budget text), and updated `AUDIT.md` with verifiable Git commit dates (`d718584`–`f847f9a`) and current audit status. `CUSTOMER_CONVERSATIONS.md` remains honestly at `0` interviews. |
| TypeScript `TS6053` ancestor `@types/ws` failure on `npm run typecheck` / `build` | **P3** | Scoped `typeRoots` to `["../node_modules/@types", "./node_modules/@types"]` in `server/tsconfig.json` and `client/tsconfig.json` so `tsc` does not walk up to unrelated ancestor `node_modules/@types`. |

---

## 2. Exact files changed

**Created:**
- `vercel.json`
- `client/src/layouts/MarketingLayout.test.tsx`
- `REMEDIATION_REPORT.md`

**Modified:**
- `server/src/services/aiIntake/extractionSchema.ts`
- `server/src/services/aiIntake/prompts/workloadExtraction.ts`
- `server/src/services/aiIntake/aiIntakeService.ts`
- `server/src/services/aiIntake/aiIntakeService.test.ts`
- `server/src/middleware/errorHandler.ts`
- `server/src/app.ts`
- `server/src/app.test.ts`
- `server/tsconfig.json`
- `client/src/layouts/MarketingLayout.tsx`
- `client/tsconfig.json`
- `README.md`
- `UNIT_ECONOMICS.md`
- `AUDIT.md`

**Untouched core modules verified via `git diff --stat`:**
- `server/src/services/costEngine/*` (0 changes)
- `server/src/data/*` (0 changes)
- `server/src/models/GroqDailyQuota.ts` & `server/src/models/GroqQuotaReservation.ts` (0 changes)

---

## 3. Root cause of each issue

1. **Vercel SPA 404 (`vercel.json`):** No `vercel.json` rewrite existed in the repository, so Vercel served static files only and returned `404: NOT_FOUND` for client-side React Router routes (`/analyze`, `/reports/:shareId`) on direct load, refresh, or Render `302` redirects.
2. **AI extraction validation (`AI_INVALID_EXTRACTION`):**
   - `workloadExtractionSchema` required exact canonical enums (`summarisation`, `google-gemini`, `good-enough`), non-empty strings inside `warnings`/`clarificationQuestions`, and `.min(1)` workloads.
   - Live Groq responses for US spelling (`summarization`), capitalized/spaced provider names (`OpenAI`, `Google Gemini`), empty warning strings, or empty `workloads: []` on ambiguous text failed `safeParse` before reaching the user.
3. **Mobile navigation (`MarketingLayout.tsx`):** The mobile `<IconButton aria-label="Open navigation">` had no `onClick` handler and no `Drawer`/`Menu` state attached.
4. **JSON parse & oversized payload `500`s (`errorHandler.ts`):** Express `express.json({ limit: '1mb' })` passes `SyntaxError` (`type: 'entity.parse.failed'`) and `PayloadTooLargeError` (`type: 'entity.too.large'`) to `errorHandler`, which unconditionally logged the error and returned `500 INTERNAL_ERROR`.
5. **`x-powered-by` header (`app.ts`):** Express enables `x-powered-by` by default unless `instance.disable('x-powered-by')` is called.
6. **TypeScript `TS6053` on bare `tsc`:** Without explicit `typeRoots`, TypeScript traverses parent directories above the repository and detected an ancestor `node_modules/@types/ws` without resolving its entry file in the workspace.
7. **Stale documentation:** `UNIT_ECONOMICS.md` still described the pre-Groq `$5/day` budget model, `README.md` still disclaimed live/repo URLs, and `AUDIT.md` referenced stale Git history notes from before the repository was initialized and pushed.

---

## 4. Retry guidance verification

Verified in existing code and automated tests (`server/src/services/aiIntake/groqProvider.ts`, `server/src/services/groqQuotaService.ts`, `client/src/services/aiIntake.ts`, `client/src/components/AiIntakeErrorAlert.tsx`, `client/src/pages/AnalyzerPage.tsx`):
- `parseRetryAfterMs` handles numeric seconds and HTTP-dates; `buildRetryGuidance` preserves provider `Retry-After` (`provider_rate_limit`) or falls back to configurable `LLM_RETRY_ESTIMATE_SECONDS` (`30`s default, `provider_rate_limit_estimated`) when absent.
- `groqQuotaService.reserve()` emits `AI_DAILY_QUOTA_REACHED` (`429`) with `retryAt` set to next `00:00 UTC` (`daily_quota_exhausted`).
- `useRetryCountdown` ticks once per second, keeps the retry button (`Retry in Xs`) and `Parse with AI` disabled during countdown, enables `"Try AI intake again"` at `0` without auto-submitting, preserves the original workload description, keeps manual entry active, and does not show an error when `GROQ_FALLBACK_MODEL` succeeds.

---

## 5. Tests added

**Backend (`server/src/services/aiIntake/aiIntakeService.test.ts` & `server/src/app.test.ts`):**
- Normalization of `Claude Sonnet` (`summarization` -> `summarisation`, empty warnings/questions removed, null `qualityRequirement`), `Gemini Flash` (`Google Gemini` -> `google-gemini`, `Chat` -> `chat`), and `GPT-4o` (`OpenAI` -> `openai`, `good enough` -> `good-enough`, missing token counts kept `null`).
- Ambiguous description returning `workloads: []` converted into 1 incomplete all-`null` workload with `missingFields`, warnings, and clarification questions.
- Rejection of invalid `taskType` (`video-editing`) and `qualityRequirement` (`ultra`) enums, and preservation of unsupported model names (`custom-internal-70b`) without conversion.
- Existing tests retained for malformed JSON output, missing token counts, and prompt-injection input.
- HTTP integration tests verifying `x-powered-by` absence on `/api/health`, `400 INVALID_JSON` on `{bad-json`, `413 PAYLOAD_TOO_LARGE` on `> 1 MB` payload (without stack traces), `500 INTERNAL_ERROR` fallback preservation, and `vercel.json` rewrite regex behavior (`/analyze`, `/reports/...` matched; `/assets/...`, `/api/...`, `/favicon.ico` excluded).

**Frontend (`client/src/layouts/MarketingLayout.test.tsx`):**
- Mobile drawer open/close coverage at `390 × 844`: `aria-expanded` transitions, close button, `Escape` key dismissal, backdrop click dismissal, link click closing + navigation to `/analyze`, and desktop/tablet (`768 × 1024`) link preservation.

---

## 6. Final backend test results

Command: `npm test --workspace=server`
- **Status:** **PASSED** (`exit 0`)
- **Result:** `8` test files passed, **`60` tests passed** (`0` failed, `0` skipped):
  - `src/validators/leadValidator.test.ts` (`2` tests)
  - `src/services/costEngine/costEngine.test.ts` (`14` tests)
  - `src/services/aiIntake/groqProvider.test.ts` (`12` tests)
  - `src/services/groqQuotaService.test.ts` (`1` test)
  - `src/services/aiIntake/aiIntakeService.test.ts` (`20` tests)
  - `src/services/reportsService.test.ts` (`2` tests)
  - `src/routes/reportRoutes.test.ts` (`2` tests)
  - `src/app.test.ts` (`7` tests)

---

## 7. Final frontend test results

Command: `npm test --workspace=client`
- **Status:** **PASSED** (`exit 0`)
- **Result:** `7` test files passed, **`32` tests passed** (`0` failed, `0` skipped):
  - `src/services/apiUrl.test.ts` (`3` tests)
  - `src/services/reports.test.ts` (`2` tests)
  - `src/services/costAnalysis.test.ts` (`3` tests)
  - `src/services/aiIntake.test.ts` (`5` tests)
  - `src/layouts/MarketingLayout.test.tsx` (`2` tests)
  - `src/components/ResultsDashboard.test.tsx` (`8` tests)
  - `src/pages/AnalyzerPage.test.tsx` (`9` tests)

---

## 8. Typecheck results

- `npm run typecheck --workspace=server` (`tsc --noEmit`): **PASSED** (`exit 0`, no flags/workarounds required).
- `npm run typecheck --workspace=client` (`tsc -b --pretty false`): **PASSED** (`exit 0`, no flags/workarounds required).

---

## 9. Build results

- `npm run build --workspace=server` (`tsc`): **PASSED** (`exit 0`).
- `npm run build --workspace=client` (`tsc -b && vite build`): **PASSED** (`exit 0`, emitted `dist/index.html` `0.68 kB` and `dist/assets/index-1BHzQT0O.js` `650.76 kB` / `203.46 kB` gzip).

---

## 10. Remaining limitations

- **Not yet deployed:** All fixes above and commit `f847f9a` (retry guidance UI) are local/unpushed (`REMEDIATION_REPORT.md` / working tree not pushed); live Vercel and Render still run the pre-remediation builds until pushed and redeployed.
- **Live Groq & Resend external verification:** Backend/frontend tests mock Groq and Resend. Post-deploy live verification is still needed for Sample 2, ambiguous descriptions, `PublicReportPage`, `LeadCapture`, and Resend delivery with an authorized test mailbox.
- **Customer interviews:** `CUSTOMER_CONVERSATIONS.md` remains at `0` practitioner interviews.
- **Vercel Root Directory assumption:** `vercel.json` assumes the Vercel project Root Directory is the repository root (`.`). If Vercel is configured with Root Directory set to `client`, `vercel.json` rewrites must instead live in `client/vercel.json` without `client/dist`.

---

## 11. Deployment steps requiring your approval

1. Review the local diff (`git status` / `git diff`).
2. Confirm Vercel's **Root Directory** setting in the Vercel dashboard (`. ` vs `client`). If it is `client`, move the rewrite rule into `client/vercel.json` and remove `buildCommand`/`outputDirectory` overrides before pushing.
3. Approve committing and pushing the remediation changes to `origin/main` so Render and Vercel auto-deploy.
4. Set optional Render environment variables if desired:
   - `LLM_MAX_OUTPUT_TOKENS=1200`
   - `LLM_RETRY_ESTIMATE_SECONDS=30`
   - `GROQ_FALLBACK_MODEL=<optional-secondary-groq-model>`
5. Re-run post-deploy smoke checks on `/analyze`, `/reports/:shareId`, mobile drawer (`390 × 844`), Sample 2 / ambiguous AI intake, and `LeadCapture`.
