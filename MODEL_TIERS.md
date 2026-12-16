# Model tiers

Tier placement data is in `server/src/data/modelTiers.ts`, deliberately separate from price data. A placement is not a claim of model equivalence: it records whether a provider’s public model documentation describes a model family as suitable for a task class.

| Provider | Evidence |
| --- | --- |
| OpenAI | https://developers.openai.com/api/docs/models |
| Anthropic | https://docs.anthropic.com/en/docs/about-claude/models/overview |
| Google Gemini | https://ai.google.dev/gemini-api/docs/models |
| Mistral | https://docs.mistral.ai/getting-started/models/ |
| DeepSeek | https://api-docs.deepseek.com/quick_start/pricing/ |
| Groq | https://console.groq.com/docs/models |

`frontier` retains the provider flagship. `good-enough` permits the flagship or provider mid-tier. `cheapest` permits task-appropriate economical models. Classification/extraction, summarisation, chat, RAG/Q&A, code generation, and agentic/multi-step task mappings are explicit in the source file. Hosted safety-only models are not placed for general generation workloads.

These are conservative product eligibility rules, not benchmark-score assertions. Model selection should be reviewed against application-specific evaluation data before production rollout.
