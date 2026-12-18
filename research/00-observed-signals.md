# Quota signals observed first-hand

## OpenCode Zen free tier (opencode/deepseek-v4.1-flash-free)

- Observed: 2026-12-12 ~15:31 local, via T3 Code delegate (OpenCode driver).
- Load: 1 short preflight task, then 12 parallel research sessions started at once.
- Time to exhaustion: about 31 minutes. First success 14:28:20 UTC, first `provider.quota`
  error 14:59:52 UTC (OpenCode DB `session_message`). An earlier note said "about 2 minutes";
  that was wrong. The early errors at 14:32 UTC were `aborted` ("Step interrupted"), not quota.
- Spend before the limit: 219 successful requests, 1,013,394 uncached input, 11,585,152
  cache-read input, 31,401 output, 32,604 reasoning tokens. About $0.18 at the paid Zen price.
- Reset: `retryAfterMs` 35,444,000, which points at 2026-12-13 00:50:36 UTC. Error metadata
  reason `go_active` (class `FreeLimitGoActiveError`); a workspace without Go may differ.
- Exact error text returned to the client:

  > Free usage limit reached. This workspace has OpenCode Go: switch to an OpenCode Go
  > model to keep going (in OpenCode, /connect → OpenCode Go, then /models).
  > Details: https://opencode.ai/console/wrk_<workspace-id>/go

- Notes for freecode:
  - The limit is per workspace (account), not per session. Parallel fan-out on a free
    model burns the shared bucket fast.
  - The message upsells to a paid plan when one exists. Match on the stable prefix
    "Free usage limit reached" rather than the full string.
