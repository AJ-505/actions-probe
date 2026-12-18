# 15 - Free API capacity, per model

Lane: $0 model APIs that freecode's own harness calls with the user's own free key. Every number
below was read on the vendor's live page on **2026-12-12**. Where a page is behind a login, or
would not render, the row is marked `UNVERIFIED` and the reason is given. Nothing here is from
memory.

Companion files: `04-free-model-apis.md` (same lane, earlier shape: integration and error
codes), `13-lead-rechecks.md` (lead-verified corrections that override older files).

Scope: **23 providers** checked live today. **12** have a usable free path for a coding CLI.
**11** do not: 3 dead or retired (GitHub, Kluster, iFlow), 5 paid-only APIs with no free tier
(Ollama, LLM7, Pollinations, Novita, Chutes), 1 card-gated trial (Cerebras), 1 that needs a paid
subscription (Hugging Face), and 1 whose free plan has no API at all (Mistral).

## How to read this file

Every provider is normalised to four units so the routing table can compare them:

- **Requests/day** - the binding request cap, or the arithmetic ceiling inside an 8-hour day when
  no daily cap exists.
- **Tokens/day** - the binding token cap, or requests x standard turn.
- **Paid-equivalent USD/day** - what the same work would cost at the provider's own paid price
  for the same model, or OpenRouter's paid price for the same model when the provider does not
  sell it. The price source is named in every row.
- **Standard turn** = **20,000 input + 1,000 output = 21,000 tokens**. This is the "small edit /
  single file" shape from lane 04. Where a provider's TPM is below 20,000, a smaller turn is
  forced and the row says so.

`Trains on prompts` means: are free-tier prompts used to train or improve models, per the
vendor's own pricing or privacy page.

`ToS` is judged only against one rule: **one person, own account, own key, own machine, local
CLI**. A shared gateway or a pooled key is out of scope.

---

## 1. Google AI Studio - Gemini API free tier

Sources: https://ai.google.dev/gemini-api/docs/pricing ,
https://ai.google.dev/gemini-api/docs/rate-limits ,
https://aistudio.google.com/docs/verification.md (live 2026-12-12)

**The important structural fact: Google no longer publishes a free-tier per-model RPM/RPD/TPM
table.** The rate-limits page says limits are per project, vary by model and tier, and must be
read at `https://aistudio.google.com/rate-limit`, which is behind Google sign-in (I got the
sign-in page, not a table). The only numbers left on the public page are for special models
(Transcribe, Live, Decision, Omni). So the rate columns below are `UNVERIFIED` and that is the
single biggest hole in this lane.

### Free-tier text models

All rows verified on the pricing page today. `Free of charge` is Google's own cell text.

| Model ID | Context | Max output | Free tier | Paid in / out per 1M | Trains on prompts (free tier) |
|---|---|---|---|---|---|
| `gemini-4-hydrogen` | 1,048,576 unified (input+thinking+output) | 65,536 per request, long decode to 1M | **Free of charge** | $1.50 / $7.50 | **Yes** |
| `gemini-3.8-flash` | 1M | 64K | **Free of charge** | $0.75 / $3.75 until 2026-12-31, then $1.50 / $7.50 | **Yes** |
| `gemini-3.6-flash` | 1M | 64K | **Free of charge** | $0.75 / $3.75 until 2026-12-31, then doubled | **Yes** |
| `gemini-3.5-flash-lite` | 1M | 64K | **Free of charge** | $0.30 / $2.50 | **Yes** |
| `gemini-3.1-flash-lite` | not read | not read | **Free of charge** | $0.25 / $1.50 | **Yes** |
| `gemini-3-flash-preview` | not read | not read | **Free of charge** | $0.50 / $3.00 | **Yes** |
| `gemini-2.5-flash-lite` | not read | not read | **Free of charge** | $0.10 / $0.40 | **Yes** |
| `gemma-4` | 262K (OpenRouter listing of the same weights) | not read | **Free of charge, no paid tier exists** | n/a | **Yes** |

Also free but not coding models: `gemini-3.8-flash-tts`, `gemini-3.5-flash-lite-tts`,
`gemini-3.1-flash-tts-preview`, `gemini-2.5-flash-preview-tts`, `gemini-decision-1`,
`gemini-embedding-001`, the Transcribe models, `gemini-4-live`, `gemini-4-live-translate`.

**Not available on the free tier (pricing says "Not available"):**

| Model | Why it matters |
|---|---|
| `gemini-4-carbon` | The frontier reasoning/coding model. Paid only, $4.00 / $20.00. |
| `gemini-4-neon` | Frontier. Paid only, $3.00 / $15.00. |
| `gemini-4-argon` | Deprecated, routes to Carbon from **2026-12-15**. Paid only. |
| `gemini-3.1-pro-preview` | Paid only, $2.00 / $12.00. |
| `gemini-omni-1.2-flash`, `genie-4`, `gemini-nano-banana-3` | Paid only. |
| Gemini 3.7 | Has a docs page (`whats-new-gemini-3.7`) but **no pricing section at all** today. Treat as retired until proven otherwise. |

### Rate limits

| Model | RPM | RPD | TPM | TPD | Source |
|---|---|---|---|---|---|
| every model above | per project, unpublished | per project, unpublished | per project, unpublished | sometimes present, unpublished | https://ai.google.dev/gemini-api/docs/rate-limits |
| `gemini-4-hydrogen` (secondary observation) | 5 | 20 | 250,000 | - | lane 04's tracker, **not Google**. `UNVERIFIED` |
| `gemini-3.8-flash` (secondary observation) | 5 | 20 | 250,000 | - | same. `UNVERIFIED` |
| `gemini-3.x-flash-lite` (secondary observation) | 15 | 500 | - | - | same. `UNVERIFIED` |
| `gemma-4` (secondary observation) | 30 | 14,400 | - | - | same. `UNVERIFIED` |

Documented facts that do hold:

- Limits are enforced **per project**, not per API key. A second project is a second bucket,
  and Google's terms forbid circumventing quota, so freecode must model one project as one pool.
- RPD resets at **midnight Pacific**.
- Exceeding any dimension returns `429 RESOURCE_EXHAUSTED` with the metric named in the body.
- Spend-based limits are `N/A` on the free tier.
- Free-tier **tool grounding** is capped separately: 500 RPD of Google Search on 2.5 Flash /
  Flash-Lite, and 5,000 free search requests per month shared across Gemini 3 and newer.

### Capacity, in BRIEF2 units

| Model | Requests/day | Tokens/day | Paid-equivalent USD/day |
|---|---|---|---|
| `gemini-4-hydrogen` | **unknown**; $0.0375 per standard turn. If the 20 RPD observation is right: 20 | 0.42M (at 20 RPD) | **$0.75** at 20 RPD, else unknown |
| `gemini-3.8-flash` | unknown; $0.01875 per turn | 0.42M (at 20 RPD) | $0.375 at 20 RPD |
| `gemini-3.x-flash-lite` | unknown; maybe 500 RPD | 10.5M (at 500 RPD) | $4.25 at 500 RPD on `gemini-3.5-flash-lite` pricing |

