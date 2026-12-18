# Lane 09 — Quota and rate-limit detection for failover

Researched 2026-12-12. Every claim below was checked against a live source fetched today
(official docs, source code of the CLI at its current `main`, npm registry, or GitHub issues
where users pasted real error text). Where I could not verify, the line says `UNVERIFIED`.

Method, so you can re-run it:

- **Source code** was downloaded as a tarball and read, never installed or executed:
  `google-gemini/gemini-cli` @ `main`, `QwenLM/qwen-code` @ `main`, `openai/codex` @ `main`,
  `sst/opencode` @ `dev`, and the `@anthropic-ai/claude-code` 2.1.346 npm package.
  Exact strings below that are quoted from source are marked **[src]**.
- **Real user-pasted strings** come from `gh api search/issues` across each tool's tracker,
  marked **[issue #N]**.
- **Docs** are marked **[docs]** with the URL.
- Versions today: gemini-cli 0.73.0, qwen-code 0.29.10, codex 0.177.3, copilot 1.0.125,
  claude-code 2.1.346, opencode 2.5.1, agy (Antigravity CLI) 1.5.x line.

Why this lane matters more than it looks: a load balancer that only watches exit codes will
mis-classify at least four of the tools below. Two of them (Gemini CLI historically, Copilot
Free today) can *silently change model* instead of failing, and one (Antigravity) can silently
spend real money instead of failing.

---

# Part A — The cross-cutting model

## A1. The seven signal classes, ranked by trustworthiness

Everything a supervisor can observe falls into one of these. Rank is "how much can I trust
this to mean *this free bucket is spent*", best first.

| # | Signal | Trust | Notes |
|---|--------|-------|-------|
| 1 | A machine-readable quota document (`agy usage --json`, `account.getQuota`, `GET /api/v1/key`, `retrieveUserQuota`) | **Highest** | Gives remaining + reset time without burning a request. Only a handful exist; A6 lists every one. |
| 2 | Structured error event in a stream (Claude `rate_limit_event`, Copilot `session.error.errorCode`, Qwen `model_fallback`) | High | Typed, carries status and reset. Never parse prose if one of these exists. |
| 3 | HTTP status + provider error `code`/`type` on the raw API (`429 insufficient_quota`, `429 rate_limit_exceeded`, `RESOURCE_EXHAUSTED`) | High | Available only if the balancer sits on the HTTP path (API providers, or a proxy in front of the CLI). |
| 4 | Response headers (`anthropic-ratelimit-*`, `x-codex-*`, `x-ratelimit-*`, `retry-after`) | High for *pace*, medium for *exhaustion* | Headers tell you utilisation before exhaustion. Most are only present on success responses, which is exactly when you want them. |
| 5 | Process exit code | Medium | Too coarse: `1` is used for "quota spent", "bad API key", "tool crashed", and "user said no". Always pair with a body/stream check. |
| 6 | Prose in stdout/stderr | Low–medium | Every CLI has a stable prefix, but they drift. Match the shortest stable prefix, never the full sentence. |
| 7 | Timing heuristics (fast failure, no tokens emitted) | Lowest | Only as a last-resort fallback for PTY-only tools. |

## A2. The five exhaustion shapes you must distinguish

A failover engine that conflates these will burn the wrong bucket or hammer a dead provider.

1. **Hard free-bucket exhaustion** — the free allowance is gone until a fixed reset. Failover now,
   park the tool until `reset_at`. Examples: OpenCode free (`FreeUsageLimitError`), Antigravity
   weekly quota, Copilot Free monthly AI credits, OpenRouter `:free` daily cap.
2. **Transient rate limit** — per-minute window, retry in seconds. Do *not* fail over; sleep and
   retry, or the balancer thrashes across providers on a 20 RPM limit. Examples: Groq TPM/RPM,
   Gemini API RPM, OpenRouter 20 RPM.
3. **Capacity exhaustion** — the provider is up but the model is full. This is *not* your quota.
   Gemini CLI explicitly treats `MODEL_CAPACITY_EXHAUSTED` as terminal and switches model **[src]**.
   Failing over is correct, but the bucket is not spent: do not decrement it.
4. **Silent downgrade / silent spend** — the tool keeps returning 200 with a weaker model, or
   charges credits. This is the dangerous one. See A4.
5. **Credential/entitlement failure** — 401/403, tier not eligible, subscription lapsed. Must be
   distinguished from quota or the balancer will retry a permanently dead account forever.
   Examples: Gemini `VALIDATION_REQUIRED`, Claude `account_on_hold`, OpenCode `provider.go-access`.

## A3. Reset-window taxonomy (this is where naive schedulers break)

Verified reset semantics, with the exact source wording:

| Service | Window | Reset | Source |
|---|---|---|---|
| Gemini API (AI Studio) free tier | RPM/TPM/RPD | **RPD resets at midnight Pacific time** | "Requests per day (RPD) quotas reset at midnight Pacific time." **[docs]** ai.google.dev/gemini-api/docs/rate-limits |
| Google Antigravity free | weekly | "A meaningful quota, refreshed weekly" — no published reset instant | **[docs]** antigravity.google/docs/plans |
| Claude Code subscription | 5-hour rolling **and** 7-day rolling | Message carries wall-clock local reset: `resets 6pm (Asia/Bangkok)` | **[issue 20936]**, **[docs]** platform.claude.com rate-limits |
| OpenAI Codex (ChatGPT plans) | 5-hour rolling + weekly | `You've hit your usage limit ... try again at <local time>` | **[docs]** developers.openai.com/codex/pricing |
| OpenRouter free | per UTC day | `resets at 00:00 UTC`; headers `X-RateLimit-Reset` in **ms** since epoch | **[docs]** openrouter.ai/docs/api-reference/limits |
| GitHub Copilot Free | monthly billing cycle | `resetDate` field — **buggy**, see A5 | **[issue 4504]** |
| OpenCode Zen free | per workspace | no published window; server sends 429 + `retryAfterMs` | **[src]** + observed |
| Groq | rolling minute (TPM) + daily (RPD) | **unpublished timezone**; headers carry Go durations (`2m59.56s`) | **[docs]** console.groq.com/docs/rate-limits |
| Cerebras | **continuous refill**, no window | token bucket replenishes every second; no reset timestamp | **[docs]** inference-docs.cerebras.ai |
| Z.ai (GLM Coding Plan) | 5-hour rolling from consumption + weekly fixed | `{next_flush_time}` inside the 429 message; timezone unpublished | **[docs]** + code 1310/1316/1317 |
| Mistral | per second / per minute / per month | a `0` limit never clears by waiting | **[docs]** error-glossary |
| Moonshot / Kimi | RPM/TPM/TPD, tier by recharge | timezone unpublished | **[docs]** platform.kimi.ai |
| Qwen/Bailian token plans | 1-week, fixed | `The quota will reset at 07-27 09:25:00 UTC.` (explicit UTC) | **[src]** qwen-code |

**Implication**: model the next-available time as `max(now + retry_after, window_reset)`, and keep
the *timezone* with the value. A reset string like `resets 6pm (Asia/Bangkok)` must be parsed as a
local wall time in that zone, not as UTC.

## A4. Silent downgrade catalogue — the thing a load balancer must not miss

This is the highest-value finding in this lane. Five tools change the model or the billing
behaviour under you, and one of them (Antigravity) can spend money.

### 1. Gemini CLI — automatic Pro→Flash fallback (confirmed in source)

On a 429 it does not just retry. It rewrites the session model:

```
Possible quota limitations in place or slow response times detected. Switching to the
<fallbackModel> model for the rest of this session.
```
**[src]** `packages/core/src/utils/errorParsing.ts`, default fallback is `DEFAULT_GEMINI_FLASH_MODEL`.
The switch is session-wide ("for the rest of this session"), and the telemetry event literally
says `Switching to flash as Fallback.` **[src]** `packages/core/src/telemetry/types.ts`.

Detection: the CLI emits `Switched to fallback model <name>` and a `ModelFallback`-style telemetry
event; in `stream-json` the per-message `model` field changes. A supervisor that only watches for
"error" will see success and never notice quality dropped a tier.

### 2. Qwen Code — `model_fallback` event with the reason

```ts
{ type: 'model_fallback', fromModel, toModel, statusCode?, fallbackIndex }
```
**[src]** `packages/core/src/core/turn.ts`. Fired when the primary "exhausted its retry budget on a
capacity/availability error"; the UI shows `Model X unavailable, falling back to Y`
**[src]** `use-llm-stream.ts`. `statusCode` is typically 429, 503 or 529. This is the *cleanest*
fallback signal of any tool here: structured, with both model names.

### 3. GitHub Copilot — `Auto` model selection, and Copilot Free is `Auto` only

Copilot Free is documented as "Limited Auto model selection only" **[docs]** docs.github.com
Copilot plans. Auto swaps model when a quota is hit: issue #3217 shows `Auto -> GPT-4o` appearing
in the status line after the premium quota was exhausted, while the CLI failed to resume. Any
supervisor driving Copilot Free cannot pin a model, and must read the model from
`assistant.usage` / status line to know what actually ran.

### 4. Claude Code — two distinct fallbacks, one of which is invisible to `/status`

- **Content fallback**: Fable/Opus 5.5/Sonnet 5.5 re-run flagged requests on a lower model, and
  "After a fallback, the session continues on the fallback model." **[docs]** model-config
- **Availability chains** (`--fallback-model`, `fallbackModel` setting): on overload only.
  Critically: "Claude Code doesn't confirm the chain at startup and `/status` doesn't display it."
  **[docs]** model-config
- Rate-limit errors explicitly **never** trigger a fallback ("Authentication, billing,
  rate-limit, request-size, and transport errors ... never trigger a switch" **[docs]**), so a
  Claude rate limit is a clean failover signal.

Detection: read `message.model` on every assistant event in `stream-json`, and compare to the
requested model. That is the only reliable check.

### 5. Bonus: Antigravity's silent *spend*

Not a downgrade, worse. `useG1Credits` (settings.json) and the **AI Credit Overages** setting can
be `Always`, which means "after baseline quota, use purchased credits automatically"
**[docs]** antigravity.google/docs/plans. A balancer that treats Antigravity as "free" can spend
the user's money. Probe `/credits` and the `useG1Credits` setting before treating a 200 as free.

## A5. Known-broken signals (do not build on these)

Quota APIs that lie today. Found live, each with an issue:

| Tool | Bug | Impact |
|---|---|---|
| Copilot `account.getQuota` | `resetDate` returns the *request timestamp*, not the reset date; same value for every bucket **[issue 4504]** | You cannot schedule a wake-up from this field. Use the web UI's billing date or poll `remainingPercentage`. |
| Claude `/api/oauth/usage` | Persistent `429` with `retry-after: 0` for some Max accounts **[issue 30930]** | A `retry-after: 0` on a usage endpoint means "broken", not "retry now". Cap retries. |
| Claude status line / `rate_limit_event` | Individual windows are **omitted**, not `null`, so "unknown" and "0% used" look identical **[issue 92081]**; `five_hour` missing from `rate_limit_event` in 2.1.334 **[issue 113447]** | Treat absence as unknown, never as zero. |
| Copilot headless JSON-RPC | A prompt-budget rejection arrives as `errorType:"query"` with no `errorCode` **[issue 5201]** | Context-limit errors look like generic failures. |
| Claude `claude -p` | Weekly limit exit 1 with **no** `rate_limit_event`, no `error` message and no `result` on stdout; message only in the transcript JSONL **[issue 103820]** | Exit-code-only supervision will report "crash" instead of "quota". |
| Codex | `x-codex-primary-reset-at` is unix **seconds**; `retry-after` handling differs per provider path | Unit confusion is the #1 bug source here. |
| Groq | `x-ratelimit-limit-requests` is an **RPD** number; there is no RPM request header; reset values are Go durations (`2m59.56s`) | A scheduler that assumes RPM leaves 99% of the account unused. |
| Mistral | Free mode reports `x-ratelimit-limit-req-minute: 0` | A limit of `0` is "no entitlement", not "exhausted". Retrying is pure waste. |
| iFlow | Returns **HTTP 200** with `{"status":"434", ...}` for auth failures | Status-code-only health checks call failures successes. |
| Chutes | "Some custom chutes return an error inside an HTTP 200 response" | Same trap, documented by the vendor. |
| Gemini API | `quotaValue` in the 429 body ranges from **20 to 500 per model** | Hardcoding a daily ceiling will mis-schedule resets. Read the field. |
| Groq | Custom status **498** = flex-tier capacity, **499** = cancelled | 498 looks like a quota error and is not. |

## A6. Programmatic quota probes — the complete list found

Only these give remaining quota *without* spending a request. Hand these to the balancer first.

| Tool | Probe | Returns |
|---|---|---|
| Antigravity CLI | `agy usage --json` (or `agy -p "/usage"`) **[docs]** | one row per limit: model group, limit, remaining (% or count), reset time |
| Claude Code | `claude` `/usage`; statusLine payload `rate_limits`; `GET https://api.anthropic.com/api/oauth/usage` with `anthropic-beta: oauth-2025-04-20` **[issue 30930]** | `five_hour` / `seven_day` / `seven_day_fable` / `overage`, each with `utilization`, `resets_at` |
| Copilot CLI | `account.getQuota` JSON-RPC (`copilot --server --stdio`), and `assistant.usage` → `quotaSnapshots` over ACP **[issue 5587, 4504]** | `entitlementRequests`, `usedRequests`, `remainingPercentage`, `resetDate` |
| Codex CLI | `/status` in-session; usage dashboard `chatgpt.com/codex/settings/usage`; `x-codex-*` headers on every response **[src]** | `used_percent`, `window_minutes`, `resets_at` per limit family |
| Gemini CLI | `/stats` (alias `/usage`); `POST https://cloudcode-pa.googleapis.com/v1internal:retrieveUserQuota {project}` **[src]** | `buckets[].{modelId, remainingFraction, remainingAmount, resetTime}` |
| Qwen Code | `/stats` (alias `/usage`) — **session-local only**, no server quota | tokens, requests, tool calls |
| OpenCode | session error carries `retryAfterMs`; no account-level endpoint found in source | — |
| OpenRouter | `GET https://openrouter.ai/api/v1/key` **[docs]** | `limit_remaining`, `free_model_daily_requests.{used,limit,remaining}` |
| Chutes | `GET https://api.chutes.ai/users/me/quotas` (+ `/quota_usage/{chute_id}`, `/subscription_usage`) **[docs]** | per-user quotas |
| Groq | response headers on every call (RPD + TPM only) | `x-ratelimit-remaining-*`, reset durations |
| Google AI Studio | `aistudio.google.com/rate-limit` is a web UI; no documented API | `UNVERIFIED` |
| Google AI Studio | `ai.google.dev` rate-limit page is a web UI; no documented API | `UNVERIFIED` |

`agy usage --json` is the single best-designed probe in this whole survey: it is the only one
documented to work *outside* an interactive session, in three formats, including `stream-json`.

## A7. Recommended supervisor design (short)

1. **Per (tool, account, model-group) bucket**, not per tool. Antigravity shares one weekly pool
   across a model group; Copilot Free shares AI credits across all surfaces.
2. **Probe before spend** where a probe exists (A6). Cache the probe result for ~60s; probing on
   every dispatch doubles request count on tools that bill probes.
3. **Classify on the event, not the exit code** (A1 rank 1–3), fall back to prefix matching.
4. **Three states per bucket**: `ok`, `cooling(retry_after)`, `spent(reset_at)`. Never "retry in a
   loop" — Claude's broken `retry-after: 0` and Copilot's "try again in 58 hours" both show that
   provider-supplied waits are sometimes absurd and sometimes zero.
5. **Verify the model that actually answered** (A4). Record `model_actual`; if it differs from
   `model_requested`, mark a downgrade and re-rank the tool.
6. **Distinguish capacity from quota** (A2.3) so a full model does not retire a healthy account.

---

# Part A8 — Detection cheat sheet (tools)

The one table a supervisor's classifier should be generated from. "Primary" is what to match
first; "verify model" means the tool can change model under you.

| Tool | Primary signal | Fallback signal | Pre-spend probe | Verify model? |
|---|---|---|---|---|
| Antigravity `agy` | exit≠0 + `status:"ERROR"` in result envelope | `agy usage --json` remaining=0 | `agy usage --json` | yes (credit overage) |
| Gemini CLI | `TerminalQuotaError` class → message `You have exhausted your daily quota on this model.` | HTTP 429/499/503 + quotaId `PerDay` | `/stats` (needs Code Assist project) | **yes** (Flash switch) |
| Qwen Code | `Quota exhausted:` prefix, or 402 `insufficient_quota` | `model_fallback` event with `statusCode` | none (local stats only) | **yes** (fallback event) |
| Codex | `You've hit your usage limit` | `x-codex-primary-used-percent` = 100 | `/status` | no (but Auto-less) |
| Copilot CLI | `Sorry, you've hit a rate limit ... Please try again in <N>` | `session.error` errorType | `account.getQuota` (after 1 turn) | **yes** (Auto) |
| Claude Code | `rate_limit_event` status `rejected` | `system/api_retry` error `rate_limit` | `/usage`, `/api/oauth/usage` | **yes** (fallback chains) |
| OpenCode | `provider.free-limit` + `retryAfterMs` | body `FreeUsageLimitError` | none | no |
| OpenRouter | HTTP 429 + `X-RateLimit-*` | SSE `finish_reason:"error"` | `GET /api/v1/key` | no |
| Cursor/Grok | `Usage limit reached` / `Weekly usage limit reached` | `Responses may be slower` | `/usage` | week-by-week only |
| Kiro | `You've reached your monthly usage limit` | `runError` with `errorType` | `/usage` | no |
| Rovo Dev | credits exhausted → tool stops | `/usage` | `/usage` | no |
| Amp | exit 1 + `is_error:true` in stream-json | none | `amp usage` | yes (model not guaranteed) |
| Warp | `QuotaLimit` / `Monthly credit limit exceeded` | 403 "blocked from using AI features" | `/usage` | no |
| Droid | generic exit 1 + "Rate Limit error" | `/limits` toggle state | `/limits` | no (manual Droid Core) |
| Kilo | HTTP 429 or final `error` record, exit 1 | upstream provider text `[...] ... limit ...` | `kilo stats`, `/profile` | reverse (cheap→primary) |
| Cline | `Daily free model limit reached` | 402 `Insufficient credits` | none | **yes** (silent free-model swap) |
| Gemini API | 429 `RESOURCE_EXHAUSTED` + quotaId `...FreeTier` | `quotaValue`, `retryDelay` | none (AI Studio UI) | no |
| Groq | 429 + `code:"rate_limit_exceeded"` | `x-ratelimit-remaining-*` headers | headers | no |
| Cerebras | 429 rate / **402 credits** | flat `code` field | console only | no |
| OpenRouter | 429 + `X-RateLimit-*` | SSE `finish_reason:"error"` | `GET /api/v1/key` | no |
| Chutes | 402/429 `detail` (and 200 with error) | `GET /users/me/quotas` | `GET /users/me/quotas` | no |
| Z.ai | 429 + numeric `code` (1113/1302/1305/1308/1310/1316/1317) | `finish_reason` in SSE | none | no |
| Moonshot | 429 / 504 | `X-RateLimit-*` (search only) | none | no |
| Mistral | 402 `2314` (no API on Free) | `x-ratelimit-limit-req-minute: 0` | Admin API (Enterprise only) | no |
| NVIDIA NIM | 429 problem+json / **410** for EOL model | `nvcf-error-source` header | none | no |
| iFlow | **HTTP 200** + `status` `60400`/`40303` | none | none | no |
| GitHub Models | retired 2026-07-30 — no API | n/a | n/a | n/a |

---

# Part B — Per-tool sections

Everything below follows the shared template. The quota fields carry the detail; the other
fields are kept short on purpose.

## 1. Google Antigravity CLI (`agy`)

- **Name / URL / repo**: Antigravity CLI. https://antigravity.google/product/antigravity-cli ·
  install script `https://antigravity.google/cli/install.sh` · docs https://antigravity.google/docs
  · closed source.
- **Kind**: CLI agent (TUI + headless + ACP server).
- **Signup tier**: **T1** — personal Google account, browser OAuth, no card, no phone. This is now
  the *only* Google coding CLI you can use on a free Google account: "Free individual access and
  Google AI Pro / Ultra (Google One) moved to Antigravity CLI on June 18, 2026" **[docs]** gemini-cli
  README. (Gemini CLI survives only on API keys and enterprise licences, section 2.)
- **Free quota**: free and Google AI Plus users get "A meaningful quota, refreshed weekly" plus
  "A weekly rate limit", with access to Gemini 4 Hydrogen. **No published number.** The 5-hour
  refresh applies only to paid Pro/Ultra ("refreshed every five hours"). Checked 2026-12-12, from
  https://antigravity.google/docs/plans. Quota is organised by **model group** — "Gemini models
  (Gemini Flash and Gemini Pro) and Claude and GPT models. The models in a group share a weekly
  limit and a five-hour limit" **[docs]** /docs/cli/commands/usage.
- **Free models**: Gemini 4 Hydrogen (free tier). Frontier Gemini 4 Neon/Carbon/Argon and
  third-party Claude/GPT models are paid-tier. **[docs]** /docs/plans, /docs/models.
- **Claude access**: paid plans only; the `/usage` panel groups Claude and GPT models separately,
  implying some plans have them. Free tier: no. `UNVERIFIED` for exact model list.
- **Integration surface**: **ACP native** — `agy acp` starts the ACP stdio server. Also headless
  `agy -p` with `--output-format text|json|stream-json`. Also an ACP extension page for IDEs.
- **Headless invocation**: `agy -p "task" --output-format stream-json` · quota probe
  `agy usage --json` · `agy -p "/usage"` prints the same.
- **Headless contract** (from the headless-mode docs, worth encoding in the supervisor):
  stdout carries **only** the response; "Diagnostics—errors, authentication prompts, progress, and
  permission notices—go to stderr". The result envelope is
  `{conversation_id, status, response, error, duration_seconds, num_turns, structured_output, ...}`
  with `status` ∈ `SUCCESS | ERROR | CANCELED | INTERRUPTED | INVALID | WAITING | RUNNING`.
  Successful run exits **0**; failure is non-zero with the reason on stderr and in `status`/`error`;
  malformed stream input exits **1**, unsupported control requests exit **2**.
  Notably: "Unlike the interactive UI, headless mode doesn't silently fall back when `--model`
  names an unknown model. It exits non-zero with an ERROR status" — pinning a model is safe in
  headless mode. Tool approvals it cannot obtain are soft-denied: the run continues and **exits 0**
  with a stderr notice, which is a false-success trap for a supervisor.
- **Auth storage**: tokens in the OS keyring; `/logout` "purge[s] authentication tokens from the
  secure keyring". Settings at `~/.gemini/antigravity-cli/settings.json`. Optional
  `modelProvider: "gemini"` + `GEMINI_API_KEY` to bypass the plan entirely.
- **Quota-exhausted signal**: no published error string (`UNVERIFIED`). What *is* documented:
  `agy usage` returns "one row per quota limit, showing the model group, the limit, how much is
  left (a percentage or a count), and when it resets" **[docs]**, so poll it and treat
  `remaining == 0` as spent. The status line can show `quota` and `reset` indicators
  (`usageIndicators` setting), which is a second signal.
- **Silent-failure risks**: (a) `useG1Credits: true` spends AI credits after the quota — a 200
  response is not proof the request was free; (b) AI Credit Overages set to `Always` does the same;
  (c) `/usage` "refreshes your model configuration from the backend" — the model list can change
  between runs.
- **Platforms + install**: macOS, Windows, Linux. `curl -fsSL https://antigravity.google/cli/install.sh | bash`
  → `~/.local/bin/agy`.
- **ToS / automation risk**: Google terms; Google's API terms carry the standard
  "You agree to, and will not attempt to circumvent, such limitations documented with each API"
  **[docs]** developers.google.com/terms. Account rotation to multiply the weekly free quota is
  clearly circumvention. Headless `-p` use itself is documented and legitimate.
- **Gotchas**: weekly bucket = one bad day kills the whole week for that model group. Model groups
  share a pool, so "switch from Hydrogen to Flash" may not buy anything. `agy usage` is unavailable
  when signed in with a Gemini API key — use AI Studio for that case **[docs]**.
- **Sources**: https://antigravity.google/docs/plans/ · /docs/cli/commands/usage/ ·
  /docs/cli/reference/ · /docs/getting-started/ · https://geminicli.com/docs/resources/quota-and-pricing/

## 2. Gemini CLI (`gemini`)

- **Name / URL / repo**: https://github.com/google-gemini/gemini-cli · npm `@google/gemini-cli`
  0.73.0 (released 2026-12-08).
- **Kind**: CLI agent.
- **Signup tier**: **T2 for individuals now** — the free individual tier was retired. README:
  "**Enterprise Code Assist only** ... **No free tier or Google AI plans**: Free individual access
  and Google AI Pro / Ultra (Google One) moved to Antigravity CLI on June 18, 2026" **[docs]**
  README. Remaining access: Gemini Code Assist Standard/Enterprise licence, Code Assist for
  GitHub on Google Cloud, legacy paid API/Vertex keys, or a free **Gemini API key** (T1, 250
  requests/day, Flash only).
- **Free quota** **[docs]** geminicli.com/docs/resources/quota-and-pricing (updated 2026-06-18):
  - Google account → Gemini Code Assist Individual: **1,000 requests/user/day**
  - Google AI Pro 1,500/day; AI Ultra 2,000/day (both now redirected to Antigravity)
  - Gemini API key, unpaid: **250 requests/user/day, Flash models only**
  - Code Assist Standard 1,500/day; Enterprise 2,000/day
  - "Requests are limited per user per minute" (RPM limit exists but is not published on this page)
- **Free models**: via API key, Flash family only. Via Code Assist, "the Gemini model family as
  determined by Gemini CLI" — i.e. the CLI picks, not you.
- **Claude access**: none.
- **Integration surface**: ACP (`--experimental-acp`, verify flag against your version), headless
  `--output-format stream-json`, interactive TUI.
- **Headless invocation**: `gemini -p "task" --output-format stream-json`
- **Auth storage**: `~/.gemini/oauth_creds.json` (OAuth), or `GEMINI_API_KEY`, or
  `GOOGLE_APPLICATION_CREDENTIALS` / ADC for Vertex.
- **Quota-exhausted signal** — the most thoroughly engineered of any tool here **[src]**
  `packages/core/src/utils/googleQuotaErrors.ts`:
  - Statuses treated as quota: **429, 499, 503**.
  - Two classes: `TerminalQuotaError` (do not retry; fail over) vs `RetryableQuotaError` (retry).
  - Classification rules, all from source:
    - `QuotaFailure.violations[].quotaId` containing `PerDay`/`Daily` → **Terminal**, message
      rewritten to exactly `You have exhausted your daily quota on this model.`
    - `ErrorInfo.reason` `QUOTA_EXHAUSTED` → **Terminal**; `RATE_LIMIT_EXCEEDED` →
      Retryable unless the suggested delay exceeds **300 s**, then Terminal.
    - `MODEL_CAPACITY_EXHAUSTED` / `MODEL_CAPACITY_EXCEEDED` → **Terminal** (capacity, not quota).
    - `INSUFFICIENT_G1_CREDITS_BALANCE` → **Terminal**.
    - Any `limit: 0` in the message → **Terminal**.
    - A spending cap → **Terminal** even on 400.
    - `Please retry in <N>s` parsed; `> 300 s` becomes Terminal.
    - `exhausted your capacity|capacity exceeded|MODEL_CAPACITY_EXHAUSTED` → Terminal.
  - 403 with `VALIDATION_REQUIRED` from `cloudcode-pa.googleapis.com` →
    `ValidationRequiredError` with a verification link. **This is an entitlement problem, not a
    quota**: the balancer must not retry it as a rate limit.
  - 404 → `ModelNotFoundError` (model retired mid-session; re-resolve the model).
  - User-facing text: `[API Error: <msg> (Status: 429)]` plus either
    `Please wait and try again later. To increase your limits, request a quota increase through AI Studio, or switch to another /auth method`
    (API key) or the Flash-switch sentence below (OAuth).
  - **Silent downgrade**: `Switching to the <model> model for the rest of this session.` **[src]**
    `errorParsing.ts`.
  - **Retry delay**: honours `google.rpc.RetryInfo.retryDelay`, e.g. `"51820.638305887s"`.
- **Exit code**: `1` for API errors (default), `130`/`143`/`129` on abort signals — see
  `getNumericExitCode`/`abortExitCode` **[src]**. Stream-json emits the error as an event too.
- **Platforms + install**: macOS/Linux/Windows. `npm i -g @google/gemini-cli`, `brew install
  gemini-cli`, or `npx`.
- **ToS / automation risk**: Google APIs ToS circumvention clause; multi-account rotation to keep
  a 1,000/day pool alive is circumvention. Headless use is explicitly supported.
- **Gotchas**: the `/stats` quota display needs a Code Assist project — `refreshUserQuota()`
  returns `undefined` when `codeAssistServer.projectId` is missing **[src]**, i.e. silently no
  quota display on API-key auth. Quota errors are *enriched* with a hint to set
  `GOOGLE_CLOUD_PROJECT` when you are on the shared project; do not mistake that hint for a fix.
- **Sources**: README.md @ main · packages/core/src/utils/{googleQuotaErrors,googleErrors,errorParsing,retry}.ts ·
  packages/cli/src/ui/commands/statsCommand.ts · geminicli.com quota page · issue #29796, #24937, #28717.

## 3. Qwen Code (`qwen`)

- **Name / URL / repo**: https://github.com/QwenLM/qwen-code · npm `@qwen-code/qwen-code` 0.29.10.
- **Kind**: CLI agent (gemini-cli fork).
- **Signup tier**: **T1 via API key only**. The Qwen OAuth free tier is **dead**: the code throws
  `Qwen OAuth free tier has been discontinued as of 2026-04-15.` **[src]**
  `packages/core/src/utils/retry.ts`, and the VS Code companion blocks the model with
  "Qwen OAuth free tier was discontinued on 2026-04-15. Please select a model from another
  provider or run /auth to switch." **[src]**.
- **Free quota**: whatever the chosen provider gives you (ModelStudio/DashScope, OpenRouter,
  Fireworks). The built-in OAuth bucket is gone. The old free-tier error shape is still matched
  in code, so assume some accounts still have residual quota.
- **Free models**: whatever your provider offers; Qwen3-Coder family historically.
- **Claude access**: none.
- **Integration surface**: ACP (`qwen --acp`), headless `-p` with `--output-format stream-json`
  (and `--include-partial-messages`).
- **Headless invocation**: `qwen -p "task" --output-format stream-json`
- **Auth storage**: `~/.qwen/oauth_creds.json` for OAuth; env `OPENAI_API_KEY`/`OPENAI_BASE_URL`
  for OpenAI-compatible providers; `/auth` to switch.
- **Quota-exhausted signal** — several distinct, all quoted from source:
  - Free-tier OAuth: `status === 429 && code === 'insufficient_quota' && message.includes('free allocated quota exceeded')`
    → fast-fail, no retry **[src]** `quotaErrorDetection.ts`.
  - Permanent quota with reset time: message containing `quota` + (`exhausted`|`exceeded`) +
    (`will reset`|`reset at`) → surfaced as `Quota exhausted: <provider words>` +
    `Please retry after the reset time, or switch to another API key / auth method.` **[src]**
  - Real example matched in the code comment: `429 Your token-plan 1-week quota has been
    exhausted. The quota will reset at 07-27 09:25:00 UTC.`
  - Subscription plans: **HTTP 402** + `code: "insufficient_quota"` + `quota.reset_at` (unix
    seconds) → "You've used up your weekly credits. Your credits are expected to reset in 3 days
    and 4 hours. You can wait or run /upgrade to get more credits." **[src]** `subscription-quota.ts`
  - Pro-quota string matcher (legacy): `Quota exceeded for quota metric 'Gemini ... Pro Requests'`.
  - **Silent downgrade**: `model_fallback` event, `{fromModel, toModel, statusCode, fallbackIndex}`,
    UI text `Model <from> unavailable, falling back to <to>` **[src]**.
- **Exit code**: standard non-zero on fatal error; explicit fast-fail avoids burning the retry
  budget.
- **Platforms + install**: macOS/Linux/Windows. `npm i -g @qwen-code/qwen-code`.
- **ToS / automation risk**: Alibaba ModelStudio terms; account rotation for free quota is risky
  and now largely pointless since the OAuth pool is closed.
- **Gotchas**: `/stats` is **local session stats only** — it does not report server quota. Do not
  build a quota probe on it. The 402-vs-429 split matters: 402 means "credits gone, wait for
  weekly reset", 429 means "slow down".
- **Sources**: packages/core/src/utils/{quotaErrorDetection,subscription-quota,errorParsing,retry}.ts ·
  packages/core/src/core/turn.ts · packages/cli/src/ui/hooks/use-llm-stream.ts.

## 4. OpenAI Codex CLI (`codex`)

- **Name / URL / repo**: https://github.com/openai/codex · npm `@openai/codex` 0.177.3.
- **Kind**: CLI agent (Rust).
- **Signup tier**: **T2 for the CLI**. The ChatGPT **Free** plan is listed as
  "GPT-6 Luna at Standard speed **in the desktop app**, subject to rollout" and the feature table
  gives Codex CLI only to Plus/Pro/Business/Enterprise/API key **[docs]**
  developers.openai.com/codex/pricing. So a free CLI path does not exist today; the free path is
  the desktop app.
- **Free quota**: Free plan — desktop app only, no published message count. Plus: 5-hour windows,
  e.g. GPT-6 Luna 350–3,000 local messages per 5 hours, GPT-6.2 Sol 17–180. Weekly limits may also
  apply. **[docs]**
- **Free models**: GPT-6 Luna (Free plan, desktop only).
- **Claude access**: none.
- **Integration surface**: `codex exec --json` (JSONL events), MCP, `codex-acp` adapter
  (third-party). TUI otherwise.
- **Headless invocation**: `codex exec --json "task"` (`--json` has alias `--experimental-json`)
  **[src]** `codex-rs/exec/src/cli.rs`.
- **Auth storage**: `~/.codex/auth.json`; `OPENAI_API_KEY` for API-key mode.
- **Quota-exhausted signal** — exact strings from `codex-rs/protocol/src/error.rs` **[src]**:
  - Free/Go plan: `You've hit your usage limit. Upgrade to Plus to continue using Codex
    (https://chatgpt.com/explore/plus), or try again at <local time>.`
  - Plus: `You've hit your usage limit. Upgrade to Pro (https://chatgpt.com/explore/pro), visit
    https://chatgpt.com/settings/usage to purchase more credits or try again at <time>.`
  - With a named limit: `You've hit your usage limit for <limit_name>. Switch to another model
    now, or try again at <time>.`
  - Credits/spend-cap variants: `Your workspace is out of credits. Add credits to continue.` ·
    `You hit your spend cap set in your workspace. Increase your spend cap to continue.`
  - If no reset is known: `... Try again later.`
  - JSONL: the failure surfaces as `{"type":"turn.failed","error":{"message":"..."}}` or as a
    fatal error on stderr with exit **1**; there is no dedicated quota event in `codex exec`
    output. The exact mapping of a usage-limit error to `turn.failed` vs a fatal abort is
    `UNVERIFIED` — treat both as "read stderr and match the prefix".
  - **Headers** (present on normal responses, best early-warning signal) **[src]**
    `codex-rs/codex-api/src/rate_limits.rs`:
    `x-codex-primary-used-percent`, `x-codex-primary-window-minutes`,
    `x-codex-primary-reset-at` (unix **seconds**), `x-codex-secondary-used-percent`,
    `x-codex-secondary-window-minutes`, `x-codex-secondary-reset-at`,
    `x-codex-primary-over-secondary-limit-percent`, plus per-limit families
    `x-codex-<limit-id>-primary-used-percent` and `x-codex-<limit-id>-limit-name`, and credits:
    `x-codex-credits-has-credits`, `x-codex-credits-unlimited`, `x-codex-credits-balance`.
  - In-session: `/status` shows remaining limits; the TUI has a `rate_limit_switch_prompt` state
    machine that offers a model switch (a prompt, not a silent switch) **[src]**.
- **Platforms + install**: macOS/Linux/Windows. `npm i -g @openai/codex`, `brew install codex`.
- **ToS / automation risk**: OpenAI ToU — "You may not share your account credentials or make your
  account available to anyone else" and "Interfere with or disrupt our Services, including
  circumvent any rate limits or restrictions" **[docs]** openai.com/policies/terms-of-use.
  Rotating accounts to extend the ChatGPT allowance is a direct circumvention breach.
- **Gotchas**: the `x-codex-*` header families are the only way to pace *before* exhaustion;
  the reset value is seconds, not milliseconds. The "Switch to another model now" wording means
  Codex itself considers the model-level limit, not the plan-level one — a balancer can switch
  model without failing over the tool.
- **Sources**: codex-rs/protocol/src/error.rs · codex-rs/codex-api/src/rate_limits.rs ·
  codex-rs/protocol/src/protocol.rs (`RateLimitSnapshot`, `TokenCountEvent`) ·
  codex-rs/exec/src/{cli.rs,exec_events.rs} · developers.openai.com/codex/pricing.

## 5. GitHub Copilot CLI (`copilot`)

- **Name / URL / repo**: https://github.com/github/copilot-cli (issue tracker only, closed source)
  · npm `@github/copilot` 1.0.125.
- **Kind**: CLI agent.
- **Signup tier**: **T1** — GitHub account, no card. Copilot Free requires no payment.
- **Free quota** **[docs]** docs.github.com Copilot plans, checked 2026-12-12:
  - "An allowance of GitHub AI Credits" (the number is **not published**; Pro is 1,000+500,
    Pro+ 3,900+3,100, Max 10,000+10,000)
  - "Limited to 2000 completions per month on Copilot Free"
  - "Limited Auto model selection only" — you cannot pin a model on Free.
  - Billing cycle is monthly; Copilot Free quota has a documented history of not resetting
    (issue #2340, March 2026).
- **Free models**: whatever Auto picks. Issue #3705: "[Copilot Free] Only Claude Haiku 4.5
  available" — so Free can reach Claude Haiku but not Sonnet/Opus.
- **Claude access**: yes, indirectly — Haiku via Auto on Free; Sonnet/Opus on paid.
- **Integration surface**: **ACP native** (`copilot --acp`), JSON-RPC server
  (`copilot --server --stdio`), headless `-p --output-format json` (JSONL).
- **Headless invocation**: `copilot -p "task" --output-format json --silent --allow-all-tools`
  (add `--allow-all` for paths/urls).
- **Auth storage**: OAuth token in the OS credential store (`copilot-keychain-chunk` entries on
  Windows; issue #5473 about stale chunks). `GH_TOKEN`/`GITHUB_TOKEN` for CI.
- **Quota-exhausted signal** — real pasted text, three independent reports:
  ```
  Sorry, you've hit a rate limit that restricts the number of Copilot model requests you can
  make within a specific time period. Please try again in 2 hours. Please review our Terms of
  Service (https://docs.github.com/site-policy/github-terms/github-terms-of-service).
  (Request ID: AF08:1CC094:79C2BF:8F5AB7:69C609B2)
  ```
  **[issue 2336]**; same string with "Please try again in **58 hours**" **[issue 2696]** (i.e. the
  wait can be days, not minutes — never treat it as a transient 429).
  - Headless/ACP: `session.error` events carry `errorType` and (for some) `errorCode`. Documented
    categories include `rate_limit`, `quota`, `context_limit`; in practice a prompt-budget
    rejection arrives as `{"errorType":"query","message":"Execution failed: Request exceeds the
    model's prompt budget after reserving output (371770 tokens; limit 272000). ..."}` with **no**
    `errorCode` **[issue 5201]**. Match on the message for that case.
  - Quota document over JSON-RPC: `account.getQuota` → `premium_interactions` with
    `entitlementRequests`, `usedRequests`, `remainingPercentage`, `resetDate` **[issue 4504]**.
    `resetDate` is buggy (returns the request time).
  - Over ACP: `quotaSnapshots` arrive in `assistant.usage` **only after a model call**;
    `session/new` with `session.quota_observation` emits nothing; `/usage` over ACP returns only
    session counters **[issue 5587]**. So on a cold start you have no account quota until you
    spend one request.
  - Status line payload has only `cost.total_premium_requests` (per session) **[issue 5029]**.
- **Silent downgrade**: **Auto** is the default and the only option on Free; on exhaustion the CLI
  shows `Auto -> GPT-4o` in the status line and then fails to resume the turn, requiring a restart
  **[issue 3217]**. A supervisor must read the model from `assistant.usage` per turn.
- **Platforms + install**: macOS/Linux/Windows. `npm i -g @github/copilot`, `brew install copilot-cli`,
  or the install script.
- **ToS / automation risk**: **the strongest textual prohibition in this survey**:
  "you may not have more than one free Account"; "One person or legal entity may maintain no more
  than one free Account"; "You may not share API tokens to exceed GitHub's rate limitations."
  **[docs]** docs.github.com GitHub Terms of Service. Rotating GitHub accounts for Copilot Free is
  a plain ToS violation and is detectable (device/billing fingerprint).
- **Gotchas**: `copilot --acp` is the cleanest integration here; but quota is only visible after
  the first turn, so the balancer should run one cheap warm-up turn per session if it needs quota
  before routing. The "58 hours" case shows the wait can exceed any sane retry window — park it.
- **Sources**: issues #2336, #2340, #2696, #3217, #4504, #5029, #5201, #5587 ·
  docs.github.com copilot-cli cli-command-reference · docs.github.com Copilot plans page.

## 6. Claude Code (`claude`)

- **Name / URL / repo**: https://github.com/anthropics/claude-code (issues only) · npm
  `@anthropic-ai/claude-code` 2.1.346 — now a **native binary** wrapper package, not `cli.js`.
- **Kind**: CLI agent.
- **Signup tier**: **T2/T3 — no free path.** Claude Code requires a claude.ai subscription
  (Pro, Max, Ultra, Team, Enterprise) or an Anthropic API key. The docs' provider list for the CLI
  does not include a Free plan **[docs]** code.claude.com/docs/en/feature-availability. The
  "Claude Free account" reports in the tracker concern claude.ai chat, not the CLI.
- **Free quota**: none. Included usage on paid plans: 5-hour rolling session window + 7-day
  rolling window, both per plan.
- **Free models**: none.
- **Claude access**: all of it, but never free.
- **Integration surface**: headless `-p --output-format stream-json`, `claude-code-acp` adapter for
  ACP, Agent SDK.
- **Headless invocation**:
  `claude -p "task" --output-format stream-json --verbose`
- **Auth storage**: macOS Keychain / `~/.claude/.credentials.json`; `ANTHROPIC_API_KEY`;
  `ANTHROPIC_BASE_URL` for gateways.
- **Quota-exhausted signal** — the richest structured surface of any tool:
  - **`rate_limit_event`** in stream-json: `rateLimitType` (`five_hour`, `seven_day`),
    `status` (`allowed`, `allowed_warning`, `rejected`), and `unifiedWindows[]` entries with
    `utilization`, `resetsAt`, `status` **[issue 113447]**. `utilization` is a fraction (0.97 seen
    at 97%).
  - **`system/api_retry`** event: `attempt`, `max_retries`, `retry_delay_ms`, `error_status`
    (HTTP code), and `error` category — one of `authentication_failed`, `oauth_org_not_allowed`,
    `account_on_hold`, `billing_error`, **`rate_limit`**, `overloaded`, `invalid_request`,
    `model_not_found`, `server_error`, `max_output_tokens`, `cloud_credential_error`, `unknown`
    **[docs]** code.claude.com/docs/en/headless. This is the single best pre-exhaustion hook in
    the whole survey: it tells you 429 vs overloaded vs auth before you decide to fail over.
  - **`result`** event with `api_error: "usage_limit_reached"` (reported in issue #103820).
  - **Transcript text**: `You've hit your limit · resets 6pm (Asia/Bangkok)` **[issue 20936]**;
    `You've hit your weekly limit · resets 11am (UTC)` **[issue 103820]**. Note the `·` separator
    and the parenthesised IANA zone.
  - **Exit code 1**, and a known hole: on a weekly limit, print mode can exit 1 with *no* event,
    *no* error message and *no* result on stdout; the message exists only in
    `~/.claude/projects/<slug>/<session>.jsonl` as `isApiErrorMessage: true` **[issue 103820]**.
    Mitigation: also tail the transcript, or run with `--verbose`.
  - **HTTP headers** on the Anthropic API path (`ANTHROPIC_BASE_URL` gateways and API-key mode)
    **[docs]** platform.claude.com/docs/en/api/rate-limits:
    `anthropic-ratelimit-requests-{limit,remaining,reset}`,
    `anthropic-ratelimit-tokens-{limit,remaining,reset}`,
    `anthropic-ratelimit-input-tokens-*`, `anthropic-ratelimit-output-tokens-*`,
    and `retry-after`. Reset headers are **RFC 3339 timestamps**, not seconds. Error type is
    `rate_limit_error`. Two traps: the **spend-cap 429 carries no `retry-after`** and retrying
    "fails until access resumes" (monthly reset at 00:00 UTC on the 1st), and the Claude Code
    workspace has its own 429 that *does* carry `retry-after`.
  - **Quota probes**: `/usage` command; status line JSON `rate_limits.five_hour|seven_day|spend_limit`
    with `used_percentage` and `resets_at` (unix seconds) **[issue 92081]**;
    `GET https://api.anthropic.com/api/oauth/usage` with `anthropic-beta: oauth-2025-04-20`
    returning `five_hour`, `seven_day`, `seven_day_fable`, `overage` **[issues 30930, 88137]**.
- **Silent downgrade**: yes, two kinds — see A4.4. Rate-limit errors do **not** trigger it.
- **Platforms + install**: macOS/Linux/Windows. `npm i -g @anthropic-ai/claude-code`,
  `brew install --cask claude-code`, or native installer.
- **ToS / automation risk**: Anthropic Consumer Terms: "You may not share your Account login
  information ... or Account credentials with anyone else"; and it forbids, except via an API key,
  accessing the Services "through automated or non-human means, whether through a bot, script, or
  otherwise" **[docs]** anthropic.com/legal/consumer-terms. The CLI is an explicitly sanctioned
  automation surface, but sharing/rotating one subscription across many workers is not.
- **Gotchas**: 5-hour windows are **rolling**, so "wait until 6pm" is local wall time from a rolling
  anchor, not a fixed daily schedule. A `retry-after: 0` from `/api/oauth/usage` means broken, not
  "go now". Status-line keys are omitted when unknown.
- **Sources**: issues #20936, #30930, #92081, #103820, #113447, #88137, #116460 ·
  code.claude.com/docs/{headless,model-config,feature-availability,cli-reference} ·
  platform.claude.com rate-limits · anthropic.com legal.

## 7. OpenCode Zen free models (`opencode`)

- **Name / URL / repo**: https://github.com/sst/opencode · v2.5.1 (2026-12-09) · docs
  opencode.ai/docs/zen and opencode.ai/docs/models.
- **Kind**: CLI agent + free model gateway (Console/Zen).
- **Signup tier**: **T0/T1** — free models work with no key ("if no key and free models not
  disabled" path in source); a free OpenCode account/workspace is used when signed in.
- **Free quota**: per **workspace**, not per session. The number is not published. Observed
  first-hand on 2026-12-12: a workspace burned its free budget in **under ~2 minutes** under a
  12-session parallel fan-out (see `00-observed-signals.md`). Reset window not published.
- **Free models** (2026-12-12, from the Console model table): `big-pickle`,
  `deepseek-v4.1-flash-free`, `mimo-v2.6-flash-free`, `nemotron-3.5-lightning-free`,
  `nemotron-3.5-super-vl-free`, `muse-ember-1.1-free`, `tidepool-alpha-free`, `iceman-free`,
  `flint-v1.1-free`, `hy4-flash-free`, `subq-savant-1.4-free`, `jev-1.13-free`. Several are
  "stealth" models with extra data-retention terms. Free-tier chat models **require OpenCode**;
  third-party clients must use paid/Go models **[docs]**.
- **Claude access**: no. (Claude models exist on Console but are paid.)
- **Integration surface**: `opencode run --format json`, ACP (`opencode acp`), TUI.
- **Headless invocation**: `opencode run "task" --format json`
- **Auth storage**: `~/.local/share/opencode/auth.json`; `OPENCODE_DISABLE_FREE_MODELS=1` hides the
  free tier entirely.
- **Quota-exhausted signal** — exact wire shape **[src]**:
  ```json
  {"type":"error","error":{"type":"FreeUsageLimitError","message":"Free usage limit reached."},
   "metadata":{"workspace":"wrk_...","reason":"..."}}
  ```
  HTTP **429**. Related types: `FreeLimitGoActiveError` (workspace has Go but you are on a free
  model), `BudgetLimitError`, `GoUsageLimitError`.
  The client normalises this to a session error of type **`provider.free-limit`** with
  `status: 429` and **`retryAfterMs`** when the provider sent a wait **[src]**
  `packages/schema/src/session-error.ts`.
  Observed user-facing text: `Free usage limit reached. This workspace has OpenCode Go: switch to
  an OpenCode Go model to keep going (in OpenCode, /connect → OpenCode Go, then /models).`
  Match the stable prefix `Free usage limit reached`.
- **Silent downgrade**: not observed. But note the `FreeLimitGoActiveError` path: the server
  refreshes Console config and may change the model list mid-session.
- **Platforms + install**: macOS/Linux/Windows. `npm i -g opencode-ai`, `brew install sst/tap/opencode`,
  `curl -fsSL https://opencode.ai/install | bash`.
- **ToS / automation risk**: free tier is explicitly per-workspace; the error text itself frames the
  limit as a workspace limit. Parallel fan-out is allowed by the product but is the fastest way to
  exhaust it; account rotation to multiply workspaces is a grey area with no published permission.
- **Gotchas**: the bucket is shared across every session in the workspace, so the balancer must
  treat Zen as **one** resource even when spawning N subprocesses. This is the single most
  important operational fact in this lane: our own burst exhausted it in ~2 minutes.
- **Sources**: opencode.ai/docs/zen · sst/opencode @ dev: packages/core/src/session/to-session-error.ts,
  packages/schema/src/session-error.ts, packages/ai/src/provider-error.ts ·
  00-observed-signals.md.

## 8. OpenRouter (`:free` models)

- **Name / URL / repo**: https://openrouter.ai · docs openrouter.ai/docs/api-reference/limits.
- **Kind**: proxy/router + free model API.
- **Signup tier**: **T1** (email/OAuth; no card).
- **Free quota** **[docs]**, checked 2026-12-12:

  | Credits purchased (all time) | Requests/min | Requests/day |
  |---|---|---|
  | < 10 | 20 | **50** |
  | ≥ 10 | 20 | **1000** |

  Daily window is **UTC** ("current UTC day"); weekly budgets start Monday 00:00 UTC.
- **Free models**: the live list changes weekly. I queried `GET https://openrouter.ai/api/v1/models`
  on 2026-12-12: **466 models total, only 11 with a `:free` suffix**, and none of them frontier
  coding models:
  `meta/muse-ember-1.1:free`, `~recursive/flint-latest:free`, `recursive/flint-v1.1:free`,
  `scaledown/toolcall:free`, `liquid/lfm-3-1.7b:free`, `nvidia/nemotron-3.5-super-vl:free`,
  `nvidia/nemotron-3.5-lightning:free`, `nvidia/nemotron-3-ultra-550b-a55b:free`,
  `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free`, `google/gemma-4-26b-a4b-it:free`,
  `google/gemma-4-31b-it:free`.
  **No Claude, no GPT, no Gemini Pro, no DeepSeek/Qwen coder is free on OpenRouter today.** That
  matters for ranking: OpenRouter `:free` is cheap capacity, not a quality path.
- **Claude access**: no free Claude; Anthropic models are paid.
- **Integration surface**: HTTP API only (any OpenAI-compatible client, including OpenCode,
  Cline, Kilo, Aider).
- **Headless invocation**: not a CLI; `curl https://openrouter.ai/api/v1/chat/completions`.
- **Auth storage**: `OPENROUTER_API_KEY`.
- **Quota-exhausted signal**:
  - HTTP **429**, body
    `{"error":{"code":429,"message":"Rate limit exceeded","metadata":{"error_type":"rate_limit_exceeded"}}}`
    **[docs]**. `error.metadata.provider_code` carries the upstream provider's code when the 429
    came from the provider rather than OpenRouter.
  - Headers **only on the error**: `X-RateLimit-Limit`, `X-RateLimit-Remaining`,
    `X-RateLimit-Reset` (**milliseconds** since epoch). "Successful inference responses do not
    include `X-RateLimit-*` headers." **[docs]** That inverts the usual pattern — you cannot pace
    from success responses.
  - `Retry-After` present when every attempted provider returned a retry hint.
  - **Mid-stream**: a limit hit after streaming starts arrives as an SSE chunk with
    `finish_reason: "error"` and an embedded `error` object, since 200 was already sent **[docs]**.
  - **402 vs 403 vs 429**: 402 = credits/balance (`metadata.limit_source` ∈
    `openrouter_in_flight_budget`, `openrouter_key_limit`, `openrouter_credits`); 403 = org budget
    caps; 429 = request-rate. Branch on `limit_source`, not on prose.
  - **Probe**: `GET /api/v1/key` → `limit_remaining`, `is_free_tier`,
    `free_model_daily_requests.{used,limit,remaining}` **[docs]**.
- **Silent downgrade**: none by default; OpenRouter does provider fallback for the *same* model and
  optional model fallbacks if you configure them. Auto-router can change model silently.
- **Platforms + install**: HTTP.
- **ToS / automation risk**: OpenRouter's own docs close the loophole explicitly: "Making
  additional accounts or API keys will not affect your rate limits, as we govern capacity
  globally." **[docs]** That is the clearest anti-rotation statement in the survey.
- **Gotchas**: 50 requests/day on the sub-$10 tier is nothing for an agent loop; a single coding
  session can exceed it. The 20 RPM cap applies even on the 1000/day tier.
- **Sources**: https://openrouter.ai/docs/api-reference/limits (fetched 2026-12-12).

## 9. Cursor — now "Grok Build" (`grok`, formerly `cursor-agent`)

- **Name / URL / repo**: Cursor is rebranded: cursor.com serves **"Cursor is now Grok Build"**, the
  CLI is `grok`, and docs live at docs.grok.com/build. The legacy `cursor-agent` binary remains and
  updates into `grok` via `cursor-agent update --channel grok` **[docs]**
  https://docs.grok.com/build/whats-new.
- **Kind**: CLI agent + IDE agent.
- **Signup tier**: **T1** — account at grok.com, no card on the free plan.
- **Free quota**: **no number published**. Pricing says `Free $0` with "Limited Chat requests" and
  "Limited Grok Build agent requests" **[docs]** cursor.com/pricing. Help doc: "Free gives you
  access to Grok Build's core features with limited usage ... first-party models (Grok and
  Composer)" **[docs]** docs.grok.com/build/.../pricing. Forum staff: "The Free plan comes with a
  small included allowance, and an agent session on Auto can use it up in a few minutes."
  **[forum t/176500]** — note "on Auto", i.e. the free tier is Auto-driven.
- **Free models**: first-party Grok and Composer only. "On the Free plan, the model picker is
  locked" **[forum t/479044]**.
- **Claude access**: none.
- **Integration surface**: headless `grok -p`; **ACP native** `grok agent stdio` (JSON-RPC over
  stdin/stdout) **[docs]** /cli/headless-scripting. Legacy: `cursor-agent -p --output-format
  text|json|stream-json` with `CURSOR_API_KEY` **[forum t/165063]**.
- **Headless invocation**: `grok -p "task" --output-format streaming-json` (also `plain`, `json`).
- **Auth storage**: `CURSOR_API_KEY` for CI; browser login otherwise (keychain).
- **Quota-exhausted signal** — no structured code; three text variants in the wild **[forum
  t/175245]**:
  - `Weekly usage limit reached. It resets in 6 days. Buy credits to keep going now. [Buy Credits]`
  - `Usage limit reached. You've reached your limit. Responses may be slower.` (with a "Set new
    limit" button)
  - `Usage limit reached. You've reached your usage limit.` (Upgrade / Set new limit)
  - Plus `Increase limits for faster responses.` / `You're over your current usage lim...`
  - **Exit code**: not documented (`UNVERIFIED`). With `--output-format json` the failure appears
    inside the result object, so parse the JSON.
  - **The counter lies**: a user hit the wall at "55% of my quota"; staff confirmed "the quota
    really was reached, it's just the indicator that's out of sync" **[forum t/177088]**. Never
    trust the client-side percentage; only the server's refusal.
- **Silent downgrade**: docs for paid requests say "Requests are never downgraded in quality or
  speed" **[docs]** cursor.com/docs/account/pricing, but the free-tier message "Responses may be
  slower" is a service-level downgrade. No documented model swap. Treat "slower" as degraded.
- **Platforms + install**: macOS/Linux/Windows; install script / `npm i -g cursor-agent`.
- **ToS / automation risk**: the **Acceptable Use Policy** is explicit **[docs]**
  cursor.com/acceptable-use-policy: bans "Manipulating, circumventing, or interfering with
  Anysphere's subscription, billing, or usage-metering systems, including through direct or
  automated means", "Exploiting account provisioning, team management, or user assignment
  workflows to avoid or reduce fees", and "circumventing any rate limits or restrictions". No
  one-account-per-person clause exists, and CI use is explicitly described by staff — so the ban
  is on *evading metering*, not on automation.
- **Gotchas**: weekly reset ("resets in 6 days") means the free tier is effectively one burst per
  week. `cursor-agent` and `grok` may both be present; detect which by binary.
- **Sources**: docs.grok.com/build/{whats-new,cli/headless-scripting,cli/overview} ·
  cursor.com/{pricing,terms-of-service,acceptable-use-policy} ·
  forum.cursor.com/t/{175245,176500,177088,179972,165063,479044}.

## 10. Kiro (`kiro-cli`, Kiro IDE)

- **Name / URL / repo**: https://kiro.dev · issues github.com/kirodotdev/Kiro · closed source.
- **Kind**: CLI agent + IDE agent (AWS).
- **Signup tier**: **T1** — Google/GitHub/AWS Builder ID login; no payment method found in docs.
- **Free quota**: **50 credits/month**, "fixed monthly limits and doesn't support add-on credits"
  **[docs]** kiro.dev/docs/billing and /docs/billing/related-questions. Free models: "open-weight
  models and Claude Sonnet 4.5" **[docs]** kiro.dev/pricing.
- **Free models**: open-weight models + Claude Sonnet 4.5 (a real free-Claude path).
- **Claude access**: yes — Claude Sonnet 4.5 within the 50 credits. That is roughly the cheapest
  legitimate free Claude in this survey, and it is metered in credits, not tokens.
- **Integration surface**: headless `kiro-cli chat --no-interactive`, `--output-format stream-json`
  (JSON Lines), **ACP native** `kiro-cli acp` **[docs]** kiro.dev/docs/cli/headless.
- **Headless invocation**: `kiro-cli chat --no-interactive "task" --output-format stream-json`
- **Auth storage**: browser SSO cache (`~/.aws/sso/cache/kiro-auth-token.json`), as used by
  kiro-gateway. **API keys are paid-only**: "API key authentication is only available for Kiro Pro,
  Pro+, Pro Max, and Power subscribers" **[docs]**.
- **Quota-exhausted signal**:
  - `You've reached your monthly usage limit. Please return next month to continue building.
    (Request ID: ...)` **[issue 12313]**
  - `Error sending prompt: You've reached your monthly usage limit. Please return next month to
    continue building. (Request ID: ...) (Conversation ID: sess_...)` **[issue 12589]**
  - **Different error for throttling** — do not conflate: `You're sending requests faster than
    your rate limit allows. Wait a moment before trying again, or run fewer sessions at the same
    time.` **[issue 12812]**
  - stream-json failure record: `{"type":"runError", ...}` with `errorType` such as
    `ThrottlingException` and `retryErrorType` such as `THROTTLING` **[docs]** headless.
  - **Exit codes** (documented): 0 success, **1 failure (incl. auth and general), 3 MCP startup
    failure, 4 agent/mode not found** **[docs]** kiro.dev/docs/reference/exit-codes. There is **no
    quota-specific code**, so exit 1 must be disambiguated by the stream record.
  - **Probe**: `/usage` — "View your current usage statistics and remaining credits. In Kiro CLI
    3.1.0 or later, `/usage` also shows the credits the current session has used so far. In
    non-interactive runs, `/usage` prints the full usage breakdown" **[docs]** slash-commands.
- **Silent downgrade**: none found. Free is restricted by *model availability*, not by silent swap.
  `UNVERIFIED`.
- **Platforms + install**: macOS/Linux/Windows; `kiro-cli` installer, `brew install kiro-cli`.
- **ToS / automation risk**: the sharpest rule is in the docs, not the licence: "Use through
  third-party automation harnesses (such as OpenClaw) that route requests outside of Kiro's native
  interfaces is not permitted" **[docs]** kiro.dev/docs/billing/related-questions. Licensed as AWS
  Content under the AWS Customer Agreement. No multi-account clause found.
- **Gotchas**: credit exhaustion mid-session is *destructive* — "You cannot ask the agent to
  summarize the work so far, because that summarization itself costs credits you no longer have"
  **[issue 11408]**. A balancer should reserve a small credit buffer or checkpoint before the last
  credit. Also: the free tier has no API key, so headless runs need a stored browser login.
- **Sources**: kiro.dev/{pricing,docs/billing,docs/cli/headless,docs/reference/exit-codes,
  docs/reference/slash-commands,docs/billing/related-questions,license} · Kiro issues
  #12313, #12589, #12812, #11408 · github.com/jwadow/kiro-gateway (reads 429/402 from the API).

## 11. Atlassian Rovo Dev CLI (`acli rovodev`)

- **Name / URL / repo**: https://support.atlassian.com/rovo/docs/use-rovo-dev-cli · closed source.
- **Kind**: CLI agent.
- **Signup tier**: **T1** — Atlassian account + a Jira site where Rovo Dev Free is activated.
- **Free quota**: **350 credits/user/month per Jira site** ("your default allowance of 350 credits
  per site should typically cover about 1 to 10 tasks in Rovo Dev CLI") **[docs]**
  support.atlassian.com/rovo/docs/view-your-rovo-dev-credit-usage. Paid: 2,000 credits/month at
  the org level.
  - **Conflict, live today**: the CLI overview says "Rovo Dev CLI isn't available during a Rovo Dev
    Standard trial ... you need a paid Rovo Dev Standard subscription", while the credit page
    describes 350 free credits covering CLI tasks. Treat free CLI access as ambiguous.
- **Free models**: `UNVERIFIED`.
- **Claude access**: Rovo Dev historically routed to Claude models; current free-tier model list
  `UNVERIFIED`.
- **Integration surface**: headless `acli rovodev run [instruction]`; also `--yolo`, `--web`,
  `--restore <id>`, `acli rovodev serve <port>`, `acli rovodev config`, `acli rovodev mcp`.
  **No ACP**. **[docs]** rovo-dev-cli-commands.
- **Headless invocation**: `acli rovodev run "task"`.
- **Auth storage**: Atlassian API token / browser login via `acli` (stored in the OS keychain).
- **Quota-exhausted signal**: documented behaviour only — "When you reach your Rovo Dev credit
  limit, Rovo Dev will stop working until your usage resets in the next billing cycle (usually
  monthly)" **[docs]**. The literal CLI string and exit code are `UNVERIFIED`.
  - **Probe**: `/usage` ("Show Rovo Dev Credit usage"), `/usage site`, `/status`.
- **Silent downgrade**: none found (`UNVERIFIED`).
- **Platforms + install**: macOS/Linux/Windows; Atlassian CLI (`acli`) installer, then
  `acli rovodev`.
- **ToS / automation risk**: Atlassian Customer Agreement + AUP. No multi-account clause found in
  the Rovo FAQ (`UNVERIFIED`). Third-party proxy projects (`mappedbyte/atlassian`) pool Atlassian
  credentials and retry with backoff, which is exactly the pattern most likely to breach the AUP.
- **Gotchas**: the 1–10 task range for 350 credits means the free tier is *tiny*; a single large
  refactor can consume it. Credits are per-site, so a user in several Jira sites has several pools
  — that is a legitimate multi-pool case, not account rotation.
- **Sources**: support.atlassian.com/rovo/docs/{use-rovo-dev-cli,rovo-dev-cli-commands,
  view-your-rovo-dev-credit-usage} · atlassian.com/software/rovo/pricing.

## 12. Amp (Sourcegraph, `amp`)

- **Name / URL / repo**: https://ampcode.com · docs ampcode.com/docs · closed source.
- **Kind**: CLI agent + editor extension.
- **Signup tier**: **T1** (free account, no card).
- **Free quota**: **Amp Free is paused.** "Amp Free is paused. We don't intend to bring it back, but
  you never know." **[docs]** ampcode.com/news/amp-free. The current free plan is **Hobby**, which
  includes **no inference**: "Hobby Free ... Inference: Amp credits List price" **[docs]**
  ampcode.com/docs/pricing. Upload caps on Hobby: "1 GiB a day and 3 GiB a month".
  - Practical consequence: Amp should be **ranked below every metered free tool** in the balancer,
    because the free path no longer supplies model tokens.
- **Free models**: none on Hobby. Amp Free (when it existed) explicitly refused to guarantee a
  model: "we can't guarantee that free mode will use any particular model because we need to
  source good discounted tokens from various providers' surplus capacity" **[docs]**
  ampcode.com/news/amp-free.
- **Claude access**: historically yes via free mode; now paid credits only.
- **Integration surface**: `amp -x` execute mode, `--stream-json` streaming, `--stream-json-input`
  for multi-turn. **No ACP** documented (`UNVERIFIED`).
- **Headless invocation**: `amp -x "task" --stream-json`
- **Auth storage**: `AMP_API_KEY` (starts `sgamp_`) for non-interactive; browser login otherwise.
- **Quota-exhausted signal**: `UNVERIFIED` for the literal free-credit string.
  - Documented: "Execute mode exits with status **0** when the agent finishes its turn. It exits
    with status **1** when the run fails." With `--stream-json`, "the last line of a failed run is
    a `result` message with `is_error: true`", failure subtypes `error_during_execution` and
    `error_max_turns` **[docs]** /docs/cli/execute-mode. Quota is **not** separately classified —
    so a quota hit is indistinguishable from a crash by exit code alone.
  - **Probe**: `amp usage` ("check your balance ... by running `amp usage`") **[docs]**.
- **Silent downgrade**: model opacity by design in free mode (quote above). Not a limit-triggered
  swap, but a supervisor cannot know which model answered.
- **Platforms + install**: macOS/Linux/Windows; `npm i -g @sourcegraph/amp`, `curl -fsSL
  https://ampcode.com/install.sh | bash`.
- **ToS / automation risk**: the strongest one-account language in the survey **[docs]**
  ampcode.com/terms/aup:
  - "**One account per human.** Each person or legal entity may maintain no more than one free
    account (which is an account with usage of free credits, free tier usage, or Amp Free usage).
    Each account may be used by at most one human."
  - "Only humans may create accounts ... Accounts registered by bots or by other automated methods
    are not allowed."
  - "fake accounts (including, but not limited to, creating multiple free accounts as an
    individual)"
  - "Free credits ... may only be used through Amp products and services. You may not use free
    usage as raw inference or as a generic model backend outside the Amp product experience."
  The last clause also rules out pointing another harness at Amp's free credits.
  Subscription cap: "each individual may hold a maximum of two active Subscriptions" **[docs]**
  ampcode.com/terms.
- **Gotchas**: `-x` exit 1 conflates quota with failure; rely on `amp usage` before dispatch.
- **Sources**: ampcode.com/{pricing,docs/pricing,docs/cli/execute-mode,docs/cli/streaming-json,
  news/amp-free,news/amp-free-is-ad-free,terms,terms/aup}.

## 13. Warp (`warp`, `oz`)

- **Name / URL / repo**: https://warp.dev · docs.warp.dev · closed source.
- **Kind**: terminal + CLI agent.
- **Signup tier**: **T1** (free account, no card).
- **Free quota**: **zero included AI usage.** Comparison table lists "Included monthly usage | —"
  for Free **[docs]** warp.dev/pricing. Free gives "Warp Agent CLI access", "Additional agent usage
  at pay-as-you-go rates", "Bring your own AI inference". So there is no free token pool; the wall
  is a purchased balance or your own key's limit.
- **Free models**: whatever your BYO key provides; Warp's own routing on PAYG.
- **Claude access**: via BYO key or PAYG, not free.
- **Integration surface**: `warp` TUI (agent-first), `--api-key`/`WARP_API_KEY`, `--auto-approve`;
  cloud CLI `oz` (`oz login`, `oz whoami --output-format json`). No documented one-shot `-p`
  prompt-and-exit mode (`UNVERIFIED`). Warp is an **ACP host** for Claude Code/Codex/Pi, not an
  ACP server.
- **Headless invocation**: `UNVERIFIED` (no `-p` equivalent documented).
- **Auth storage**: OS keychain; `WARP_API_KEY` for CI.
- **Quota-exhausted signal** — documented, three distinct strings **[docs]**
  docs.warp.dev/agents/getting-started/faqs/#common-ai-error-messages:
  - `"Monthly request limit exceeded"` / `"Monthly credit limit exceeded"` — "you've exhausted your
    available usage balance, so Warp-provided inference pauses."
  - `Request failed with error: QuotaLimit` — "A usage quota has been reached."
  - `Request failed with error: ErrorStatus (403, "Your account has been blocked from using AI
    features")` — "typically due to a violation of our Terms of Service or suspected abuse (e.g.
    attempting to bypass credit or token limits)". Appeals: `appeals@warp.dev`.
  - **Probe**: `/usage` "opens a read-only panel with your current account or workspace's plan,
    balances, consumption, and billing links"; `/cost` for per-response usage.
- **Silent downgrade**: none documented; inference *pauses* instead.
- **Platforms + install**: macOS/Linux/Windows (desktop app + CLI).
- **ToS / automation risk**: **the most explicit anti-rotation clause found anywhere** **[docs]**
  warp.dev/legal/terms-of-service:
  - "(viii) create, register, or use multiple accounts, identities, or devices to circumvent any
    contractual usage limit, Free Tier allowances, promotional credit, seat limit, or rate limit"
  - "(ix) attempt to mask identity or account linkage (including through disposable emails, device
    or network obfuscation, or automated account creation) for the purpose of obtaining additional
    Free Tier access"
  - Termination right covers "attempts to circumvent Free Tier limits, usage caps, or promotional
    programs", with blocking "associated with an account, device, payment instrument,
    organization, IP address, or other identifier".
  This is a model for how the other vendors will phrase it, and a strong argument that freecode
  must never auto-create or rotate accounts.
- **Gotchas**: the 403 "blocked from using AI features" is a **ban**, not a quota. Never retry it;
  surface it to the user.
- **Sources**: warp.dev/{pricing,legal/terms-of-service} · docs.warp.dev/agents/{getting-started/faqs,
  cli/models-and-usage}.

## 14. Factory Droid (`droid`)

- **Name / URL / repo**: https://factory.ai · docs.factory.com · closed source.
- **Kind**: CLI agent.
- **Signup tier**: **T1** (free account, no card).
- **Free quota**: **no free tokens.** "Free: bring your own inference. Sign in with ChatGPT, GitHub
  Copilot, OpenRouter, or Vercel AI Gateway, or connect your own API keys/custom endpoint"
  **[docs]** docs.factory.com/pricing/individuals. Paid plans use "three rolling windows, 5-hour,
  7-day, and 30-day ... You need headroom in all three to send a request."
- **Free models**: none of its own.
- **Claude access**: only through a BYO provider that has Claude.
- **Integration surface**: `droid exec "prompt"` with `-o text|json|stream-json|stream-jsonrpc|acp`.
  **ACP is a first-class output format** (`-o acp`) **[docs]** docs.factory.com/droid-exec/overview.
- **Headless invocation**: `droid exec "task" -o stream-json --auto low`
- **Auth storage**: `FACTORY_API_KEY`; or the BYO provider's own credentials.
- **Quota-exhausted signal**: documented behaviour, literal string `UNVERIFIED`: "The current
  request finishes, then subsequent requests receive a **Rate Limit error** in the CLI or Factory
  App. Run `/limits` to toggle Droid Core or Extra Usage and retry immediately."
  - **Exit codes** (documented): `0` success, `1` general runtime error, `2` invalid CLI arguments;
    one-shot runs also exit `130`/`143`/`129` on SIGINT/SIGTERM/SIGHUP **[docs]**
    docs.factory.com/droid-cli/cli-reference. Quota maps to the generic `1`.
  - **Probe**: `/limits` ("Manage token usage limits and overage preferences"), Settings > Usage.
- **Silent downgrade**: **documented and manual**, not silent: "Droid Core: free open-weight model
  pool with separate Rate Limits after Standard Usage runs out", toggled with `/limits`.
- **Platforms + install**: macOS/Linux/Windows; `curl -fsSL https://app.factory.ai/cli | sh`.
- **ToS / automation risk**: individual ToS exists (updated 2026-07-14); no multi-account clause
  found (`UNVERIFIED`).
- **Gotchas**: because free = BYOK, the quota you hit belongs to the *upstream* provider (e.g.
  Copilot or OpenRouter), so the balancer should account the failure against that provider, not
  against Factory.
- **Sources**: docs.factory.com/{pricing/individuals,droid-exec/overview,droid-cli/cli-reference} ·
  factory.ai/pricing.

## 15. Kilo Code / Kilo CLI (`kilo`)

- **Name / URL / repo**: https://kilo.ai · github.com/Kilo-Org/kilocode · CLI `kilo`.
- **Kind**: IDE extension + CLI agent.
- **Signup tier**: **T0/T1** — anonymous gateway access works by IP; an account unlocks more.
- **Free quota**: platform plan free, inference separate. "Auto Free, BYOK, or local ... Auto Free
  routes to free models through Kilo Gateway where available" **[docs]** kilo.ai/pricing.
  Anonymous, documented and numeric: "Anonymous requests are identified by IP address and are
  subject to rate limiting (**200 requests per hour per IP**). Free models include models tagged
  with `:free`" **[docs]** kilo.ai/docs/gateway/authentication.
- **Free models**: any model ID ending `:free` on the gateway (e.g. `minimax/minimax-m2.1:free`).
- **Claude access**: no free Claude.
- **Integration surface**: `kilo run --auto "message"`, `--format json`, **ACP** `kilo acp`,
  headless server `kilo serve`, `kilo attach <url>` **[docs]** kilo.ai/docs/code-with-ai/platforms/cli.
- **Headless invocation**: `kilo run --auto --format json "task"`
- **Auth storage**: `~/.kilocode` credentials; anonymous fallback by IP.
- **Quota-exhausted signal**:
  - Upstream provider text leaks through, e.g. `[StepFun] request limited concurrency reached,
    current: 101, limit: 100. Please top up at https://platform.stepfun.ai/top-up.`
    **[issue 15102]**
  - Docs advise model-switching rather than waiting: "Some free models may be rate limited by the
    upstream provider. If you hit a rate limit, try switching to a different free model."
    **[docs]** using-kilo-for-free.
  - **The gateway's own 429 body is undocumented**; there is an open request for a response
    contract **[issue 15465]**. Treat the payload as `UNVERIFIED`; match on HTTP 429 + exit 1.
  - **Exit codes** (documented): `0` success, `124` timeout, `1` error (init/exec/request). A failed
    request "exits `1` ... or as a final `error` record with `--format json`" **[docs]**.
  - **Probe**: `kilo stats` (tokens and cost), `/profile` (balance, Kilo Pass usage), `/status`.
    Note `privacy_mode` blurs the balance in the TUI.
- **Silent downgrade**: not for quota. Background small-model fallback exists: "If the small model
  is unavailable, Kilo falls back to your primary model, which may also consume credits"
  **[docs]** — the reverse direction (cheap→expensive), which can burn quota silently.
- **Platforms + install**: macOS/Linux/Windows; `npm i -g @kilocode/cli`, VS Code/JetBrains.
- **ToS / automation risk**: explicit one-account rule: "An individual, company, organization or
  other entity that accesses the Services may not have more than one Account, and we reserve the
  right to remove or delete any Accounts created in violation of this prohibition", plus "(viii)
  interfere with or circumvent any feature of the Services" **[docs]** kilo.ai/terms.
- **Gotchas**: the 200 req/h per-IP anonymous limit is the only *published numeric* zero-signup
  quota in this whole survey — very useful for the Tier 0 ranking.
- **Sources**: kilo.ai/{pricing,terms} · kilo.ai/docs/{gateway/authentication,
  getting-started/using-kilo-for-free,code-with-ai/platforms/cli} · kilocode issues #15102, #15465.

## 16. Cline (`cline`)

- **Name / URL / repo**: https://cline.bot · github.com/cline/cline · CLI `cline`.
- **Kind**: IDE extension + CLI agent.
- **Signup tier**: **T1** (Cline account required for free models).
- **Free quota**: rotating promotions with an **undisclosed** quota. "Cline periodically offers free
  model promotions that let you try select models at no cost, up to a limited usage quota ... The
  specific free models available may change over time." Free usage is "only available in the Cline
  IDE Extension and CLI", not the API **[docs]** docs.cline.bot/getting-started/free-models.
- **Free models**: rotating; a documented example is `cline-free/nemotron-3.5-super-vl`
  **[issue 15932]**.
- **Claude access**: no free Claude.
- **Integration surface**: `cline "prompt"` (**yolo mode by default**), `--json`, **ACP** `--acp`,
  `-P|--provider`, `-m|--model`, `-k|--key`, `--retries` **[docs]** docs.cline.bot/cli/cli-reference.
- **Headless invocation**: `cline "task" --json --auto-approve false`
- **Auth storage**: Cline account token in the OS keychain; provider keys in settings.
- **Quota-exhausted signal**:
  - `Daily free model limit reached` — real report title "I have credits but it says 'Daily free
    model limit reached'" **[issue 15587]**.
  - API path returns `402 Payment Required | Insufficient credits` **[docs]** docs.cline.bot/api/errors.
  - **Exit codes**: not documented (`UNVERIFIED`). With `--json`, parse the final record.
  - **Probe**: none documented (`UNVERIFIED`); free quota status is in the extension UI and
    app.cline.bot.
- **Silent downgrade**: **yes, with a bug report**. A restored ACP session can "silently switch to
  the free fallback model (`cline-free/nemotron-3.5-super-vl`) and later become completely
  unresponsive with zero output" **[issue 15932]**. Triggered by session state, not by quota, but
  it is a real silent model change a supervisor must catch by reading the model field.
- **Platforms + install**: macOS/Linux/Windows; `npm i -g cline`, VS Code extension.
- **ToS / automation risk**: bans automated access "in a manner that sends more request messages
  ... than a human can reasonably produce", and bans reselling/sublicensing. No multi-account
  clause found (`UNVERIFIED`) **[docs]** cline.bot/tos (last modified 2025-09-25).
- **Gotchas**: yolo-by-default is a safety trap for an unattended balancer; always pass
  `--auto-approve false` or the equivalent. Free quota is invisible until it refuses.
- **Sources**: docs.cline.bot/{getting-started/free-models,cli/cli-reference,api/errors} ·
  cline.bot/tos · cline issues #15587, #15932.

## 17. Groq

- **Name / URL / repo**: https://console.groq.com · docs console.groq.com/docs/rate-limits.
- **Kind**: free model API (OpenAI-compatible).
- **Signup tier**: **T1** — email/Google/GitHub, no card for the Free tier. Upgrading to Developer
  requires a payment method **[docs]** billing-faqs.
- **Free quota** (per model, checked 2026-12-12). The page has Free/Developer tabs; these are the
  Free values. Real 429 bodies confirm them (see below):
  | Model | RPM | RPD | TPM | TPD |
  |---|---|---|---|---|
  | `openai/gpt-oss-120b` | 30 | 1K | 8K | 200K |
  | `openai/gpt-oss-20b` | 30 | 1K | 8K | 200K |
  | `openai/gpt-oss-safeguard-20b` | 3 | 1K | 2K | 200K |
  | `qwen/qwen3.8-27b` | 30 | 1K | 8K | 200K |
  | `whisper-large-v3` | 20 | 2K | — | — |
  "Rate limits apply at the **organization** level, not individual users."
  **Docs inconsistency to know about**: the surrounding prose says "the limits shown below are the
  base limits for the Developer plan", while the tab itself is labelled Free. Trust the observed
  429 bodies, which match the Free numbers exactly.
- **Free models**: gpt-oss-120b/20b, qwen3.8-27b (the coding-relevant ones).
- **Claude access**: none.
- **Integration surface**: HTTP API only; works with any OpenAI-compatible harness.
- **Headless invocation**: not a CLI.
- **Auth storage**: `GROQ_API_KEY`.
- **Quota-exhausted signal**:
  - **HTTP 429**. Documented envelope: `{"error":{"message":"...","type":"invalid_request_error"}}`,
    with `code: "rate_limit_exceeded"` present in practice **[docs]** + live envelope check.
  - Real pasted bodies, one per bucket:
    - TPD: `Rate limit reached for model 'openai/gpt-oss-20b' in organization 'org_...' service
      tier 'on_demand' on tokens per day (TPD): Limit 200000, Used 199995, Requested 250. Please
      try again in 1m45.84s. Need more tokens? Upgrade to Dev Tier today at
      https://console.groq.com/settings/billing` **[issue mcp-bridge-agent#10]**
    - RPD: `on requests per day (RPD): Limit 1000, Used 1000, Requested 1`, `code:
      rate_limit_exceeded` **[issue OpenNotebookLM#41]**
  - **Headers** **[docs]**, with a naming trap:
    | Header | Meaning | Format |
    |---|---|---|
    | `retry-after` | seconds | integer, **only on 429** |
    | `x-ratelimit-limit-requests` | **always RPD**, not RPM | integer |
    | `x-ratelimit-limit-tokens` | **always TPM** | integer |
    | `x-ratelimit-remaining-requests` | RPD remaining | integer |
    | `x-ratelimit-remaining-tokens` | TPM remaining | integer |
    | `x-ratelimit-reset-requests` | RPD reset | **Go duration**, e.g. `2m59.56s` |
    | `x-ratelimit-reset-tokens` | TPM reset | **Go duration**, e.g. `7.66s` |
    "`retry-after` is only set if you hit the rate limit and status code 429 is returned. The other
    headers are always included." So the headers are a usable pre-exhaustion probe, but there is
    **no per-minute request header at all** — a scheduler that assumes RPM will under-use the
    account badly.
  - **Two custom statuses that are not quota** **[docs]** errors: `498 Custom: Flex Tier Capacity
    Exceeded` (capacity) and `499 Custom: Request Cancelled`. Do not classify 498 as exhaustion.
  - **Probe**: no API. Console page `console.groq.com/settings/limits`; headers otherwise.
- **Reset window**: `UNVERIFIED` — no timezone or rolling/fixed statement is published. The only
  reset data is the duration headers and the relative wait in the 429 text.
- **Silent downgrade**: none documented.
- **Platforms + install**: HTTP.
- **ToS / automation risk**: Services Agreement 3.2: "Groq has no obligation to provide multiple
  accounts to Customer. Customer will only make its Account available to Authorized Account Users.
  ... Customer may not resell or lease access to its Account." **[docs]**
  console.groq.com/docs/legal/services-agreement. No explicit multi-account ban; no ban reports
  found (`UNVERIFIED`).
- **Gotchas**: TPM/TPD are token buckets, so a large prompt 429s while RPD is untouched. Cached
  tokens do not count toward limits.
- **Sources**: https://console.groq.com/docs/{rate-limits,errors,billing-faqs,legal/services-agreement}
  · issues Temitopeajao/mcp-bridge-agent#10, tom1030507/OpenNotebookLM#41.

## 18. Cerebras

- **Name / URL / repo**: https://cloud.cerebras.ai · docs inference-docs.cerebras.ai.
- **Kind**: free model API (OpenAI-compatible).
- **Signup tier**: **T2 as of today** — "New accounts receive **$5 in free credits** after adding a
  verified payment method. These credits expire 30 days after they're granted ... If you skip
  adding a payment method at sign-up, Playground and API access remain inactive until you do."
  **[docs]**
- **Free quota**: **there is none.** Verbatim FAQ: "**Is there a permanently free tier?** No. The
  Free Trial is time- and credit-bounded ... Cerebras doesn't currently offer a no-cost tier that
  renews automatically or a per-model always-free allowance." **[docs]**
  Free Trial rate limits while the $5 lasts:
  | Model | RPM | Uncached TPM | Total TPM | TPH | TPD |
  |---|---|---|---|---|---|
  | `gpt-oss-120b` | 5 | 30K | 90K | 1M | 1M |
  | `qwen-3.8-27b` | 300 | 150K | 750K | N/A | N/A |
  | `inkling-2-small` | 15 | 30K | 150K | 1M | 1M |
- **Free models**: gpt-oss-120b, qwen-3.8-27b.
- **Claude access**: none.
- **Integration surface**: HTTP API only.
- **Headless invocation**: not a CLI.
- **Auth storage**: `CEREBRAS_API_KEY`.
- **Quota-exhausted signal**:
  - **HTTP 429** for rate, **HTTP 402 `PaymentRequired`** for exhausted credits **[docs]** errors.
    A balancer must handle 402 here or it will retry a dead account forever.
  - "The error message will indicate whether your **uncached** or **total** token limit was
    exceeded" **[docs]**. A total-TPM 429 is fixable with better cache hit rate, not by waiting.
  - **Error shape is flat, not wrapped**: verified live with a bad key →
    `{"message":"Wrong API Key","type":"invalid_request_error","param":"api_key","code":"wrong_api_key"}`.
    Expect the same shape on 429; the exact `code` string is `UNVERIFIED`.
  - **No `x-ratelimit-*` headers are documented**, and a live 401 carried none. Do not build a
    Cerebras detector on headers.
  - **Probe**: none via API. Cloud Console → Limits; Analytics → "Show quotas".
- **Reset window**: **continuous refill, not a window.** "We use the token bucketing algorithm ...
  your capacity replenishes continuously rather than resetting at fixed intervals." There is no
  reset timestamp to schedule against; model a leaky bucket.
- **Silent downgrade**: none.
- **Platforms + install**: HTTP.
- **ToS / automation risk**: card-on-file trial; account rotation to reset a $5 trial is fraud.
  Multi-account clause `UNVERIFIED` (not read in full).
- **Gotchas**: the request is rejected **before processing** if the *estimated* consumption (input +
  `max_completion_tokens`) would exceed quota. A large `max_completion_tokens` produces 429s with
  almost no real usage — the same trap as Moonshot. Lower it before blaming the account.
- **Sources**: https://inference-docs.cerebras.ai/support/{rate-limits,error} (rate-limits page
  `dateModified` 2026-12-11).

## 19. Google AI Studio — Gemini API free tier

- **Name / URL / repo**: https://ai.google.dev · console https://aistudio.google.com.
- **Kind**: free model API.
- **Signup tier**: **T1** — Google account + API key, no card.
- **Free quota**: **per project, not per key**; "Requests per day (RPD) quotas reset at **midnight
  Pacific time**" **[docs]** ai.google.dev/gemini-api/docs/rate-limits. The docs no longer publish
  the per-model table: "Rate limits depend on a variety of factors (such as your usage tier) and
  can be viewed in Google AI Studio." Real 429s show the numbers are **model-specific and small**:
  `quotaValue 20/day/model` for `gemini-2.5-flash` and the Gemini 4 models,
  `quotaValue: 500` for `gemini-3-flash-preview` **[issues MyDailyClippings#25,
  all-in-one-translator#32]**. One report: `retryDelay ~42000 s` ≈ 11.7 h, consistent with a
  midnight-Pacific reset.
- **Free models** (pricing page, "Free of charge" rows) **[docs]**: Gemini 4 Hydrogen, Gemini 3.8
  Flash, Gemini 3.6 Flash, Gemini 3.5 Flash-Lite, Gemini 3.1 Flash-Lite, Gemini 3 Flash Preview,
  Gemini 2.5 Flash-Lite, Gemma 4, plus live/TTS variants.
  **Not free**: Gemini 4 Carbon, 4 Neon, 4 Argon, 3.1 Pro Preview, all image models.
  Quote: "Gemini 4 Carbon is not available on the Free tier."
- **Claude access**: none.
- **Integration surface**: HTTP API only.
- **Headless invocation**: not a CLI.
- **Auth storage**: `GEMINI_API_KEY` / `GOOGLE_API_KEY`.
- **Quota-exhausted signal**:
  - `429 RESOURCE_EXHAUSTED`. The **quotaId is the load-bearing field**:
    `GenerateRequestsPerDayPerProjectPerModel-FreeTier` — it says "free tier, day bucket, per
    project, per model", and names the dimension.
  - Verbatim from a real report: `429 quota:
    generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 20, model:
    gemini-2.5-flash, description: Generate content requests per day limit exceeded on Free Tier.
    [GenerateRequestsPerDayPerProjectPerModel-FreeTier]` **[issue MyDailyClippings#25]**
  - The error carries `quotaValue` (the actual ceiling) and `retryDelay` — **read `quotaValue`, do
    not hardcode**, because it ranges from 20 to 500 per model today.
  - **No `x-ratelimit-*` headers** are documented, and none appeared on live responses. Detection
    is error-body only.
  - `503 UNAVAILABLE` is capacity, not quota. Do not conflate.
  - **Probe**: none via API; `aistudio.google.com/rate-limit?timeRange=last-28-days` is the UI.
- **Reset window**: fixed daily at **midnight America/Los_Angeles** (PST/PDT — the boundary shifts
  by an hour twice a year).
- **Silent downgrade**: none.
- **Platforms + install**: HTTP.
- **ToS / automation risk**: Google APIs ToS 4.d: "You agree to, and will not attempt to circumvent,
  such limitations documented with each API." **[docs]** developers.google.com/terms. Because the
  bucket is per **project**, extra keys buy nothing, so rotation means extra projects — squarely
  circumvention.
  **The real cost of the free tier**: "Do not submit sensitive, confidential, or personal
  information to the Unpaid Services" and "human reviewers may read, annotate, and process your API
  input and output" **[docs]** ai.google.dev/gemini-api/terms. Also: "You may use only Paid
  Services when making API Clients available to users in the EEA, Switzerland, or the UK."
- **Gotchas**: quota is per project; the same key in two projects is two buckets (legitimate only if
  the user really owns both projects). `retryDelay` of ~42,000 s is normal and means "tomorrow",
  not "broken".
- **Sources**: ai.google.dev/gemini-api/docs/{rate-limits,pricing,terms} ·
  issues AamukthaAukunooru/MyDailyClippings#25, tech-cosmos/gemini-hack#29,
  gazzylabs/all-in-one-translator#32.

## 20. NVIDIA NIM (build.nvidia.com)

- **Name / URL / repo**: https://build.nvidia.com · API `https://integrate.api.nvidia.com/v1`.
- **Kind**: free model API (OpenAI-compatible) + self-hostable NIM containers.
- **Signup tier**: **T1** — NVIDIA account, free API credits, no card documented.
- **Free quota**: **credits, and the rate limits are undocumented.** build.nvidia.com's FAQ copy
  says `requestsPerMinute: "Up to 40 rpm"`, `requestsPerDay: "10,000 requests per day"`, plus
  "Rate limits may vary by model and traffic from other users may cause throttling"
  **[docs, build.nvidia.com/faq]**. Caveat: `docs.api.nvidia.com` has **no** rate-limit page
  (`/nim/docs/rate-limits` 404s, and the 726 KB LLM API reference contains zero occurrences of
  "rate limit" or "RPM"). So treat 40 RPM / 10k RPD as the marketing figure, not a contract.
  Credits: "Remote API calls to NVIDIA-hosted endpoints count against trail API credits"
  (sic, "trail" for "trial") **[docs]** docs.api.nvidia.com/nim/docs/faq.
- **Free models**: the whole catalog, including coding models. `GET /v1/models` is **open, no auth**
  and returns `context_window`, `supports_tools`, `supports_thinking`, `model_type` — use it to keep
  model IDs fresh.
- **Claude access**: none.
- **Integration surface**: HTTP API only.
- **Headless invocation**: not a CLI.
- **Auth storage**: `NVIDIA_API_KEY` (`nvapi-...`).
- **Quota-exhausted signal**:
  - **Errors are RFC 7807 problem+json, not OpenAI envelopes.** Verified live:
    `HTTP/2 410`, header `nvcf-error-source: gateway_rejected`, body
    `{"type":"about:blank","title":"Gone","status":410,"detail":"The model 'meta/llama-3.1-8b-instruct'
    has reached its end of life on 2026-08-26T09:00:00Z and is no longer available."}`
  - So a **retired model returns 410, not 404** — a distinct signal the balancer must handle
    (re-resolve the model, do not retire the account).
  - Expected 429 shape: `{"type":"about:blank","title":"Too Many Requests","status":429,"detail":...}`
    — inference from the verified 410, `UNVERIFIED` for the literal title.
  - No `x-ratelimit-*` headers documented; none seen.
  - **Probe**: none documented.
- **Reset window**: `UNVERIFIED` (no documentation at all).
- **Silent downgrade**: none documented.
- **Platforms + install**: HTTP; NIM containers for self-hosting.
- **ToS / automation risk**: `UNVERIFIED` — no trial-specific terms document isolated.
- **Gotchas**: model EOL is frequent and returns 410. Keep the model list dynamic or the balancer
  will think a healthy account is broken.
- **Sources**: build.nvidia.com/faq · docs.api.nvidia.com/nim/docs/faq · live calls to
  `integrate.api.nvidia.com/v1/{models,chat/completions}`.

## 21. Chutes (chutes.ai)

- **Name / URL / repo**: https://chutes.ai · docs chutes.ai/docs · API `https://api.chutes.ai`.
- **Kind**: free model API / decentralised inference marketplace.
- **Signup tier**: **T1/T2** — account + prepaid credits. **No free allowance in current docs**:
  "Pay for what you use. One balance for model inference. Add prepaid credits ..." **[docs]**
  chutes.ai/pricing. A secondhand report says the 200 req/day perk was retired 2026-03-15
  (`UNVERIFIED` from a Chutes source).
- **Free quota**: none. The account model is dollar caps: 4-hour and monthly windows
  (third-party reading of `api/user/router.py`, `UNVERIFIED`).
- **Free models**: none.
- **Claude access**: none (open-weight models).
- **Integration surface**: HTTP API only.
- **Headless invocation**: not a CLI.
- **Auth storage**: `CHUTES_API_KEY`.
- **Quota-exhausted signal**:
  - FastAPI shape with `detail`. Verified live with a bad key: `{"detail":"Invalid token."}`
  - Documented: "402 Check the account balance; private invocations may depend on the owner's
    balance"; "429 Read the detail and reduce rate or concurrency, or resolve the quota"
    **[docs]** error-handling. `Retry-After` "when returned" — not guaranteed.
  - **A 200 does not mean success**: "Some custom chutes return an error inside an HTTP 200
    response. Check the selected operation's response format." **[docs]** That is a genuine
    detection hazard.
  - Exact 429 `detail` string: `UNVERIFIED`.
- **Reset window**: 4-hour window plus monthly, per the third-party source; `UNVERIFIED`.
- **Silent downgrade**: none documented.
- **Platforms + install**: HTTP.
- **ToS / automation risk**: the strictest wording of any provider here **[docs]** chutes.ai/terms:
  - 5.3: "... disable, bypass, or circumvent any ... rate limit, quota, authentication control ...
    or create multiple accounts or subscriptions to evade limits, quotas, pricing, or enforcement."
  - 5.4: "Subscription plans are intended for direct, interactive use and low volume API use. They
    may not be used for large scale automated inference, production applications, high concurrency,
    or other high volume workloads. ... Using multiple subscriptions to circumvent limits, quotas,
    or enforcement is a material breach of these Terms."
  **This is the only provider whose terms explicitly forbid the product's core use case**
  (automated coding-agent inference) on a subscription. Use PAYGO only, or do not use Chutes.
- **Gotchas**: the one provider with a real, documented, self-serve quota API (below).
- **Probe**: `GET https://api.chutes.ai/users/me/quotas` ("Load quotas for the current user"),
  plus `/users/me/quota_usage/{chute_id}` and `/users/me/subscription_usage` **[docs]**
  chutes.ai/docs/api-reference/users.
- **Sources**: chutes.ai/{pricing,terms} · chutes.ai/docs/{help/faq,guides/error-handling,
  api-reference/users} · live call with a bad key.

## 22. Z.ai / Zhipu BigModel (GLM)

- **Name / URL / repo**: https://z.ai · docs.z.ai · API `https://api.z.ai/api/paas/v4`.
- **Kind**: free model API + GLM Coding Plan (Anthropic-compatible endpoint).
- **Signup tier**: **T1** for the free Flash models; the Coding Plan is paid.
- **Free quota**: free models only, numbers not published. Free: `GLM-4.7-Flash`,
  `GLM-4.5-Flash`, `GLM-4.6V-Flash` **[docs]** pricing.
  **Trap**: despite the name, `GLM-5.3-Flash` is **paid** ($0.15/$0.50 per 1M), as are
  `GLM-5.3-FlashX` and `GLM-4.7-FlashX`. "Flash" no longer means free.
- **Free models**: GLM-4.7-Flash, GLM-4.5-Flash, GLM-4.6V-Flash.
- **Claude access**: no free Claude. The Coding Plan exposes an Anthropic-compatible endpoint that
  Claude Code can point at (paid).
- **Integration surface**: HTTP API (OpenAI- and Anthropic-compatible).
- **Headless invocation**: not a CLI.
- **Auth storage**: `ZAI_API_KEY` / `ZHIPUAI_API_KEY`.
- **Quota-exhausted signal** — **the best-designed error code space in the survey**. Ten distinct
  conditions, all HTTP **429**, distinguished only by a numeric `code` **[docs]**
  docs.z.ai/api-reference/api-code:
  | code | meaning | correct reaction |
  |---|---|---|
  | 1113 | Insufficient balance or no resource package | disable (no free quota left) |
  | 1302 | Rate limit reached for requests | retry after short wait |
  | 1305 | Service temporarily overloaded | failover (capacity) |
  | 1308 | Usage limit reached for `{n}` `{unit}`, resets at `{next_flush_time}` | park until reset |
  | 1309 | GLM Coding Plan package expired | disable until renewal |
  | 1310 | Weekly/Monthly Limit Exhausted, resets at `{next_flush_time}` | park until reset |
  | 1311 | Subscription does not include `${model_name}` | switch model |
  | 1313 | Usage pattern violates Fair Usage Policy, frequency limited | treat as a ban warning |
  | 1316 | 5-hour limit reached, insufficient balance for extra usage, resets | park |
  | 1317 | 7-day limit reached, insufficient balance, resets | park |
  | 1318–1321 | 5-hour / 7-day limit with monthly spend cap reached | park, no overage |
  - **Verified real body**, from a production sample on 2026-12-02:
    `{"error":{"code":"1302","message":"Rate limit reached for requests"}}`, and the reporter notes
    "It has no `Retry-After` header and no reset time. So it is not quota (that is code `1310`...).
    It is Z.ai's short-term request or concurrency limit." **[issue 2AMLogic/loom#16562]**
  - **`code` is a string**, e.g. `{"error":{"code":"401","message":"token expired or incorrect"}}`.
  - **No `Retry-After` on 1302**; reset time is delivered *inside the message* as
    `{next_flush_time}`, not as a header.
  - **In SSE streaming** the error arrives in `finish_reason`, not as an error code — so a stream
    can "end successfully" with a quota failure.
  - **Probe**: none documented. The desktop client's `zcode.z.ai/api/v1/mcp/usage` is undocumented
    and returned 401 in one report; do not depend on it.
- **Reset window**: 5-hour window "dynamically refreshed; quota resets 5 hours after consumption"
  (rolling), weekly "resets every 7 days" (fixed from subscription). Timezone of
  `next_flush_time`: `UNVERIFIED`.
- **Silent downgrade**: none; it rejects. But 1305 can fire on **content**, not load: one report
  shows 429/1305 when the system prompt contained a specific string, with glm-5.3 unaffected
  (`UNVERIFIED` as intentional).
- **Platforms + install**: HTTP.
- **ToS / automation risk**: "You may not bypass, circumvent, or disseminate methods or techniques
  designed to bypass or circumvent the security measures" and "The use of deep linking, page
  scraping, social bots, spiders, or other automated means to access this service ... is strictly
  forbidden" **[docs]** docs.z.ai/legal-agreement/terms-of-use. No explicit multi-account clause;
  Z.ai reserves unilateral suspension. Code 1313 is the documented enforcement signal.
- **Gotchas**: status code alone is useless (ten causes, one status). Branch on `code`.
- **Sources**: docs.z.ai/api-reference/api-code · docs.z.ai/guides/overview/pricing ·
  docs.z.ai/legal-agreement/terms-of-use · issue 2AMLogic/loom#16562.

## 23. Moonshot / Kimi (platform.moonshot.ai, platform.kimi.ai)

- **Name / URL / repo**: https://platform.moonshot.ai (docs now also at platform.kimi.ai).
- **Kind**: model API + Kimi CLI (the CLI is a separate product; see lane 02).
- **Signup tier**: **T2** — "a minimum recharge of **$1** is required to start using the API"
  **[docs]** platform.kimi.ai/docs/pricing/limits. There is no free daily allowance.
- **Free quota**: none. Cumulative recharge determines limits; "$5 cumulative recharge → $5
  voucher", and "Vouchers do not count towards the cumulative recharge total."
- **Free models**: none.
- **Claude access**: no free Claude; a paid Anthropic-compatible endpoint exists for Claude Code
  (lane 05).
- **Integration surface**: HTTP API.
- **Headless invocation**: not a CLI (Kimi CLI covered in lane 02).
- **Auth storage**: `MOONSHOT_API_KEY`.
- **Quota-exhausted signal**:
  - `429` on rate limit; `504` "if a single request exceeds 2 hours" **[docs]** introduction.
  - Web-search endpoints: `429` with `X-RateLimit-Limit` / `X-RateLimit-Remaining` /
    `X-RateLimit-Reset` **[docs]**. Whether chat completions returns the same three headers is
    `UNVERIFIED`.
  - Verified live bad-key body: `{"error":{"message":"Invalid Authentication","type":"invalid_authentication_error"}}`.
  - **Probe**: none documented.
- **Reset window**: `UNVERIFIED`. TPD exists, so a daily bucket exists; no timezone published.
- **Silent downgrade**: none.
- **Platforms + install**: HTTP.
- **ToS / automation risk**: **the most severe enforcement language in the survey**: "When the
  system detects abnormal activity on an account, a **risk-control rate-limiting policy** is
  triggered. **Once triggered, the restriction cannot be lifted.**" **[docs]**
  platform.kimi.ai/docs/pricing/limits. No explicit multi-account clause, but the punishment is
  permanent.
- **Gotchas**: "Rate limits are enforced at the **user level, not the key level**" and "we share
  rate limits across all models" — so neither key rotation nor model switching buys capacity. Like
  Cerebras, it pre-charges the declared `max_completion_tokens`, so a big value causes 429s with
  little real usage.
- **Sources**: platform.kimi.ai/docs/pricing/limits · platform.kimi.ai/docs/introduction ·
  live bad-key call.

## 24. iFlow (platform.iflow.cn)

- **Name / URL / repo**: https://platform.iflow.cn.
- **Kind**: **pivoted** — now a search/data-extraction API, not a free LLM platform.
- **Signup tier**: T1, but the free grant is **100 one-time credits**, not a recurring quota:
  "注册即送 100 积分" (100 credits on signup); "积分会过期吗？不会" (credits never expire)
  **[docs]** platform.iflow.cn/pricingPage.
- **Free quota**: 100 credits. Credit costs: web search 1, image search 3, webFetch 2. No monthly
  reset, because there is no recurring free allowance.
- **Free models**: **none documented any more.** The current docs cover `/api/search/webSearch`,
  `/api/search/imageSearch`, `/api/search/webFetch` only. The legacy LLM endpoint
  `https://apis.iflow.cn/v1/chat/completions` still answers, but its model list and free tier are
  `UNVERIFIED`; `GET /v1/models` returns 404.
- **Claude access**: none.
- **Integration surface**: HTTP (search API); legacy OpenAI-compatible chat endpoint exists but is
  undocumented.
- **Headless invocation**: not a CLI.
- **Auth storage**: `IFLOW_API_KEY`.
- **Quota-exhausted signal** — three traps:
  - **HTTP 200 with an error in the body.** Verified live:
    `POST https://apis.iflow.cn/v1/chat/completions` → `HTTP 200`
    `{"status":"434","msg":"Invalid apiKey，get your apiKey: https://iflow.cn/","body":null}`.
    A status-code check calls this success.
  - The error field is a **string** called `status`, not `code`, and not inside an `error` object.
  - Search API error codes **[docs]** platform.iflow.cn/docs/error-codes: `60400` 用户积分不足
    (insufficient credits), `40303` "哎呀，大家太热情了，等一下再试试吧" (rate exceeded, no number
    in the message), `90402` API key invalid.
  - Search API rate limit: **1000 RPM shared across all search endpoints**, exceeding returns
    `40303` **[docs]** credits.
  - **Probe**: none.
- **Reset window**: none (one-time credits).
- **Silent downgrade**: none documented.
- **Platforms + install**: HTTP.
- **ToS / automation risk**: `UNVERIFIED` (user agreement not retrieved). A server-side kill switch
  for key features is visible in the page config
  (`ApiKeyFailureMechanism`, "API 功能升级中，请稍后重试"), i.e. the API can be disabled without
  notice.
- **Gotchas**: an HTTP-200-with-error API breaks naive health checks. Treat "200 + non-empty
  `status`" as failure.
- **Sources**: platform.iflow.cn/docs · /docs/credits · /docs/error-codes · /pricingPage ·
  live call to `apis.iflow.cn/v1/chat/completions`.

## 25. Mistral La Plateforme (free / "Free mode")

- **Name / URL / repo**: https://console.mistral.ai · docs.mistral.ai.
- **Kind**: model API + Vibe CLI.
- **Signup tier**: **T1 for the account, but no API access.** "**Free mode** includes a monthly
  allowance for trying Vibe and Studio, but **no API usage**. ... Model requests made with these
  keys ... fail with HTTP status `402` (code `2314`)." **[docs]** usage-limits.
  The plan formerly called "Experiment" no longer exists under that name (searched the full docs
  corpus).
- **Free quota**: **zero API requests.** The free allowance is for the Vibe/Studio products, not
  the API.
- **Free models**: none for API. Labs models "may be free of charge" (`UNVERIFIED`).
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible.
- **Headless invocation**: not a CLI for API use (Vibe CLI is separate).
- **Auth storage**: `MISTRAL_API_KEY`.
- **Quota-exhausted signal** — a well-structured code space **[docs]** error-glossary:
  - `429`, `type: "rate_limited"`, `code: "1300"`, `"Rate limit exceeded"`.
  - `402`, code `2314`, "You need a subscription to access this API." ← **the free-mode case**
  - `402`, `2308` "Out of credits"; `2303` API budget exhausted; `2306` org needs a plan;
    `2302` payment failure; `2309`–`2313` spending limits; `2300` monthly overage cap.
  - **Capacity is a different code**: `3505` / `3801` "Not enough capacity available for this
    request, please retry later" — not your quota.
  - **The killer header**: "Your Organization is on Free mode, where the main chat models have a
    limit of **0** (code `1300`, and the `x-ratelimit-limit-req-minute` response header is 0)".
    A limit of `0` means "no entitlement", not "used up". Handling those identically is the mistake
    to avoid.
  - Headers: `Retry-After`, `x-ratelimit-limit-*`, `x-ratelimit-remaining-*`; limits can be per
    second, per minute, or per month.
- **Reset window**: "Limits can apply per second, per minute, or per month." A monthly limit or a
  limit of 0 "doesn't clear by retrying".
- **Silent downgrade**: none; it rejects.
- **Platforms + install**: HTTP.
- **ToS / automation risk**: `UNVERIFIED` for multi-account.
- **Gotchas**: treat `x-ratelimit-limit-req-minute: 0` as "this account cannot use the API at all"
  and remove it from the pool without retrying. Probe: Admin API `/v1/admin/rate-limit` exists but
  "is available only on Enterprise plans".
- **Sources**: docs.mistral.ai/llms/admin/billing-usage/usage-limits · docs.mistral.ai/resources/error-glossary.

## 26. GitHub Models (`models.github.ai`) — RETIRED

- **Name / URL**: https://docs.github.com/en/github-models.
- **Kind**: was a free model API.
- **Status**: **fully retired.** Verbatim: "GitHub Models has been retired. As of **July 30, 2026**,
  GitHub Models has been fully retired. The playground, model catalog, inference API, and bring
  your own key (BYOK) are no longer available to any customer. GitHub Models was a separate service
  from GitHub Copilot and is unrelated to GitHub Copilot services." **[docs]**
- **Quota-exhausted signal**: none to detect — there is no API. Routing `models.github.ai` traffic
  now yields connection/DNS failure or 404, **not** 429.
- **Implication for freecode**: remove any GitHub Models provider from the registry and from any
  tier list. If a user's config still references it, fail fast with "service retired" rather than
  treating it as a quota error and retrying.
- **Sources**: https://docs.github.com/en/github-models (fetched 2026-12-12).

---

# Part C — Terms of service: what is actually forbidden

The balancer's failover logic is legal; **account rotation is not**, and most vendors say so in
terms that are easy to quote. This part separates four different prohibitions that are often
conflated.

## C1. The four distinct prohibitions

1. **One account per human / per entity.** A flat cap on account count.
   - Amp: "**One account per human.** Each person or legal entity may maintain no more than one
     free account ... Each account may be used by at most one human." **[docs]** ampcode.com/terms/aup
   - GitHub: "you may not have more than one free Account"; "One person or legal entity may
     maintain no more than one free Account" **[docs]** docs.github.com ToS
   - Kilo: "may not have more than one Account, and we reserve the right to remove or delete any
     Accounts created in violation of this prohibition" **[docs]** kilo.ai/terms
2. **Metering circumvention.** Bans tampering with or evading the usage meter, regardless of
   account count.
   - Cursor AUP: "Manipulating, circumventing, or interfering with Anysphere's subscription,
     billing, or usage-metering systems, including through direct or automated means" **[docs]**
   - Google APIs ToS: "You agree to, and will not attempt to circumvent, such limitations
     documented with each API." **[docs]** developers.google.com/terms
   - OpenAI ToU: "circumvent any rate limits or restrictions or bypass any protective measures"
     **[docs]**
   - Warp: "(viii) create, register, or use multiple accounts, identities, or devices to circumvent
     any contractual usage limit, Free Tier allowances, promotional credit, seat limit, or rate
     limit"; "(ix) attempt to mask identity or account linkage (including through disposable
     emails, device or network obfuscation, or automated account creation)" **[docs]**
3. **Automated / non-human access.** Bans scripting the product at all.
   - Anthropic Consumer Terms: "Except when you are accessing our Services via an Anthropic API Key
     or where we otherwise explicitly permit it, to access the Services through automated or
     non-human means, whether through a bot, script, or otherwise." **[docs]**
   - Cursor AUP: "Accessing the Service through automated or non-human means, whether through a
     bot, script, or otherwise." **[docs]**
   - OpenAI ToU and Cline ToS: bans on automated access that sends more requests "than a human can
     reasonably produce".
   - **Important nuance**: every CLI in this survey is *itself* automation and is documented as
     such, so headless `-p` use is sanctioned. The prohibition bites when automation is used to
     exceed metering, not when it is used at all.
4. **Third-party harness routing.** A newer, narrower ban aimed exactly at products like freecode.
   - Kiro docs: "Use through third-party automation harnesses (such as OpenClaw) that route
     requests outside of Kiro's native interfaces is not permitted." **[docs]**
     kiro.dev/docs/billing/related-questions
   - Amp AUP: "Free credits ... may only be used through Amp products and services. You may not use
     free usage as raw inference or as a generic model backend outside the Amp product experience."
     **[docs]**
   - OpenRouter: capacity is governed globally, so keys do not multiply limits **[docs]**.

## C2. Per-service risk table

Risk is "how exposed is freecode if it rotates accounts or proxies traffic", not "is the tool
allowed at all". Every tool here is fine to spawn as a subprocess.

| Service | Clause that matters | Rotation risk |
|---|---|---|
| Warp | explicit multi-account + identity-masking ban; blocks by device/IP/payment instrument | **Severe** — the clearest ban language found |
| Amp | one free account per human; free credits may not be used as a generic backend | **Severe** |
| GitHub / Copilot | one free account per person; no token sharing to exceed rate limits | **Severe** |
| Kilo | one Account entity-wide; deletion of violating accounts | **Severe** |
| Google (Antigravity, Gemini API) | "will not attempt to circumvent" documented limits | **High** |
| OpenAI (Codex) | no credential sharing; no rate-limit circumvention | **High** |
| Anthropic (Claude Code) | no credential sharing; no automated access except via API key | **High** |
| Cursor / Grok Build | metering + automation bans; no one-account clause | **High** for proxying, **medium** for rotation |
| Kiro | third-party harness routing banned in docs | **High** for proxying; rotation not addressed |
| OpenRouter | "additional accounts or API keys will not affect your rate limits" | **None** (technically pointless) |
| Factory Droid | no clause found (`UNVERIFIED`) | Unknown; free = BYOK so exposure is the upstream provider |
| Cline | automation flood ban; no rotation clause found (`UNVERIFIED`) | Low–medium |
| Rovo Dev | no clause found (`UNVERIFIED`) | Unknown |
| Chutes | 5.3 bans account creation "to evade limits"; 5.4 bans "large scale automated inference" on subscriptions | **Severe** — forbids the core use case |
| Moonshot / Kimi | permanent risk-control restriction on "abnormal activity" | **Severe** in effect (unappealable) |
| Z.ai | no bypass/circumvention; "automated means to access this service ... strictly forbidden" | **High** for proxying, medium for rotation |
| Groq | "no obligation to provide multiple accounts"; no resale/lease | Low–medium |
| NVIDIA NIM | no clause found (`UNVERIFIED`) | Unknown |
| Mistral | no clause found (`UNVERIFIED`) | Unknown |
| iFlow | agreement not retrieved (`UNVERIFIED`) | Unknown |
| GitHub Models | retired; no service to breach | None |

## C3. Documented enforcement, not just words

- **Warp** publishes a ban message and an appeals address: `ErrorStatus (403, "Your account has
  been blocked from using AI features")`, "typically due to a violation of our Terms of Service or
  suspected abuse (e.g. attempting to bypass credit or token limits)", appeals to
  `appeals@warp.dev` **[docs]**. This is the only vendor here that documents a quota-related block
  *message*, which makes it testable.
- **Kilo** reserves and states a deletion right for duplicate accounts **[docs]**.
- **Anthropic** and **OpenAI** terminate on breach per their terms; no specific quota-ban message
  is published. `UNVERIFIED` for any public ban report.

## C4. Rules freecode should encode

1. **Never create accounts.** No signup automation, no disposable email, no CAPTCHA solving. This
   is the line that turns a legitimate tool into a ToS breach at every vendor above.
2. **One identity, many tools.** The product's value is breadth across *services*, not depth across
   accounts on one service. Nothing in this research suggests account rotation is needed: the
   aggregate of one account per service is already large.
3. **Do not proxy free credits out of their product.** Amp and Kiro ban it explicitly. Pointing
   another harness at a CLI's free OAuth token is the exact pattern named in those clauses.
4. **Surface the limit instead of dodging it.** When a bucket is spent, tell the user which service,
   how long, and what else is available. That is also the only behaviour that survives a vendor
   changing its error strings.
5. **Respect the 403.** A "blocked" 403 is not a quota. Never retry, never fail over silently,
   always surface it — the user may need to appeal.

---

## Summary table

26 entries. Tier is the brief's hierarchy (T0 = no account, T1 = free account, T2 = card/phone,
T3 = trial/time-limited). "Signal" is the primary quota-exhaustion signal only.

| # | Tool / provider | Tier | Free quota | Claude? | Surface | Signal |
|---|---|---|---|---|---|---|
| 1 | Antigravity CLI (`agy`) | T1 | "meaningful quota, refreshed weekly"; no number | paid only | ACP + headless + `agy usage --json` | exit≠0 + `status:"ERROR"`; usage probe |
| 2 | Gemini CLI | T2 (individual free retired) | 250/day API key (Flash only); 1k–2k/day enterprise | no | ACP + stream-json | `TerminalQuotaError`; Flash auto-switch |
| 3 | Qwen Code | T1 (API key; OAuth dead) | provider-dependent; OAuth bucket gone 2026-04-15 | no | ACP + stream-json | `Quota exhausted:` / 402 / `model_fallback` |
| 4 | Codex CLI | T2 (Free = desktop only) | none on CLI; Plus 5-hour windows | no | `codex exec --json` | `You've hit your usage limit` |
| 5 | Copilot CLI | T1 | AI credits allowance (unpublished) + 2000 completions/mo | Haiku via Auto | ACP + JSON-RPC + `-p --output-format json` | "Sorry, you've hit a rate limit ... try again in N" |
| 6 | Claude Code | T2/T3 | none free; Pro/Max only | yes (paid) | stream-json + ACP adapter | `rate_limit_event` `rejected` / `api_retry` `rate_limit` |
| 7 | OpenCode Zen free | T0/T1 | per-workspace, unpublished; burned in ~2 min observed | no | `opencode run --format json`, ACP | `provider.free-limit` 429 + `retryAfterMs` |
| 8 | OpenRouter `:free` | T1 | 20 RPM; 50/day (<$10) or 1000/day | no | HTTP | 429 + `X-RateLimit-*` (error only) |
| 9 | Cursor / Grok Build | T1 | "limited", no number, weekly | no | `grok -p`, ACP `grok agent stdio` | "Weekly usage limit reached" |
| 10 | Kiro | T1 | 50 credits/month | **Sonnet 4.5** | `kiro-cli chat --no-interactive`, ACP | "You've reached your monthly usage limit" |
| 11 | Rovo Dev CLI | T1 | 350 credits/mo/site (1–10 tasks) | historically | `acli rovodev run` | tool stops; `/usage` |
| 12 | Amp | T1 | **paused**; Hobby = BYOK, zero inference | no | `amp -x --stream-json` | exit 1 + `is_error:true` |
| 13 | Warp | T1 | none (BYO/PAYG) | via BYOK | TUI + `oz` | `QuotaLimit`; 403 ban |
| 14 | Factory Droid | T1 | none (BYOK) | via BYOK | `droid exec -o acp/json` | generic exit 1 + "Rate Limit error" |
| 15 | Kilo | T0 (anon) / T1 | 200 req/h/IP anonymous; `:free` models | no | `kilo run --auto`, ACP | 429 / exit 1 / upstream text |
| 16 | Cline | T1 | rotating free models, undisclosed | no | `cline --acp`, `--json` | "Daily free model limit reached" |
| 17 | Groq | T1 | per model: 30 RPM, 1k RPD, 8k TPM, 200k TPD | no | HTTP | 429 `rate_limit_exceeded` |
| 18 | Cerebras | T2 | **none** ($5 trial, 30 days, card required) | no | HTTP | 429 / **402** |
| 19 | Google AI Studio | T1 | per project/model, 20–500 RPD, midnight PT | no | HTTP | 429 `RESOURCE_EXHAUSTED` + `quotaId` |
| 20 | NVIDIA NIM | T1 | "up to 40 rpm, 10k/day" (unconfirmed); credits | no | HTTP | 429 problem+json; **410** for EOL |
| 21 | Chutes | T1/T2 | **none** (prepaid) | no | HTTP | 402/429 `detail`; 200-with-error |
| 22 | Z.ai / GLM | T1 (GLM-4.x Flash only) | unpublished; GLM-5.x "Flash" is paid | paid plan | HTTP (Anthropic-compatible) | 429 + numeric `code` |
| 23 | Moonshot / Kimi | T2 | **none** ($1 min recharge) | paid endpoint | HTTP | 429 / 504 |
| 24 | iFlow | T1 | 100 one-time credits; now a search API | no | HTTP | **HTTP 200** + `status` code |
| 25 | Mistral | T1 (no API) | **0 API requests** on Free mode | no | HTTP | 402 `2314`; limit header `0` |
| 26 | GitHub Models | — | **retired 2026-07-30** | — | none | no API |

## What the table says about the product

- **Only 6 of 26 can be probed for remaining quota without an interactive session**: Antigravity
  (`agy usage --json`), Claude Code (`/usage`, status line, OAuth usage endpoint), Copilot
  (`account.getQuota` over JSON-RPC), Codex (`/status`, `x-codex-*` headers), OpenRouter
  (`GET /api/v1/key`) and Chutes (`/users/me/quotas`). Kiro's `/usage` also works in
  non-interactive runs, so 7 at a stretch. Everything else has either an interactive-only slash
  command or no probe at all.
- **8 of 26 have no recurring free allowance at all** today: Cerebras ($5 trial, card), Chutes
  (prepaid), Moonshot ($1 min recharge), Mistral (zero API on Free mode), GitHub Models (retired),
  Warp (BYO/PAYG), Factory Droid (BYO), Amp (paused, Hobby is BYO). That is roughly a third of the
  brief's list gone since the brief was written.
- **5 of 26 can change model or billing under you**: Copilot (Auto), Claude Code (fallback chains),
  Qwen (`model_fallback`), Cline (free-model swap bug), Antigravity (auto credit spend). Gemini
  CLI did this historically and its code path still exists.
- **Free Claude** survives in exactly one place on this list: Kiro's 50 credits/month.

## Leads not chased

- **Antigravity's quota-exhausted error string.** Not documented anywhere I could fetch. Needs a
  live account to capture. `agy usage --json` is the workaround.
- **Copilot `copilot_internal/user`.** Issue #5587 says the undocumented endpoint exposes quota
  without a model call; a third-party workaround reads the OAuth token from the OS store and calls
  it. Not tested (requires a token, and it is undocumented/unsupported).
- **Claude Code `/api/oauth/usage` exact JSON.** Field names (`five_hour`, `utilization`,
  `resets_at`) come from issue reports and status-line code, not an official schema. Percent
  rounding differs from headers (issue #105890).
- **Gemini CLI's new `ModelFallback` telemetry event.** Source shows a `fallback/handler.ts` state
  machine distinct from the older Flash switch; I did not trace which path fires on a 429 today.
- **Whether Codex Free can authenticate the CLI at all.** `PlanType::Free` exists in the error
  enum, so a Free login can receive an upgrade prompt, but the pricing table gives the CLI only to
  paid plans. Needs a live Free account.
- **Rovo Dev's literal limit string and exit code.** Atlassian does not publish them; the docs only
  describe the behaviour.
- **Kiro's 429/402 JSON body.** `kiro-gateway` distinguishes "429 rate limit" from "402 quota
  exceeded" in its failover logic, but I did not capture a raw body.
- **iFlow's legacy LLM free tier.** The platform pivoted to search; the chat endpoint still answers.
  Whether a free model quota still exists is unknown.
- **NVIDIA NIM's real 429 body and reset window.** Nothing is documented; only the 410 shape is
  verified.
- **Z.ai free-tier RPM/RPD numbers.** The rate-limit page does not render to a fetcher.
- **Moonshot's tier table.** Rendered client-side; the RPM/TPM/TPD numbers per recharge tier are
  unseen.
- **Groq's RPD reset instant.** No timezone or rolling/fixed statement exists.
- **Ban reports.** Only Warp publishes a block message. I found no credible public report of a
  quota-driven ban at Anthropic, OpenAI, Google, Cursor or Kiro; absence of evidence, not evidence
  of absence.
- **Per-model free quotas after a model EOL.** NVIDIA returns 410 for retired models; I did not
  check whether other providers return 404, 400 or 410 for the same condition, which matters for
  the balancer's "retire the model, not the account" rule.
- **Antigravity's weekly reset instant.** "Refreshed weekly" with no anchor published; needs
  observation across a reset boundary.



