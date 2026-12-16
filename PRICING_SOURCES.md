# Pricing sources

Verified on 2026-12-15. Prices are USD per million tokens and are encoded in `server/src/data/pricing/catalogue.ts` with the source URL and date on every model entry.

| Provider | Official source | Catalogue coverage |
| --- | --- | --- |
| OpenAI | https://developers.openai.com/api/docs/pricing | GPT-6.3 Astra, GPT-6.1 Terra, GPT-6 Luna; standard, cache-read/write, and Batch API rates. |
| Anthropic | https://www-cdn.anthropic.com/files/4zrzovbb/website/3684c2faafb97418665782cea0001f439f74b1d2.pdf | Claude Opus 4.1, Sonnet 4, and 3.5 Haiku; standard, cache, and batch rates. |
| Google Gemini | https://ai.google.dev/gemini-api/docs/pricing | Gemini 2.5 Pro, Flash, and Flash-Lite. Explicit cache creation/storage cannot be represented as one cache-write token rate, so caching is unavailable in the engine. |
| Mistral | https://docs.mistral.ai/inference/pricing | Mistral Large 4, Small 4, Ministral 3 3B. The cited table does not publish usable cache-write or batch token rates. |
| DeepSeek | https://api-docs.deepseek.com/quick_start/pricing/ | V4 Pro, V4.1 Flash peak and off-peak variants. Cache-hit rates exist, but a cache-write rate and batch rate do not; the engine does not calculate either lever. |
| Groq | https://console.groq.com/docs/models | GPT-OSS 120B, GPT-OSS 20B, Prompt Guard. No cache or batch prices are published. |

Unavailable means unavailable for calculation, never zero. DeepSeek peak rates are the default; off-peak is a separately named model and must be chosen deliberately. Provider pricing changes frequently, so the verification date is part of each record.