`gemini-4-hydrogen` is the pick: 1M unified context, 65K output per request, built for "everyday
coding and agentic workflows", and the docs recommend it over 3.8 Flash.

### Signup and ToS

- **Signup**: Google account, no card. **Mobile device verification is now part of the free
  tier.** The verification doc says project verification "is required for the free tier on
  additional projects or projects created outside Google AI Studio", done by scanning a QR code
  with a physical phone (no number shared). Unverified projects return
  `403 FREE_TIER_VERIFICATION_REQUIRED`. Rooted phones fail. So: **email + a phone in hand**, but
  not a phone number.
- **Tool calling**: yes. Function calling, structured output, parallel calls on Gemini 4.
- **ToS verdict: OK with caveat.** A local CLI on the user's own key is exactly what the API is
  for. Two caveats: free-tier prompts are used to improve Google products (the pricing page says
  `Yes`), and the Additional Terms forbid circumventing quota, so no multi-project pooling.

---

## 2. Groq

Sources: https://console.groq.com/docs/rate-limits , https://console.groq.com/docs/models ,
https://console.groq.com/docs/tool-use , https://console.groq.com/docs/your-data (all live)

The live free-plan table is small. **There is no Kimi, no Qwen other than 3.8-27B, and no Llama
chat model on the free plan** - the model page lists both Llama models as `Enterprise / Contact
Sales`. Everything not in the table below is paid-only or absent.

### Free plan, per model (verbatim from the Free Plan Limits tab)

| Model ID | RPM | RPD | TPM | TPD | Context | Tools | Trains? |
|---|---|---|---|---|---|---|---|
| `openai/gpt-oss-120b` | 30 | 1,000 | 8,000 | 200,000 | 131,072 | Yes, **no parallel tool calls** | No (no retention by default) |
| `openai/gpt-oss-20b` | 30 | 1,000 | 8,000 | 200,000 | 131,072 | Yes, no parallel | No |
| `qwen/qwen3.8-27b` | 30 | 1,000 | 8,000 | 200,000 | 131,072 (16K max output) | Yes, **parallel yes** | No |
| `openai/gpt-oss-safeguard-20b` | 3 | 1,000 | 2,000 | 200,000 | - | moderation model | No |
| `meta-llama/llama-prompt-guard-2-22m` / `-86m` | 30 | 14,400 | 15,000 | 500,000 | - | no | No |
| `whisper-large-v3`, `whisper-large-v3-turbo` | 20 | 2,000 | - | - | audio | n/a | No |
| `canopylabs/orpheus-*` | 10 | 100 | 1,200 | 3,600 | - | n/a | No |

Developer (paid) plan for contrast: `gpt-oss-120b` 1K RPM / 250K TPM, $0.33 in / $0.71 out;
`gpt-oss-20b` $0.17 / $0.36; `qwen/qwen3.8-27b` 1K RPM / 250K TPM, $0.80 in / $4.00 out.

Cached tokens do not count toward limits. Rate limits apply per organisation.

### Capacity, in BRIEF2 units

The 8,000 TPM is the killer: **a 20K-token prompt cannot be sent at all.** The largest realistic
turn is about 6K in + 2K out = 8K tokens.

| Model | Turn ceiling | Requests/day (binding) | Tokens/day | Paid-equivalent USD/day |
|---|---|---|---|---|
| `qwen/qwen3.8-27b` | 8K | 25 (TPD 200K / 8K) | 200K | 25 x $0.0128 = **$0.32** |
| `openai/gpt-oss-120b` | 8K | 25 | 200K | 25 x $0.0034 = **$0.085** |
| `openai/gpt-oss-20b` | 8K | 25 | 200K | 25 x $0.00174 = **$0.044** |

`qwen/qwen3.8-27b` is the most valuable free request on Groq because its paid output price is
$4.00 per 1M, ten times `gpt-oss-120b`'s.

1,000 RPD never binds; 200K TPD binds at 25 turns. Groq is a fast inner-loop provider, not a
context-heavy one.

**Signup**: email or Google/GitHub OAuth, no card.
**ToS verdict: OK.** Plain cloud terms, no anti-agent clause, and Groq publishes first-party setup
pages for OpenCode, Cline, Roo Code, Kilo Code and Factory Droid. Only rule: do not create
multiple organisations to multiply quota.

---

## 3. Cerebras

Sources: https://inference-docs.cerebras.ai/support/rate-limits ,
https://inference-docs.cerebras.ai/models/overview , https://www.cerebras.ai/pricing (live)

**There is no free tier.** The rate-limit page says it in the FAQ: "Is there a permanently free
tier? No." New accounts get **$5 of credits, valid 30 days, after adding a verified payment
method**. Without a card, Playground and API stay inactive.

### Free Trial rate limits (the table is headed "These limits apply while you use the $5 in Free Trial credits")

| Model | RPM | Uncached TPM | Total TPM | TPH | TPD | Context (free / paid) | Tools |
|---|---|---|---|---|---|---|---|
| `qwen-3.8-27b` | 300 | 150,000 | 750,000 | none | **none** | 64K / 128K | Yes |
| `gpt-oss-120b` | 5 | 30,000 | 90,000 | 1M | **1M** | 65K / 131K | Yes |
| `inkling-2-small` | 15 | 30,000 | 150,000 | 1M | **1M** | 64K / 256K | Yes |

Developer (paid) for contrast: inkling 500 RPM / 100K uncached TPM / 500K total; gpt-oss-120b
1K RPM / 500K / 1.5M; qwen 300 RPM / 150K / 750K, and **no hourly or daily caps on paid**.

### Capacity

| Model | Requests/day | Tokens/day | Paid-equivalent USD/day |
|---|---|---|---|
| `qwen-3.8-27b` | the $5 credit / $0.00316 per turn = **1,582 turns total**, then hard stop | 33.2M total | **$5 once**, then $0 |
| `gpt-oss-120b` | 47 turns/day (1M TPD) but only 5 RPM | 1M | $0.10/day at OpenRouter's $0.09 / $0.36 |

**Signup**: card required. Disqualifying under BRIEF2's "$0, no credit card".
**ToS verdict: NO.** Not a free tier: a card-gated 30-day trial. Useful only as a one-off
throughput burst if the user already has a card on file for other reasons.

---

## 4. OpenRouter `:free` models

Sources: `GET https://openrouter.ai/api/v1/models` (466 models, pulled live),
https://openrouter.ai/docs/api-reference/limits ,
https://openrouter.ai/collections/free-models , https://openrouter.ai/docs/guides/privacy/provider-logging

Live API filter: **price 0 on both prompt and completion = 14 entries** - 11 text models, two Lyria
audio models (`google/lyria-3-pro-preview`, `google/lyria-3-clip-preview`, `tools: false`), and the
`openrouter/free` router. Every text entry advertises `tools` in `supported_parameters`.

