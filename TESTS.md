# Test evidence

Automated tests use Vitest and mocks; they do not call OpenAI, Resend, MongoDB Atlas, or a deployed site.

1. Input token cost calculation uses a controlled per-million fixture price.
2. Output token cost calculation is independently asserted.
3. Combined monthly cost equals input plus output.
4. Cache savings are positive only when supported fixture rates exist.
5. Batch savings respect eligible traffic and documented batch rates.
6. Cheapest eligible tier selection is constrained by task and quality placement.
7. Sequential levers never exceed current spend, preventing double counting.
8. Multi-workload aggregate current/optimized totals equal the sum of lines; annual savings equals monthly savings times twelve.
9. Unknown pricing produces an unavailable-pricing warning rather than a fabricated value.
10. AI extraction rejects invalid provider and negative-token responses.
11. Missing AI fields remain `null` with clarification metadata.
12. AI request rate limiting and daily-budget rejection are covered through service seams.
13. A durable reservation settles once on success and conservatively settles on provider failure.
14. Report public DTOs exclude database identifiers; crawler HTML contains Open Graph metadata.
15. Lead payloads normalize email and reject unknown/invalid fields.
16. Report creation fails closed when the shared rate-limit store is unavailable.

Current local result: backend 39 tests and frontend 16 tests. There is no live MongoDB replica-set integration suite in this workspace; see `AUDIT.md` for the required manual transaction, index, concurrency, and recovery checks.
