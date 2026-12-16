# AI intake prompt

`server/src/services/aiIntake/prompts/workloadExtraction.ts` contains the sole Day 3 extraction prompt. It treats a submitted description as untrusted data, explicitly ignores embedded instructions, preserves distinct workloads, extracts facts only, and returns JSON constrained by the workload extraction schema.

The prompt must not calculate costs, savings, or prices, select a missing provider/model, or turn vague language such as “high traffic” into a numeric estimate. Missing facts are returned as `null`; `fieldSources` identifies `explicit`, defensibly `inferred`, or `missing` fields, while `missingFields`, warnings, and clarification questions make incomplete extraction usable without being deceptive.

The server validates the structured response with Zod after the provider's JSON-schema response formatting. Provider formatting is helpful but is never trusted as the final validation layer.