| Model ID | Context | Max output | Tools | Best for |
|---|---|---|---|---|
| `meta/muse-ember-1.1:free` | 1,048,576 | 524,288 | Yes | High-volume coding subtasks, agent execution |
| `nvidia/nemotron-3-ultra-550b-a55b:free` | 1,000,000 | 65,536 | Yes | Frontier reasoning, orchestration, coding agents |
| `nvidia/nemotron-3.5-super-vl:free` | 1,000,000 | 131,072 | Yes | Vision + GUI screenshots + coding validation |
| `nvidia/nemotron-3.5-lightning:free` | 1,000,000 | 65,536 | Yes | Cheap sub-steps at high throughput |
| `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` | 256,000 | 65,536 | Yes | Multimodal reasoning |
| `recursive/flint-v1.1:free` | 262,144 | 235,929 | Yes | Built specifically for coding agents |
| `~recursive/flint-latest:free` | 262,144 | 235,929 | Yes | Alias that follows the Flint family |
| `scaledown/toolcall:free` | 1,000,000 | 900,000 | Yes | Constrained decoding, emits tool calls only |
| `google/gemma-4-31b-it:free` | 262,144 | 32,768 | Yes | General coding, 31B dense |
| `google/gemma-4-26b-a4b-it:free` | 262,144 | 32,768 | Yes | Cheap general coding |
| `liquid/lfm-3-1.7b:free` | 262,144 | 8,192 | Yes | Tiny, tool-calling post-training |
| `openrouter/free` | 200,000 | - | Yes | Random capable free model per request |

Two sources disagree at the margin, which is normal churn: the collection page also ranks
`perplexity/pplx-decider-v1.3 (free)` and `pplx-decider-flash-v1.3 (free)`, but those do not
appear as zero-priced in today's `/models` payload. Trust `/models` for routing; re-pull daily.

Note the free variants are not the same model as the paid ones: `nemotron-3-ultra` paid is
262,144 context, free is 1,000,000.

### Rate limits (published, exact)

| Credits purchased all-time | RPM | RPD |
|---|---|---|
| less than 9-10 | 20 | **50** |
| 9 credits or more (the doc says "one credit below the $10 threshold") | 20 | **1,000** |

No token-per-day cap is published. RPD resets 00:00 UTC. `GET /api/v1/key` returns
`data.free_model_daily_requests.{used,limit,remaining}` - the cleanest pre-flight check in this
lane. A negative credit balance blocks free models with 402.

**The 1,000/day tier needs a one-time card purchase of about $10**, so the $0 answer is **50/day**.

### Capacity

| Model | Requests/day | Tokens/day | Paid-equivalent USD/day |
|---|---|---|---|
| `nemotron-3-ultra:free` | **50** | 1.05M | 50 x $0.0072 = **$0.36** |
| `muse-ember-1.1:free` | 50 | 1.05M | 50 x $0.0025 = $0.125 |
| `nemotron-3-ultra:free` (paid tier) | 1,000 | 21M | $7.20 |

Paid prices from OpenRouter's own catalogue for the base models: `nemotron-3-ultra` $0.30 /
$1.20, `muse-ember` $0.10 / $0.50 (the paid listing is the previous version; `1.1` has no paid
listing yet, so that USD figure is a floor).

