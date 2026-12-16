# Metrics

ModelMeter should measure an acquisition-and-value funnel without collecting unnecessary personal data. At the top, track landing-page visits, analyzer starts, and completed analyses. The primary product-value signal is a completed result with valid workload inputs, not simply a page view. Next, track explicit report saves and public-report opens; these indicate that a result was valuable enough to retain or share.

Lead metrics should distinguish form views, valid submissions, duplicate rejections, and confirmation-email delivery outcomes. The email address itself should not appear in logs or dashboards. Segmenting only by voluntarily selected spend band, where present, can help identify whether the form is attracting the intended audience without asserting customer value prematurely.

Operational metrics are equally important. Monitor API error rates by safe error code, shared rate-limit rejections, MongoDB connectivity, report retrieval latency, and LLM-budget reservations/settlements. Track the number of conservative settlements caused by missing provider usage or timeouts; a high value signals potential provider integration or timeout issues. Alert when the daily LLM budget approaches its cap, but do not expose budget internals to public users.

None of these metrics are implemented as product analytics in this repository. They are launch requirements for a privacy-reviewed, server-side observability system. Before collecting them, define retention periods, access controls, and a clear privacy notice. There is no live traffic, traction, or conversion result to report.