**Signup**: email or Google/GitHub OAuth. No card for 50/day.
**Trains on prompts**: OpenRouter itself stores nothing by default. **Free-model upstream
providers may train on prompts**, and account settings have separate "allow providers that train"
toggles for paid and free models; opting out keeps the request off those providers. Assume free
code sent here may train unless the user opts out.
**ToS verdict: OK with caveat.** Extra accounts and keys do not raise limits ("we govern capacity
globally"), so no rotation. The caveat is data: free tiers are the least private part of this
list.

---

## 5. NVIDIA NIM (build.nvidia.com)

Sources: https://build.nvidia.com/faq , `GET https://integrate.api.nvidia.com/v1/models`
(public, 33 models, no key needed), https://build.nvidia.com/models.md (all live)

FAQ, verbatim: "All models on build.nvidia.com are free to prototype with." and "The free tier
runs on rate limits - **up to 40 requests per minute (RPM) for most models, with no per-token
billing**. Your personal rate limit is shown in the top-right of the dashboard."

**No daily cap is published anywhere on the current FAQ or catalogue.** The "10,000 requests a
day" figure that circulates is not on the page. Treat 40 RPM as the only contract.

### Coding-relevant models actually in the live catalogue today

| Model ID | Context | Tools | Notes |
|---|---|---|---|
| `moonshotai/kimi-k3.1-pro` | 1,048,576 | Yes | 3T-class, "specialised for agentic coding" |
| `z-ai/glm-5.3-flash` | 1,048,576 | Yes (reasoning + tool calling) | 320B total / 18B active, multimodal |
| `minimaxai/minimax-m3.1-flash` | 1,048,576 | Yes | 428B / 23B active, 5 reasoning levels, R&D use only |
| `mistralai/mistral-large-4-1t-a52b` | 262,144 | Yes | 1T / 52B active MoE, NVFP4 |
| `stepfun-ai/step-5-preview` | 1,048,576 | Yes | ~600B / 27B active |
| `nvidia/nemotron-3-ultra-550b-a55b` | 1,048,576 | Yes | 550B / 55B active, agentic reasoning + coding |
| `nvidia/nemotron-3.5-super-vl-120b-a12b` | not read | Yes | early access, agentic + multimodal |
| `nvidia/nemotron-3.5-lightning-30b-a3b` | 1,048,576 | Yes | fastest 30B A3B |
| `nvidia/nemotron-3.5-bolt-e4b` | 65,536 | Yes | compact reasoning/tool calling |
| `poolside/laguna-xs-2.1` | 262,144 | Yes | 33B MoE, long-horizon terminal tasks |
| `thinkingmachines/inkling-2-mini` / `-small` | 1,048,576 | Yes | general multimodal |
| `bigcode/starcoder2-15b` | not read | no | legacy code completion |

**Correction to lane 04:** the live catalogue **no longer carries any DeepSeek model**, and the
other models lane 04 listed for NVIDIA (`z-ai/glm-4.7-flash`, `z-ai/glm-5.3`, `qwen/*`,
`google/gemma-4-31b-it`, `openai/gpt-oss-*`) are **not** in today's `/v1/models` payload. The
catalogue is 33 IDs. Route by `GET /v1/models`, never by a marketing grid or an older note.

### Capacity

| Model | Requests/day | Tokens/day | Paid-equivalent USD/day |
|---|---|---|---|
| `kimi-k3.1-pro` | 40 RPM x 60 x 8h = **19,200** | 403M | 19,200 x $0.01316 = **$253** |
| `glm-5.3-flash` | 19,200 | 403M | 19,200 x $0.0035 = $67 |
| `minimax-m3.1-flash` | 19,200 | 403M | 19,200 x $0.0018 = $35 |

The 19,200 is the arithmetic ceiling of 40 RPM across an 8-hour day, not an observed server
capacity. Even at 5% of it, this is the largest free request budget in the lane.

**Signup**: NVIDIA developer account, email, no card ("Create and verify your account").
**Trains on prompts**: not stated on the FAQ. `UNVERIFIED`. The trial is governed by the
[NVIDIA API Trial Terms](https://assets.ngc.nvidia.com/products/api-catalog/legal/NVIDIA%20API%20Trial%20Terms%20of%20Service.pdf).
**ToS verdict: OK with caveat.** The words on the page are "free to prototype with", and the
trial terms are an evaluation licence, not a production SLA. A personal CLI is squarely inside
"prototype". Do not build a resold product on it.

---

## 6. Mistral La Plateforme (Experiment tier)

Sources: https://docs.mistral.ai/deployment/laplateforme/tier/ , https://mistral.ai/pricing ,
https://docs.mistral.ai/admin/billing-usage/limits (live)

**The Experiment tier no longer grants API calls.** The tier doc says, verbatim: "Free mode
includes a monthly allowance for trying Vibe and Studio, but **no API usage**. You can create API
keys in Studio > API keys. Model requests made with these keys, such as chat completions, **fail
with HTTP status 402 (code 2314)**."

| Item | Live state |
|---|---|
| Free API requests | none. 402 / code 2314 |
| Devstral / Codestral free | none. No free API path at all |
| What Free does include | Vibe (terminal coding agent) and Studio trial, plus chat/search/creation |
| Paid API rates | e.g. Mistral Large 4 at $0.5 / $1.5 per 1M (pricing FAQ) |
| Rate limits page | now about **spend caps**, not free quota. Completion limits are "tokens per minute" and "requests per second", shown only in the Admin Panel |

**Requests/day**: 0. **Tokens/day**: 0. **Paid-equivalent**: n/a.
**Signup**: email, then card for any API use.
**ToS verdict: NO.** Mistral's free path is a *product* surface (Vibe), not an API key. Lane 02
and 05 cover Vibe separately.

---

## 7. GitHub Models

Source: https://docs.github.com/en/github-models (live)

Verbatim: "**GitHub Models has been retired.** As of July 30, 2026, GitHub Models has been fully
retired. The playground, model catalog, inference API, and bring your own key (BYOK) are no
longer available to any customer."

There is no per-model daily limit to report, by tier or otherwise. Every guide that quotes "150
requests/day" is quoting a dead service.

**Requests/day**: 0. **ToS verdict: NO.**

---

## 8. Cloudflare Workers AI

Sources: https://developers.cloudflare.com/workers-ai/platform/pricing/ ,
https://developers.cloudflare.com/workers-ai/platform/limits/ ,
https://developers.cloudflare.com/workers-ai/platform/data-usage/ (live)

Free allocation: **10,000 Neurons per day**, reset 00:00 UTC, on Workers Free and Workers Paid
alike. Paid overage is $0.011 per 1,000 Neurons. Text generation is **300 RPM** for free-plan
models; models that require Workers Paid are 20 RPM on standard billing or 50 RPM with prepaid AI
Gateway credits.

### Coding models on the free plan, with exact Neuron prices

| Model | $ in / out per 1M | Neurons per 1M in / out | Neurons per standard turn | Turns/day from 10K Neurons |
|---|---|---|---|---|
| `@cf/zai-org/glm-4.7-flash` | $0.060 / $0.400 | 5,500 / 36,400 | 146.4 | **68** |
| `@cf/google/gemma-4-26b-a4b-it` | $0.100 / $0.300 | 9,091 / 27,273 | 209.1 | 47 |
| `@cf/openai/gpt-oss-120b` | $0.350 / $0.750 | 31,818 / 68,182 | 704.6 | 14 |
| `@cf/openai/gpt-oss-20b` | $0.200 / $0.300 | 18,182 / 27,273 | 391 | 25 |
| `@cf/qwen/qwen3-30b-a3b-fp8` | $0.051 / $0.335 | 4,625 / 30,475 | 123 | 81 |
| `@cf/meta/llama-4-scout-17b-16e-instruct` | $0.270 / $0.850 | 24,545 / 77,273 | 568 | 17 |

Paid-only (a card or prepaid AI Gateway credits is required, so out of lane):
`@cf/moonshotai/kimi-k2.6`, `@cf/moonshotai/kimi-k2.7-code`, `@cf/zai-org/glm-5.2`,
`@cf/zai-org/glm-5.3`, `@cf/zai-org/glm-5.3-flash`, `@cf/deepseek-ai/deepseek-v4-flash-0731`,
`@cf/deepseek-ai/deepseek-v4.1-flash-1017`, `@cf/deepseek-ai/deepseek-v4-pro-0813`,
`@cf/thinkingmachines/inkling-2-small`.

### Capacity

| Model | Requests/day | Tokens/day | Paid-equivalent USD/day |
|---|---|---|---|
| `glm-4.7-flash` | 68 | 1.43M | **$0.11** |
| `qwen3-30b-a3b-fp8` | 81 | 1.70M | $0.11 |
| `gpt-oss-120b` | 14 | 0.30M | $0.11 |

The neuron budget is fixed at about **$0.11 of inference per day** whichever model you pick; the
model choice trades quality against token count. `glm-4.7-flash` is the best quality-per-neuron
on the free plan.

**Signup**: Cloudflare account, email, no card.
**Trains on prompts**: **No.** Data-usage page: "Cloudflare does not use Customer Content
processed by Workers AI to train AI models." It also does not retain inputs or outputs after the
request completes, except for stateful features.
**ToS verdict: OK.** Cleanest quota in the lane: one number, one documented error string
(`code 3040`).

---

## 9. AMD Radeon Cloud Token Factory

Sources: https://amd-aim.github.io/radeon-cloud-docs/api/rate-limits/ ,
https://amd-aim.github.io/radeon-cloud-docs/api/usage/ ,
https://amd-aim.github.io/radeon-cloud-docs/models/overview/ (live)

### Limits

| Limit | Scope | Value |
|---|---|---|
| Requests per minute (platform admission) | per API key | **30** |
| Requests per minute (gateway metering) | per account | **20**, 60-second sliding window |
| Requests per minute | per IP | 120 where a trusted client address exists |
| Concurrent requests | per API key | **8** |
| Daily usage cap | per account | counted in **points**, resets 00:00 Beijing (UTC+8). **Value differs per account**: the docs' example payload shows `daily_cost_limit_usd: 10`, and the usage page says "The numbers above are an example. Read your own limits from this endpoint." |
| Long-prompt rule | `Qwen3.8-Flash-Next` | 1 request >=128K tokens at a time; a second gets 429 `Retry-After: 30` |
| Long-prompt rule | `Inkling-2-Mini` (retired) | threshold 64K |
| Non-streaming timeout | - | about 10 min; streams about 30 min |

### Coding models and point rates (pts per 1M tokens)

| Model | Input | Output | Cache read | Status |
|---|---|---|---|---|
| `DeepSeek-V4.1-Flash` | 0.28 | 0.56 | 0.0056 | live |
| `DeepSeek-V4-Flash` | 0.14 | 0.28 | 0.0028 | live |
| `GLM-5.3-Flash` | 0.14 | 0.28 | 0.0028 | live |
| `MiMo-V2.6-Flash` | 0.14 | 0.28 | 0.0028 | live |
| `Qwen4-35B-A3B` | 0.035 | 0.07 | 0.0007 | live |
| `Qwen3.8-27B` | 0.035 | 0.07 | 0.0007 | live |
| `Qwen3.8-Flash-Next` | 0.03666 | 0.07333 | 0.00073 | live |
| `Gemma-4-31B-IT` | 0.035 | 0.07 | 0.0007 | live |
| `Inkling-2-Mini` | - | - | - | **retired** |
| `DeepSeek-V4-Flash-Vision-Exp` | - | - | - | **retired** |

Points are not money, but they are denominated so that 1 pt is about $1 of list price: the usage
endpoint reports `daily_cost_limit_usd` and the model rates add up at that scale
(`DeepSeek-V4.1-Flash` at 0.28 pts = the real $0.28 list price).

### Capacity

| Assumption | Requests/day | Tokens/day | Paid-equivalent USD/day |
|---|---|---|---|
| 10 pts/day (docs example) on `DeepSeek-V4.1-Flash` | 1,623 (per-turn 0.00616 pts) | 34.1M | **$10** |
| 1 pt/day (what lane 04 reports observing) | 162 | 3.4M | $1 |
| 20 RPM ceiling over 8h | 9,600 | - | - |

The binding constraint is the point cap, and **the point cap is not published per account**, so
this whole row is `UNVERIFIED` until `GET /v1/usage` is called on the real account.

**Signup**: AMD developer account on a China domain. Phone and identity verification are the
norm. No card charged.
**Trains on prompts**: prompts are logged (lead recheck, 2026-12-12).
**Tool calling**: yes, OpenAI-compatible chat completions with tools; also an Anthropic-compatible
`/v1/messages` route.
**ToS verdict: OK with caveat.** The terms are the strictest here: one person, one key; no
sharing or selling; no proxy, gateway or aggregator; no pooling to raise capacity; no automated
account creation; "not for production". A local single-user CLI that the owner runs for
themselves is a defensible reading and the terms list open-source development as an intended use.
A hosted router that fronts AMD for other people is exactly what is banned.

---

## 10. Vercel AI Gateway

Sources: https://vercel.com/docs/ai-gateway/pricing ,
https://vercel.com/docs/ai-gateway/rate-limits , `https://vercel.com/ai-gateway/models?freeTier=true`
(rendered live)

| Item | Live value |
|---|---|
| Free credit | **$5 per month**, included on every Vercel team account |
| Model access | Free-tier-eligible subset only |
| Rate limits | "Lower limit per model" - **no numbers published**. The page says "Limits can change, so this page describes behavior rather than fixed numbers." |
| BYOK | not available on free tier |
| Markup | zero - free credits buy real list-price inference |
| Rollover | none documented. Credits start at first request |

### The free-tier-eligible list today (11 rows)

| Model | Listed price | Coding relevance |
|---|---|---|
| `recursive/flint-v1.1` | **Free / Free** | built for coding agents. Best free coding pick |
| `nvidia/nemotron-3.5-lightning-free` | **Free / Free** | 1M context, cheap steps |
| `scaledown/toolcall` | **Free / Free** | tool-call only |
| `reflection/beam-contributor` | Free | not coding |
| `google/gemini-transcribe-1`, `-live-1` | $7.50/M, $0.38/hr | audio |
| `fish-audio/transcribe-2-pro`, `fish-audio/s3-pro`, `s3-pro-free` | Free | audio |
| `meituan/longcat-2.5` | 59% off, $0.30 / $1.20 | general |
| `inception/mercury-3` | 50% off, $0.10 / $0.35 | fast general |

Three of the coding models are genuinely $0, so the $5 is not even needed for them; it buys the
discounted rows.

### Capacity

| Item | Requests/day | Tokens/day | Paid-equivalent USD/day |
|---|---|---|---|
| $5 monthly credit | - | - | **$0.167/day** amortised |
| `flint-v1.1` at $0 | rate-limit bound, number unpublished | unpublished | $0 |
| `nemotron-3.5-lightning-free` at $0 | rate-limit bound | unpublished | $0 |

**Signup**: Vercel account (GitHub/GitLab/email), no card.
**Trains on prompts**: the model table carries an explicit `No Training` column; the free-tier
coding models are marked eligible. `UNVERIFIED` per row because the column rendered as icons.
**ToS verdict: OK.** Standard Vercel terms, zero markup, one monthly credit that simply stops.

---

## 11. Z.ai (international GLM platform)

Sources: https://docs.z.ai/guides/overview/pricing , https://docs.z.ai/guides/llm/glm-4.7 (live).
The rate-limit doc (`/api-reference/rate-limit`) **404s and redirects to a chat login**, so there
is no published limit.

### Free models on the pricing page today (all four price columns say "Free")

| Model | Context | Max output | Tools | Trains? |
|---|---|---|---|---|
| `GLM-4.7-Flash` | **200K** | **128K** | Yes - Function Call, Structured Output, Thinking Mode documented on the model page | not stated on the pricing page. `UNVERIFIED` |
| `GLM-4.5-Flash` | 128K | 96K | Yes | `UNVERIFIED` |
| `GLM-4.6V-Flash` | vision | - | Yes | `UNVERIFIED` |

The model page calls GLM-4.7-Flash "Lightweight, Completely Free" and claims open-source SOTA at
its size on SWE-bench Verified and tau2-Bench. **No GLM 5.x model is free** - all are $1.40 / $4.40
or $0.15 / $0.50. The "Limited-time Free" cells on those rows are the **cached-input storage**
column only, which is the trap the lead already caught.

### Rate limits

| Dimension | Published? | Value |
|---|---|---|
| RPM / RPD / TPM / TPD | **No** | page is a login redirect |
| Concurrency | No | - |
| Behaviour at limit | undocumented | expect 429, or a numeric `code` in the JSON body |

### Capacity

| Model | Requests/day | Tokens/day | Paid-equivalent USD/day |
|---|---|---|---|
| `GLM-4.7-Flash` | **unknown** | unknown | $0.0018 per standard turn at GLM-4.7-FlashX's $0.07 / $0.40 |

Undisclosed is not unlimited. A router must probe: sudden latency, 429 without headers, or a
non-200 business code.

**Signup**: email or Google login, no card.
**ToS verdict: OK with caveat.** No anti-agent clause, and the free model is the funnel for the
paid coding plan. The caveat is the undisclosed throttle: capacity can be cut with no diagnosable
signal.

---

## 12. SambaNova Cloud

Source: https://docs.sambanova.ai/docs/en/models/rate-limits (live)

Free tier = "Applied when there is no payment method linked with your account". TPD is a
free-tier-only dimension.

| Model | RPM | RPD | TPD | Context | Tools |
|---|---|---|---|---|---|
| `gpt-oss-120b` | 20 | **20** | **200,000** | 131,072 | Yes |
| `gemma-4-31B-it` | 20 | **20** | **200,000** | not read | Yes |

Developer tier for contrast: 60 RPM, 12,000 RPD, 20M tokens/day across all models.

All SambaCloud models are **Preview**: "intended for evaluation purposes and developer
experimentation only, and should not be used in production environments... may be removed at
short notice."

### Capacity

| Model | Requests/day | Tokens/day | Paid-equivalent USD/day |
|---|---|---|---|
| `gpt-oss-120b` | **9.5** (200K / 21K turn; 20 RPD never binds) | 200K | 9.5 x $0.00216 = **$0.021** |
| `gemma-4-31B-it` | 9.5 | 200K | about $0.02 |

**Signup**: email, no card.
**ToS verdict: OK with caveat.** Personal CLI is fine; the evaluation-only label and 20 RPD make
it a "one big prompt a day" provider.

---

## 13. Alibaba Cloud Model Studio (DashScope international)

Sources: https://www.alibabacloud.com/help/en/model-studio/new-free-quota (live)

| Item | Live value |
|---|---|
| Shape | **one-time** free quota per model, **typically 1,000,000 tokens**, valid **90 days** |
| Region | **Singapore only**. Other regions have no free quota |
| Per-model | independent; snapshot versions count as separate models (`qwen-max` and `qwen-max-2026-05-17` each get their own) |
| Shared | one quota for the Alibaba Cloud account and all its RAM users |
| Multi-account | "Re-registering a new account does not grant an additional new user free quota", matched on identity |
| Exhaustion | billing silently switches to pay-as-you-go unless **Free Quota Only** is enabled, which returns **403 `AllocationQuota.FreeTierOnly`** |
| Per-model table | **not published**. The docs now say quota is shown in the console and "models that have a free quota are marked with a blue quota bar" |

Which models carry quota today is therefore `UNVERIFIED`. Lane 04 observed that quotas were
removed from many coder models in late 2026, including `qwen3-coder-plus`, `qwen3-coder-flash`,
`deepseek-v4.1-flash-1017`, `deepseek-v4-pro`, `kimi-k3`, `qwen3.7-flash` and `qwen3.7-max`.

### Capacity

| Model | Requests/day | Tokens/day | Paid-equivalent USD/day |
|---|---|---|---|
| any 1M-quota model | 0.53 amortised (47.6 turns total) | **11.1K amortised** | $0.049 at `qwen3.8-max-prime` $4.00 / $12.00 |

**Signup**: Alibaba Cloud account, completed account information, phone verification. No card for
the quota.
**ToS verdict: OK with caveat.** One quota per identity and 90 days from activation, so it burns
whether or not it is used. Enable Free Quota Only or it becomes a bill.

---

## 14. Hugging Face Inference Providers

Source: https://huggingface.co/docs/inference-providers/pricing (live)

| Plan | Monthly credits |
|---|---|
| **Free users** | **none**. "Free users can use Inference Providers by purchasing credits, or by upgrading to PRO" |
| PRO | **$2.00** |
| Team / Enterprise | $2.00 per seat |

Credits are shared across Inference Providers, Inference Endpoints, Spaces hardware and Jobs, and
HF passes provider prices through with no markup.

**Requests/day**: 0 at $0. **Tokens/day**: 0. **Paid-equivalent**: $2/month = **$0.067/day**,
but only after paying for PRO at about $9/month.

**Signup**: email.
**ToS verdict: NO.** The $2 credit requires a paid subscription, so it fails BRIEF2's "$0, no
trial that converts to paid".

---

## 15. Ollama Cloud

Source: https://ollama.com/pricing (live)

| Plan | Price | Included |
|---|---|---|
| Pay as you go | **$0/month** | pay **per token** for every cloud model. No free tokens. 3 concurrent requests, no service fees |
| Pro | $20/mo or $200/yr | $60 of usage credits per month |
| Max | $100/mo | $300 of usage credits per month |

"$0/month" is a subscription price, not free inference. Example cloud rates: `glm-5.3-flash`
$0.15 / $0.50, `gpt-oss:120b` $0.15 / $0.60, `deepseek-v4.1-flash` $0.30 / $1.20 (half off-peak).

**Requests/day**: 0 free. **ToS verdict: NO.** Local Ollama is out of scope (no local open-weight
models).

---

## 16. ModelScope API-Inference

Sources: https://www.modelscope.cn/docs/magicube/intro.md ,
https://www.modelscope.cn/docs/model-service/API-Inference/limits.md ,
`GET https://api-inference.modelscope.cn/v1/models` (live, 42 models)

| Item | Live value |
|---|---|
| Metering | **Magicubes (魔粒)**, not tokens |
| Daily grant | **200 Magicubes per day** on daily login, valid 24 hours, max 1 grant/day |
| Extra daily | **+50/day** for binding an Alibaba Cloud account |
| One-off | 50 for email verification, 50 for profile bio, 50 for homepage config, 50 for invite |
| Cost per call | lightweight ~**0.5**, standard ~**1**, flagship ~**2** Magicubes |
| Prerequisites | email verified, account bound to an Alibaba Cloud account with **real-name verification** |
| Token caps | **none published**. Metering is per call, and concurrency is "dynamically rate-limited according to platform load" with the principle of normal single-concurrency use |
| SLA | explicitly non-commercial, non-profit, no SLA, "do not use it for online tasks requiring high concurrency or SLA guarantees" |

### Coding models in the live catalogue

`deepseek-ai/DeepSeek-V4.1-Flash`, `deepseek-ai/DeepSeek-V4.1-Flash-1017`,
`deepseek-ai/DeepSeek-V4-Flash-0731`, `deepseek-ai/DeepSeek-V4-Pro`,
`deepseek-ai/DeepSeek-V4-Pro-0813`, `moonshotai/Kimi-K3.1-Pro`, `MiniMax/MiniMax-M3`,
`Qwen/Qwen3.8-27B`, `Qwen/Qwen3.8-Flash-Next`, `Qwen/Qwen4-35B-A3B`, `Qwen/Qwen3.5-397B-A17B`,
`ZhipuAI/GLM-4.7-Flash`, `ZhipuAI/GLM-5.2`.

### Capacity

| Assumption | Requests/day | Tokens/day | Paid-equivalent USD/day |
|---|---|---|---|
| 200 Magicubes, standard model (1 each) | **200** | 4.2M if 21K per call | 200 x $0.00162 = **$0.32** at OpenRouter's `glm-4.7-flash` price |
| 200 Magicubes, lightweight model (0.5 each) | 400 | 8.4M | $0.65 |
| 200 Magicubes, flagship model (2 each) | 100 | 2.1M | $0.16 |

Because metering is per call and not per token, a single call can carry a large context. That
makes this the best "few big turns" provider after NVIDIA.

**Signup**: email + Alibaba Cloud real-name verification (identity document).
**Tool calling**: `UNVERIFIED`. The endpoint is OpenAI-compatible but per-model tool support is
not listed.
**ToS verdict: OK with caveat.** Non-commercial, best-effort, real-name-gated. A personal coding
CLI is inside the stated purpose ("for developers to experience"), a paid product on top of it is
not.

---

## 17. SiliconFlow

Sources: https://siliconflow.cn/pricing ,
https://docs.siliconflow.cn/docs/userguide/faqs/rate-limit-and-upgradation (live)

| Item | Live value |
|---|---|
| Free shape | models explicitly priced at 0. No separate daily allowance |
| Chat rate limits | per model, per account: **RPM 1,000-10,000, TPM 50,000-5,000,000** |
| Daily cap | **none published** for chat |
| Binding rule | whichever of RPM / RPH / RPD / TPM / TPD fires first |
| Dynamic throttling | enabled models get limits that float with platform load, outside the published table |
| Verification | real-name (identity) required before the full free-model set opens |

### Free chat models today (¥ price column literally says 免费 = free)

| Model | Coding value |
|---|---|
| `THUDM/GLM-Z1-9B-0414` | 9B reasoning model. Weak for multi-file agent work |
| `XingChenAGI/Xing4.1-Preview` | unknown quality; preview |
| `tencent/Hunyuan-MT-7B` | translation only |
| `PaddlePaddle/PaddleOCR-VL-1.5` | OCR |
| `BAAI/bge-m3`, `bge-large-*`, `bge-reranker-v2-m3` | embeddings / rerank |

The Qwen-Coder free tier that made SiliconFlow popular is gone. `Pro/` prefixed variants are paid.

### Capacity

| Model | Requests/day | Tokens/day | Paid-equivalent USD/day |
|---|---|---|---|
| `GLM-Z1-9B-0414` | RPM ceiling 480,000, but TPM binds first: 50K TPM x 60 x 8h = 24M tokens -> **about 1,143 turns** | up to 24M | **n/a** - no paid price for this model anywhere I checked |

**Signup**: phone + real-name verification.
**Tool calling**: `UNVERIFIED` for the 9B reasoning model.
**ToS verdict: OK with caveat.** One identity, one account. The caveat is quality: the free model
is too weak to be a primary coding agent.

---

## 18. LLM7

Source: https://llm7.io (live)

The site is now pay-as-you-go: "Top up from $5 and pay as you go", card or crypto, minimum
request price, "Usage is billed at the applicable model rates and is subject to available balance,
rate limits, and model availability". The only "free" mention in the terms is "Existing Pro
subscriptions remain subject to their applicable terms; **new Pro subscriptions are not
available**".

**Requests/day**: 0 free. **ToS verdict: NO.** Lane 04 listed LLM7 under zero-signup leads; that
is no longer true.

---

## 19. Pollinations

Source: https://pollinations.ai (live)

| Item | Live value |
|---|---|
| Text models | 150 listed, key required |
| Billing | "One credit for every model, agent and tool. Pay as you go. Top up any time" |
| Free credits | **only via Quests** ("solve GitHub issues, try models, or build an app or agent"). Not a standing daily or monthly allowance |
| Free product surface | static site hosting at `*.pollinations.app`, unrelated to inference |

**Requests/day**: 0 as a standing allowance; whatever Quests happen to pay out.
**ToS verdict: NO.** No recurring free inference tier.

---

## 20. Kluster

Sources: https://www.kluster.ai (301 to `edge.redirect.pizza`), https://kluster.ai (301). No
application response.

The host no longer serves an application. `kluster.ai` is an alias for `edge.redirect.pizza` and
the docs host 301s into the same redirect. There is no API to call today.

**Requests/day**: 0. **ToS verdict: NO.** Do not ship a provider entry for a redirector.

---

## 21. Novita AI

Source: https://novita.ai/pricing (live)

| Item | Live value |
|---|---|
| LLM billing | "usage-based. If your account has eligible trial credits, they can cover usage according to the offer terms" |
| Free tier | none described on the price page. No signup credit row, no free model row |
| Free allowances | Sandbox-only (60 GiB storage); "LLM calls made by an agent are billed separately" |

**Requests/day**: 0 confirmed. **ToS verdict: NO.**

---

## 22. iFlow

Source: https://iflow.cn (live)

The site is a consumer chat assistant with no developer console, no API key page and no model
library. This matches lane 04's finding that the free LLM API shut down on 2026-04-17.

**Requests/day**: 0. **ToS verdict: NO.**

---

## 23. Chutes

Source: https://chutes.ai/pricing (live)

"One balance for model inference. Add prepaid credits and pay the selected model's rate as you
make requests." No free allowance, no monthly credit.

**Requests/day**: 0. **ToS verdict: NO.**

---

## Cross-provider comparison

Same units everywhere. `Ceiling` means the arithmetic maximum in an 8-hour day, not observed
throughput. `-` means unpublished.

| Provider | Best free coding model | Req/day | Tokens/day | USD/day | Turn size forced |
|---|---|---|---|---|---|
| NVIDIA NIM | `kimi-k3.1-pro` | **19,200** (40 RPM) | 403M | **$253** | 21K |
| SiliconFlow | `GLM-Z1-9B-0414` | ~1,143 (TPM-bound) | 24M (50K TPM) | n/a | 21K |
| AMD Token Factory | `DeepSeek-V4.1-Flash` | 1,623 (10 pts) / 162 (1 pt) | 34M / 3.4M | $10 / $1 | 21K |
| ModelScope | `GLM-4.7-Flash` | 200 | 4.2M | $0.32 | 21K |
| Cloudflare | `glm-4.7-flash` | 68 | 1.43M | $0.11 | 21K |
| OpenRouter | `nemotron-3-ultra:free` | 50 | 1.05M | $0.36 | 21K |
| Groq | `qwen3.8-27b` | 25 | 200K | $0.32 | **8K (TPM)** |
| SambaNova | `gpt-oss-120b` | 9.5 | 200K | $0.02 | 21K |
| Alibaba | `qwen3.8-max-*` | 0.53 | 11.1K | $0.05 | 21K |
| Cerebras | `qwen-3.8-27b` | 1,582 total | 33M total | $5 once | 21K |
| Z.ai | `GLM-4.7-Flash` | - | - | $0.0018/turn | 21K |
| Google | `gemini-4-hydrogen` | - (20 secondary) | - | $0.0375/turn | 21K |
| Vercel | `flint-v1.1` ($0) | - | - | $0.167 credit | 21K |
| Hugging Face | none at $0 | 0 | 0 | 0 | - |
| Ollama Cloud | none | 0 | 0 | 0 | - |
| Mistral | none | 0 | 0 | 0 | - |
| GitHub Models | none (retired) | 0 | 0 | 0 | - |
| LLM7 / Pollinations / Novita / Kluster / iFlow / Chutes | none | 0 | 0 | 0 | - |

## Ranked: what freecode should actually route to

Ranked by usable capacity inside a real workday, with model quality as the tie-break. The
"turns" figure is requests/day at the standard 21K turn except where noted.

| # | Provider | Best coding model on free tier | Req/day | Tokens/day | Paid-equiv USD/day | Signup | ToS verdict |
|---|---|---|---|---|---|---|---|
| 1 | **NVIDIA NIM** | `kimi-k3.1-pro` (1M), `glm-5.3-flash` (1M), `minimax-m3.1-flash` (1M) | 19,200 (40 RPM, no daily cap) | 403M | $253 | email | **OK with caveat** (trial/eval terms) |
| 2 | **Z.ai** | `GLM-4.7-Flash` (200K ctx, 128K out, tools) | not published | not published | $0.0018/turn | email | **OK with caveat** (undisclosed throttle, free-tier training status unverified) |
| 3 | **AMD Token Factory** | `DeepSeek-V4.1-Flash`, `GLM-5.3-Flash` | 1,623 at 10 pts (162 at 1 pt), 20 RPM | 34M | $10 | phone + ID | **OK with caveat** (one key, no gateway, prompts logged) |
| 4 | **ModelScope** | `GLM-4.7-Flash`, `DeepSeek-V4.1-Flash` | 200 (400 on 0.5-cost models) | 4.2M | $0.32 | email + Alibaba real-name | **OK with caveat** (non-commercial, no SLA) |
| 5 | **OpenRouter** | `nemotron-3-ultra:free` (1M), `muse-ember-1.1:free` (1M) | 50 (1,000 needs $10) | 1.05M | $0.36 | email/OAuth | **OK with caveat** (free upstreams may train) |
| 6 | **Google AI Studio** | `gemini-4-hydrogen` (1M unified, 65K out) | not published (20 per secondary obs) | not published | $0.75 at 20 RPD | email + phone QR | **OK with caveat** (free tier trains on prompts) |
| 7 | **Cloudflare Workers AI** | `glm-4.7-flash` | 68 | 1.43M | $0.11 | email | **OK** |
| 8 | **Groq** | `qwen3.8-27b` (parallel tools), `gpt-oss-120b` (no parallel) | 25 (8K turns) | 200K | $0.32 | email/OAuth | **OK** |
| 9 | **SambaNova** | `gpt-oss-120b` | 9.5 | 200K | $0.02 | email | **OK with caveat** (preview/eval only) |
| 10 | **Vercel AI Gateway** | `flint-v1.1` and `nemotron-3.5-lightning-free` at $0 | not published | not published | $0.167 credit | email | **OK** |
| 11 | **Alibaba Model Studio** | whatever still has a quota bar (`qwen3.8-*`) | 0.53 amortised | 11.1K amortised | $0.05 | phone + account info | **OK with caveat** (one-time 90-day trial) |
| 12 | **SiliconFlow** | `GLM-Z1-9B-0414` | ~1,143 (TPM-bound) | 24M | n/a | phone + ID | **OK with caveat** (model too weak) |
| 13 | **Cerebras** | `qwen-3.8-27b` | 1,582 total, then dead | 33M total | $5 once | **card required** | **NO** (card-gated 30-day trial) |
| 14 | **Hugging Face** | none at $0 | 0 | 0 | 0 | email (PRO $9/mo) | **NO** ($2 credit needs PRO) |
| 15 | **Ollama Cloud** | none | 0 | 0 | 0 | email | **NO** (per-token billing) |
| 16 | **Mistral** | none (Devstral not free) | 0 | 0 | 0 | email | **NO** (402/2314, no API on Free) |
| 17 | **GitHub Models** | none | 0 | 0 | 0 | n/a | **NO** (retired 2026-07-30) |
| 18 | **LLM7** | none | 0 | 0 | 0 | email | **NO** (pay-as-you-go only) |
| 19 | **Pollinations** | none standing | 0 | 0 | 0 | email | **NO** (credits, quests) |
| 20 | **Kluster** | none | 0 | 0 | 0 | n/a | **NO** (redirector, no app) |
| 21 | **Novita** | none | 0 | 0 | 0 | email | **NO** (usage-based) |
| 22 | **iFlow** | none | 0 | 0 | 0 | n/a | **NO** (API dead) |
| 23 | **Chutes** | none | 0 | 0 | 0 | email | **NO** (prepaid only) |

### Three things this table says that the older lane file does not

1. **NVIDIA is not a DeepSeek host any more.** The live `/v1/models` list has 33 IDs and zero
   DeepSeek. Lane 04 routed `deepseek-v4.1-flash` to NVIDIA; that route is dead. What replaced it
   is better: `kimi-k3.1-pro`, `glm-5.3-flash`, `minimax-m3.1-flash` at 1M context each.
2. **Groq's free plan is a 200K-token-per-day plan, not an 8K-TPM plan.** The 8K TPM caps a single
   prompt, and 200K TPD caps the day. That is 25 small turns, and the two `gpt-oss` models cannot
   do parallel tool calls, which matters for multi-file edits.
3. **Google is the biggest unknown, not the biggest bucket.** It has the strongest free model
   (`gemini-4-hydrogen`, 1M unified, 65K output) and the only free limits that require a signed-in
   console to read. Do not assume it is large; the only external observation is 20 RPD.

### Practical routing shape for the harness

- **Long context, many turns:** NVIDIA, then AMD, then ModelScope.
- **Best model quality per turn:** Google `gemini-4-hydrogen`, then Z.ai `GLM-4.7-Flash`.
- **Clean daily budget, predictable:** Cloudflare (one number, one error code), OpenRouter
  (`/key` gives remaining), Groq (headers on every response).
- **Never for a workday:** Cerebras, HF, Ollama, Mistral, GitHub, and the six hosts that are now
  paid-only or dead (LLM7, Pollinations, Novita, Kluster, iFlow, Chutes).
- **Track both counters.** A provider that looks huge in requests can fail on the first big
  prompt: Groq at 8K TPM, Cerebras at 150K uncached TPM, OpenRouter at 20 RPM.

## Leads not chased

- **Google's actual per-model free RPM/RPD/TPM/TPD.** Only visible at
  `https://aistudio.google.com/rate-limit` behind sign-in. Needs one signed-in user to screenshot
  the table for `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemma-4`. This
  is the highest-value unknown in the lane.
- **Alibaba's current per-model free-quota list.** The docs stopped publishing a table; it is now
  a blue quota bar in the console. Needs a console login.
- **AMD's per-account daily point cap.** Docs call their own 10-pt example "an example"; real
  accounts report about 1 pt. `GET /v1/usage` on a real key settles it.
- **Z.ai's real RPM/RPD.** No public page; the rate-limit doc 404s into a chat login. Needs a
  probe with a real key, measuring 429 onset and latency.
- **ModelScope per-model Magicube tier.** Which of `GLM-4.7-Flash`, `DeepSeek-V4.1-Flash`,
  `Kimi-K3.1-Pro` is 0.5, 1 or 2 Magicubes changes the daily call count by 4x. The console shows
  it per model.
- **Vercel's per-model free-tier rate limits.** The docs explicitly refuse to publish numbers.
- **Whether Z.ai, SambaNova, Alibaba, ModelScope and SiliconFlow train on free-tier prompts.**
  None states it on the page I read. Needs each privacy policy, clause by clause.
- **Together AI, Cohere trial, IBM watsonx Lite, Scaleway, OVHcloud, AionLabs, Volcengine,
  Tencent TokenHub.** All in lane 04 with their own quotas; not re-verified per model here because
  they are not on this lane's provider list. Cohere's 1,000 calls/month and IBM's 300K
  tokens/month are the two that could still matter as tail capacity.
- **OpenRouter `perplexity/pplx-decider-*:free`.** The collection page lists them as free; the
  `/models` payload does not. Re-check tomorrow.
- **Gemini 3.7.** A docs page exists, no pricing section. Retired, or a docs mistake.
- **NVIDIA's per-model RPM.** The FAQ says "40 RPM for most models" and "your personal rate limit
  is shown in the dashboard", so some models are lower. Not readable without an account.
