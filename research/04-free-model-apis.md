# 04 - Free model APIs a coding harness can drive

Lane: free LLM API providers that an open harness (OpenCode, Aider, Goose, Claude Code via
router) can use with a free key. All checks done on **2026-12-12** unless a line says
otherwise. Prices and quotas change weekly. Treat every number as a snapshot.

## How to read this file

Every provider uses the same OpenAI-compatible shape unless the section says otherwise:

```bash
export OPENAI_API_BASE="https://host/v1"
export OPENAI_API_KEY="..."
aider --model openai/<model-id>
```

OpenCode takes the same pair in `opencode.json` as a custom provider (`baseURL`, `apiKey`,
`models`). Goose takes `OPENAI_HOST` plus `OPENAI_API_KEY`. Claude Code can use any
Anthropic-compatible endpoint through `ANTHROPIC_BASE_URL`. In this lane, only AMD Token
Factory exposes an Anthropic-compatible route that I could verify as free.

Confidence tags used below:

- **[official]** = read on the vendor's own page on 2026-12-12.
- **[secondary]** = from a maintained list (date noted), not confirmed on the vendor page.
- **[unverified]** = could not confirm.

Seed note: the requested seed, `github.com/cheahjs/free-llm-api-resources`, returns **404**
as of 2026-12-12. The repository was removed or renamed. The nearest live mirrors I used as
leads were `CYBIRD-D/FREE-LLM-API-Provider` (last reviewed 2026-12-10, includes CN platforms)
and `Drvivek34/Free-API-Bazaar` (refreshed 2026-08-24). Every entry below was then re-checked
against the vendor page, and anything that could not be re-checked is tagged.

The single most important structural fact of this lane: **no free API in this lane serves
Claude models.** Every "Claude access" field is No. Free Claude exists only through
subscription products (lane 05), not through free API keys.

Second structural fact: the 2025-era free tier pattern (small but permanent request
allowance on a frontier model) is mostly gone. What remains is four shapes:

1. **Permanent free model, unknown or soft limits** (Z.ai / BigModel Flash, Gemini free
   tier, Gemma 4, Ternary Bonsai on Together, SiliconFlow zero-priced models).
2. **Hard daily request or token caps** (Groq, SambaNova, NVIDIA, Cloudflare, OpenRouter).
3. **One-time trial credit** (Cerebras, Scaleway, Alibaba, Volcengine, Tencent, OVHcloud,
   AionLabs, IBM).
4. **Dead or paid-only** (GitHub Models retired, Mistral free API removed, Ollama Cloud
   paid, Chutes paid, Fireworks paid, Novita paid, Hyperbolic paid).

A load balancer must model all four shapes. Shape 3 ends permanently, so it cannot be a
steady-state provider.

---

## 1. OpenRouter

- **Name / URL / repo**: OpenRouter, https://openrouter.ai, docs https://openrouter.ai/docs,
  model list https://openrouter.ai/api/v1/models, free collection
  https://openrouter.ai/collections/free-models
- **Kind**: proxy/router
- **Signup tier**: **T1**. Email or Google/GitHub OAuth. No card. A card or crypto top-up
  is only needed to raise the free daily cap.
- **Free quota** [official, 2026-12-12]: free variants are model IDs ending in `:free`.
  - 20 requests per minute, hard.
  - 50 requests per day if lifetime credits purchased are under about $10.
  - 1,000 requests per day once lifetime credits purchased reach about $9 to $10 (the doc
    says the higher ceiling starts one credit below the $10 threshold to absorb fees).
  - No token-per-day cap is published. The request cap binds first.
  - Window resets at 00:00 UTC. Assume failed requests may still count. OpenRouter says
    explicitly that key-management requests count even when they fail, and third-party
    trackers report the same for free-model requests.
  - At the limit: HTTP 429. Body
    `{"error":{"code":429,"message":"Rate limit exceeded","metadata":{"error_type":"rate_limit_exceeded"}}}`.
    The 429 response carries `X-RateLimit-Limit`, `X-RateLimit-Remaining`,
    `X-RateLimit-Reset`, and sometimes `Retry-After`.
  - If a limit is hit mid-stream the transport is already 200, so the error arrives as an
    SSE chunk with `finish_reason: "error"` and `error.code: 429`. A supervisor that only
    watches HTTP status will miss this.
  - `GET https://openrouter.ai/api/v1/key` returns
    `data.free_model_daily_requests.{used,limit,remaining}`, which is a clean pre-flight
    check. It also returns `limit_remaining` and `effective_budget.remaining_usd`.
  - A negative credit balance blocks even free models with 402.
- **Free models** [official API + collection page, 2026-12-12]. The API returned 11
  `:free` text models; the collection page listed a few more that were not yet in the API
  snapshot:
  - `meta/muse-ember-1.1:free` (1,048,576 ctx, text+image+audio+video, "high-volume coding
    and agent work")
  - `nvidia/nemotron-3-ultra-550b-a55b:free` (1M ctx, 550B MoE, frontier reasoning and
    orchestration)
  - `nvidia/nemotron-3.5-super-vl:free` (1M ctx, 120B MoE, multimodal, GUI screenshots)
  - `nvidia/nemotron-3.5-lightning:free` (1M ctx, 30B MoE, 3B active, high throughput)
  - `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` (256K ctx, multimodal)
  - `recursive/flint-v1.1:free` (262K ctx, 39.8B MoE, 2.5B active, built for coding agents)
  - `~recursive/flint-latest:free` (alias that follows the Flint family)
  - `scaledown/toolcall:free` (1M ctx, constrained decoding, emits tool calls only)
  - `google/gemma-4-31b-it:free` (262K ctx, 30.7B dense)
  - `google/gemma-4-26b-a4b-it:free` (262K ctx, 25.2B MoE, 3.8B active)
  - `liquid/lfm-3-1.7b:free` (262K ctx, 1.7B, agent and tool calling post-training)
  - Collection page only: `perplexity/pplx-decider-v1.3:free`,
    `perplexity/pplx-decider-flash-v1.3:free`, `nvidia/nemotron-3.5-embed-8b:free`,
    `nvidia/nemotron-3.5-embed-1b:free`, `nvidia/nemotron-3.5-rerank-8b:free`
  - Plus `openrouter/free`, a router that picks a random free model per request, filters
    for capability, 200K ctx, text+image input.
  - Coding-relevant picks: `nemotron-3-ultra`, `muse-ember-1.1`, `flint-v1.1`,
    `nemotron-3.5-lightning` for cheap sub-steps, `scaledown/toolcall` for pure tool-call
    generation.
- **Claude access**: none free. Claude models exist on the platform but are paid.
- **Integration surface**: HTTP API only (OpenAI-compatible). Works through any harness that
  accepts a base URL.
- **Headless invocation**:
  `curl https://openrouter.ai/api/v1/chat/completions -H "Authorization: Bearer $OPENROUTER_API_KEY" -d '{"model":"nvidia/nemotron-3-ultra-550b-a55b:free","messages":[...]}'`
- **Auth storage**: `OPENROUTER_API_KEY`. Keys are created at
  https://openrouter.ai/settings/keys. No CLI and no on-disk session.
- **Quota-exhausted signal**: 429 as above; `free_model_daily_requests.remaining == 0`;
  402 for negative balance; mid-stream `finish_reason: "error"`.
- **Platforms + install**: any OS. No install. HTTP only.
- **ToS / automation risk**: the docs state plainly that "making additional accounts or API
  keys will not affect your rate limits, as we govern capacity globally". So account
  rotation does not work, and trying it creates ToS exposure without benefit. OpenRouter
  itself keeps prompts only on opt-in, but free-model providers may capture data for
  training. OpenRouter documents which providers do, and offers a ZDR setting. Check the
  provider list for a free model before sending private code.
- **Gotchas**:
  - Free model availability churns fast. The `:free` suffix is the only stable contract.
  - `openrouter/free` picks at random, so tool-call reliability varies per request. Do not
    use it for multi-step agent loops unless retries are cheap.
  - Upstream provider 429s are retried across providers automatically before you see them.
  - Free models count as requests, not tokens. A 50/day account can do 50 huge calls.
  - `openrouter/free` is not available with EU in-region routing.
- **Sources**: https://openrouter.ai/docs/api-reference/limits ,
  https://openrouter.ai/api/v1/models , https://openrouter.ai/collections/free-models ,
  https://openrouter.ai/openrouter/free

---

## 2. Google AI Studio (Gemini API, free tier)

- **Name / URL / repo**: Google AI Studio and the Gemini Developer API,
  https://aistudio.google.com, docs https://ai.google.dev/gemini-api/docs
- **Kind**: free model API
- **Signup tier**: **T1**. A Google account and an API key from AI Studio. No card, no
  phone. Some projects get an extra verification prompt but the free tier itself is
  card-free.
- **Free quota** [official, 2026-12-12]: Google **no longer publishes one universal
  free-tier RPM/TPM/RPD table**. The rate-limits page says limits are per project, depend on
  model and tier, and must be read in AI Studio at
  https://aistudio.google.com/rate-limit. The one hard fact that stays documented:
  - Limits are enforced per **project**, not per key.
  - RPD resets at **midnight Pacific time**.
  - Exceeding any dimension triggers a rate-limit error, and the API returns
    **`429 RESOURCE_EXHAUSTED`**.
  - Spend-based limits do not apply to the free tier (listed as "N/A").
  - The only free-tier numbers still on the page are for special models: Gemini Transcribe 1
    (30 RPM, 100K TPM, 300 RPD), Gemini Transcription Live (50K TPM), Gemini 4 Live (65K
    TPM), Gemini Decision 1 (200 RPM, 50K TPM, 10K RPD).
  - Google explicitly says "specified rate limits are not guaranteed and actual capacity
    may vary".
  - **[secondary]** a 2026-12-10 tracker records observed free limits of 5 RPM / 250K TPM /
    20 RPD for Gemini 4 Hydrogen and 2.5 to 3.8 Flash, 15 RPM / 500 RPD for 3.x Flash-Lite,
    and 30 RPM / 14.4K RPD for Gemma 4. Treat as observation, not contract.
  - Free-tier prompts may be used to improve Google products. That is stated on the pricing
    page.
- **Free models** [official pricing page, 2026-12-12]:
  - Free-tier eligible: `gemini-4-hydrogen` (1M ctx, "everyday coding and agentic
    workflows"), `gemini-3.8-flash` (most intelligent Flash, long-horizon software
    engineering), `gemini-3.6-flash`, `gemini-3.5-flash-lite`, `gemma-4` (free tier only,
    no paid tier exists).
  - Not free: `gemini-4-carbon` (frontier reasoning), `gemini-4-neon`, `gemini-4-argon`
    (deprecated, redirects to Carbon on 2026-12-15), the Pro previews.
  - Coding-relevant picks: `gemini-4-hydrogen` then `gemini-3.8-flash`. Both claim 1M
    context and 1M-token decode.
- **Claude access**: none.
- **Integration surface**: HTTP API, native Gemini shape and an OpenAI-compatible shim at
  `https://generativelanguage.googleapis.com/v1beta/openai/`.
- **Headless invocation**:
  `curl "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions" -H "Authorization: Bearer $GEMINI_API_KEY" -d '{"model":"gemini-4-hydrogen",...}'`
- **Auth storage**: `GEMINI_API_KEY` or `GOOGLE_API_KEY`. Key from
  https://aistudio.google.com/api-keys. Gemini CLI stores OAuth separately (lane 02).
- **Quota-exhausted signal**: `429` with `RESOURCE_EXHAUSTED` and a `Quota exceeded for
  quota metric ...` detail naming the metric (requests per minute, tokens per minute, or
  requests per day). Retry hint is in `RetryInfo`. There is no public endpoint that reports
  remaining free quota. AI Studio is the only view.
- **Platforms + install**: any OS. No install. HTTP only.
- **ToS / automation risk**: the Gemini API Additional Terms forbid circumventing quota and
  rate limits. Multiple projects per account is the standard trick, and Google explicitly
  counts limits per project, so it works mechanically but violates the spirit and can get
  keys disabled. Free tier data is used for product improvement.
- **Gotchas**:
  - Because limits are per project, a load balancer can hold several projects. It should
    not present that as one quota pool.
  - Model names churn hard (4 Argon deprecation on 2026-12-15 is a live example). Store
    model IDs as data, not code.
  - `gemini-3.8-flash` paid pricing doubles on 2027-01-01. Free tier is unaffected but the
    model card will change.
  - Free tier has no context caching and no Batch API.
- **Sources**: https://ai.google.dev/gemini-api/docs/rate-limits ,
  https://ai.google.dev/gemini-api/docs/pricing , https://ai.google.dev/gemini-api/docs/openai

---

## 3. Groq

- **Name / URL / repo**: Groq Cloud, https://console.groq.com, docs
  https://console.groq.com/docs
- **Kind**: free model API
- **Signup tier**: **T1**. Email or Google/GitHub login. No card for the Free plan.
- **Free quota** [official, 2026-12-12], Free plan, per model, measured per organization:
  - `openai/gpt-oss-120b`: 30 RPM, 1,000 RPD, 8K TPM, 200K TPD.
  - `openai/gpt-oss-20b`: 30 RPM, 1,000 RPD, 8K TPM, 200K TPD.
  - `qwen/qwen3.8-27b`: 30 RPM, 1,000 RPD, 8K TPM, 200K TPD.
  - Also free: `openai/gpt-oss-safeguard-20b` (3 RPM), the two Llama Prompt Guard models
    (30 RPM, 14.4K RPD), `whisper-large-v3` and `whisper-large-v3-turbo` (20 RPM, 2K RPD),
    two Orpheus TTS models (10 RPM, 100 RPD).
  - The binding limit for coding agents is **200K tokens per day**, not the request count.
    A single Aider session with a large repo can pass 200K in a few turns.
  - At the limit: HTTP `429 Too Many Requests`. `retry-after` is set only on 429.
  - Always-present headers: `x-ratelimit-limit-requests` (RPD),
    `x-ratelimit-remaining-requests`, `x-ratelimit-reset-requests`,
    `x-ratelimit-limit-tokens` (TPM), `x-ratelimit-remaining-tokens`,
    `x-ratelimit-reset-tokens`. Note the naming quirk: "requests" means per day, "tokens"
    means per minute.
  - Cached tokens do not count toward limits.
- **Free models**: `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`. The
  first is the strongest general coding model on the free plan.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible. Groq also publishes first-party
  setup pages for OpenCode, Cline, Roo Code, Kilo Code and Factory Droid at
  `https://console.groq.com/docs/coding-with-groq`, which is a strong signal that harness
  use is expected, not tolerated.
- **Headless invocation**:
  `OPENAI_API_BASE=https://api.groq.com/openai/v1 aider --model openai/openai/gpt-oss-120b`
- **Auth storage**: `GROQ_API_KEY`. Keys at https://console.groq.com/keys.
- **Quota-exhausted signal**: 429 plus `x-ratelimit-remaining-tokens: 0` or
  `x-ratelimit-remaining-requests: 0`. The reset values are Go durations, for example
  `2m59.56s`.
- **Platforms + install**: any OS. No install. HTTP only.
- **ToS / automation risk**: normal cloud terms. No documented ban on agent workloads, and
  the coding docs invite them. Do not create multiple organizations to multiply quotas.
- **Gotchas**:
  - 8K TPM is low. A 30K-token prompt fails even with a full daily budget left.
  - Rate limits apply at the organization level.
  - Groq is the fastest token generator in this list. Use it for the tight edit loop, not
    for planning with a giant context.
- **Sources**: https://console.groq.com/docs/rate-limits , https://console.groq.com/docs/models ,
  https://console.groq.com/docs/coding-with-groq

---

## 4. NVIDIA NIM (build.nvidia.com)

- **Name / URL / repo**: NVIDIA NIM API catalog, https://build.nvidia.com, endpoint
  `https://integrate.api.nvidia.com/v1`
- **Kind**: free model API
- **Signup tier**: **T1**. NVIDIA developer account. Email. No card.
- **Free quota** [official FAQ, rechecked 2026-12-12 by the lead]: "up to 40 requests per minute (RPM) for most
  models, with no per-token billing". The FAQ gives **no daily cap**. An earlier claim of 10,000 requests per day
  is not on the current FAQ.
  NVIDIA adds that limits "may vary by model and traffic from other users may cause
  throttling". No published token-per-day cap. This is the largest request allowance in the
  lane and the best fit for many small agent turns.
- **Free models** [secondary catalog snapshot, 2026-10-30, plus visible model names in the
  FAQ]: the catalog is broad. Coding-relevant entries include
  `deepseek-ai/deepseek-v4.1-flash`, `deepseek-ai/deepseek-v4-pro`,
  `deepseek-ai/deepseek-v4-flash`, `z-ai/glm-5.3`, `z-ai/glm-5.3-flash`, `z-ai/glm-4.7`,
  `moonshotai/kimi-k3`, `moonshotai/kimi-k2-thinking`, `minimaxai/minimax-m3.1-flash`,
  `minimaxai/minimax-m2.7`, `qwen/qwen3-next-80b-a3b-instruct`,
  `qwen/qwen2.5-coder-32b-instruct`, `openai/gpt-oss-120b`, `openai/gpt-oss-20b`,
  `nvidia/nemotron-3-ultra-550b-a55b`, `nvidia/nemotron-3-super-120b-a12b`,
  `nvidia/nemotron-3.5-lightning-30b-a3b`, `google/gemma-4-31b-it`,
  `mistralai/mistral-large-4-1t-a52b`, `stepfun-ai/step-3.5-flash`,
  `thinking-machines/inkling`. Not every catalog tile exposes a working free endpoint.
  Check the model page for "Free Endpoint" and an actual invoke example.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible. Also an Anthropic-compatible path is
  not offered.
- **Headless invocation**:
  `curl https://integrate.api.nvidia.com/v1/chat/completions -H "Authorization: Bearer $NVIDIA_API_KEY" -d '{"model":"deepseek-ai/deepseek-v4.1-flash",...}'`
- **Auth storage**: `NVIDIA_API_KEY`, created at https://build.nvidia.com under your
  profile. Keys look like `nvapi-...`.
- **Quota-exhausted signal**: HTTP 429. NVIDIA does not publish a machine-readable quota
  endpoint. The FAQ numbers are a ceiling, not a guarantee.
- **Platforms + install**: any OS. No install. HTTP only.
- **ToS / automation risk**: free endpoints are labelled for trial and evaluation. NVIDIA's
  terms of service govern use. Running a nightly batch job on the free endpoint is outside
  the stated intent. Privacy terms for trial endpoints differ from paid NIM.
- **Gotchas**:
  - Some models are Playground-only even though they appear in the catalog.
  - Model IDs change (for example `deepseek-v4-flash-0731` next to `deepseek-v4-flash`).
  - Throttling can appear as slow responses before it appears as 429.
- **Sources**: https://build.nvidia.com/faq , https://build.nvidia.com/models ,
  https://docs.api.nvidia.com/nim/reference/models-1

---

## 5. Z.ai (international GLM platform)

- **Name / URL / repo**: Z.ai open platform, https://z.ai, docs https://docs.z.ai,
  endpoint `https://api.z.ai/api/paas/v4`
- **Kind**: free model API
- **Signup tier**: **T1**. Email or Google login. No card for free models.
- **Free quota** [official, 2026-12-12]: the pricing page lists three models at "Free" for
  input, cached input, storage and output. **No rate limit or daily cap is published.** That
  is the honest reading: not "unlimited", but "undisclosed and adjustable". A load balancer
  must probe for soft throttling (sudden latency, 429 without headers, or a
  `1302`/`1303` style business code in the JSON body).
- **Free models** [official pricing, 2026-12-12]:
  - `GLM-4.7-Flash` (200K context, 128K max output, 30B-class, explicitly tuned for agentic
    coding, function calling, MCP, structured output)
  - `GLM-4.5-Flash` (128K context, 96K output)
  - `GLM-4.6V-Flash` (vision, free)
  - Paid siblings: GLM-5.3, 5.3-FlashX, 5.2, 5.1, 5, 4.7, 4.6, 4.5, 4.5-Air.
  - Coding-relevant pick: **`GLM-4.7-Flash`**. It is the best free coding model by stated
    capability in this entire lane: 200K context, 128K output, tool calling, and an
    explicit agentic-coding focus.
- **Claude access**: none. Z.ai sells a paid GLM Coding Plan that speaks Anthropic protocol
  (lane 05), but that plan is not free.
- **Integration surface**: HTTP API, OpenAI-compatible chat completions. Also a native SDK
  (`zai-sdk` for Python and Java).
- **Headless invocation**:
  `curl https://api.z.ai/api/paas/v4/chat/completions -H "Authorization: Bearer $ZAI_API_KEY" -d '{"model":"glm-4.7-flash","messages":[...]}'`
- **Auth storage**: `ZAI_API_KEY` (some docs use `ZHIPUAI_API_KEY`). Keys at
  https://z.ai/manage-apikey/apikey-list.
- **Quota-exhausted signal**: undocumented. Expect HTTP 429, or a JSON error object with a
  numeric `code`. A supervisor should treat any non-2xx plus any body `code` other than
  `200` as exhaustion and back off.
- **Platforms + install**: any OS. No install. HTTP only.
- **ToS / automation risk**: no published ban on agent use. The unknown here is the real
  risk: because the limit is undisclosed, aggressive parallel use can be cut off without
  warning and without a diagnosable signal.
- **Gotchas**:
  - "Free" applies to the model price. Web search tool calls cost $0.01 each even on a free
    model.
  - `thinking: {"type":"enabled"}` is a Z.ai extension, not standard OpenAI. Harnesses that
    strip unknown fields will lose reasoning.
  - The free tier is the marketing funnel for the coding plan. Expect it to tighten.
- **Sources**: https://docs.z.ai/guides/overview/pricing , https://docs.z.ai/llms.txt

---

## 6. Zhipu BigModel (mainland China)

- **Name / URL / repo**: 智谱开放平台 BigModel, https://bigmodel.cn, docs
  https://docs.bigmodel.cn, endpoint `https://open.bigmodel.cn/api/paas/v4`
- **Kind**: free model API
- **Signup tier**: **T2**. Mainland phone number for verification. Real-name verification
  for full use. No card needed for free models.
- **Free quota** [official docs, 2026-12-12]: several models are priced at 0. **No published
  RPM, RPD or TPD.** Same soft-limit caveat as Z.ai. Concurrency is the practical ceiling.
- **Free models** [official model overview, 2026-12-12]:
  - `glm-4.7-flash` (200K ctx, 128K output, free text model)
  - `glm-4.5-flash` (128K ctx, 96K output)
  - `glm-4-flash-250414` (128K ctx, 16K output)
  - `glm-4.6v-flash` (vision, 128K)
  - `glm-4.1v-thinking-flash` (vision reasoning, 64K)
  - `cogview-3-flash` (image), `cogvideox-flash` (video)
  - Coding-relevant: `glm-4.7-flash`, then `glm-4.5-flash`.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible. Same request shape as Z.ai.
- **Headless invocation**:
  `curl https://open.bigmodel.cn/api/paas/v4/chat/completions -H "Authorization: Bearer $BIGMODEL_API_KEY" -d '{"model":"glm-4.7-flash","messages":[...],"max_tokens":65536}'`
- **Auth storage**: `BIGMODEL_API_KEY` or `ZHIPUAI_API_KEY`. Key from the console.
- **Quota-exhausted signal**: undocumented. Expect 429 or a business `code` in the JSON.
- **Platforms + install**: any OS. No install. HTTP only.
- **ToS / automation risk**: Chinese platform real-name rules apply. Account sharing is
  prohibited. Content rules are stricter than Western providers.
- **Gotchas**:
  - Latency from outside China is high and variable. Measure before routing real work here.
  - Some models require an explicit `thinking` parameter to get reasoning tokens.
  - The free model list differs from Z.ai's international list even when names look alike.
- **Sources**: https://docs.bigmodel.cn/cn/guide/start/model-overview ,
  https://docs.bigmodel.cn/cn/guide/models/free/glm-4.7-flash ,
  https://docs.bigmodel.cn/cn/guide/start/pricing

---

## 7. Cloudflare Workers AI

- **Name / URL / repo**: Cloudflare Workers AI, https://developers.cloudflare.com/workers-ai,
  endpoint `https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1`
- **Kind**: free model API
- **Signup tier**: **T1**. Cloudflare account. Email. No card for the Workers Free plan.
- **Free quota** [official, 2026-12-12]:
  - **10,000 Neurons per day**, reset at **00:00 UTC**. Included in both Workers Free and
    Workers Paid; Paid charges $0.011 per 1,000 Neurons above the allocation.
  - Text generation rate limit: **300 requests per minute**, unless the model is
    Paid-plan-only (then 20 RPM on standard billing, 50 RPM if prepaid AI Gateway credits
    are loaded).
  - 10,000 Neurons is about **$0.11 of inference per day**. In tokens that ranges from about
    **130K to 1.5M per day** depending on the model. Examples at an input:output ratio of
    1:1.3: `@cf/ibm-granite/granite-4.0-h-micro` about 1.56M tokens, `@cf/google/gemma-4-26b-a4b-it`
    about 516K, `@cf/openai/gpt-oss-20b` about 429K, `@cf/meta/llama-3.1-8b-instruct-awq`
    about 539K, `@cf/zai-org/glm-4.7-flash` about 435K, `@cf/openai/gpt-oss-120b` about
    191K, `@cf/deepseek-ai/deepseek-v4.1-flash-1017` about 136K but this model requires
    Workers Paid.
  - At the limit the API returns error **code 3040** with the message:
    `You have used up your daily free allocation of 10,000 neurons. Please upgrade to Cloudflare's Workers Paid plan if you would like to continue usage.`
    That is the cleanest exhaustion string in the lane.
- **Free models** [official catalog and pricing, 2026-12-12]: free-plan text models include
  `@cf/google/gemma-4-26b-a4b-it`, `@cf/zai-org/glm-4.7-flash`,
  `@cf/openai/gpt-oss-20b`, `@cf/openai/gpt-oss-120b`,
  `@cf/meta/llama-3.1-8b-instruct-awq`, `@cf/qwen/qwen2.5-coder-32b-instruct`,
  `@cf/meta/llama-4-scout-17b-16e-instruct`, `@cf/mistralai/mistral-small-3.1-24b-instruct`,
  `@cf/ibm-granite/granite-4.0-h-micro`, `@cf/aisingapore/gemma-sea-lion-v4-27b-it`.
  Paid-plan-only: GLM-5.3, DeepSeek V4.1 Flash 1017, Inkling 2 Small.
  Coding-relevant free picks: `glm-4.7-flash`, `gemma-4-26b-a4b-it`, `gpt-oss-120b`.
- **Claude access**: none.
- **Integration surface**: HTTP API with an OpenAI-compatible shim (`/ai/v1/chat/completions`).
  Also a Workers binding (`env.AI.run`), and a REST route
  `/client/v4/accounts/{id}/ai/run/{model}`.
- **Headless invocation**:
  `curl https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT_ID/ai/v1/chat/completions -H "Authorization: Bearer $CF_API_TOKEN" -d '{"model":"@cf/zai-org/glm-4.7-flash",...}'`
- **Auth storage**: two values, `CLOUDFLARE_ACCOUNT_ID` and an API token with Workers AI
  permission (`CLOUDFLARE_API_TOKEN`). Created in the dashboard.
- **Quota-exhausted signal**: error code **3040** and the message above. HTTP status is
  typically 429 in the OpenAI shim. `cf-ray` header helps with support.
- **Platforms + install**: any OS. HTTP only. `wrangler` is optional.
- **ToS / automation risk**: standard Cloudflare self-serve terms. The only real rule is the
  neuron cap. No anti-agent clause.
- **Gotchas**:
  - The free allowance is per account, shared across all scripts and all models.
  - Local development with `wrangler dev` also consumes neurons.
  - Newer frontier models move behind Workers Paid with little notice.
  - Model IDs start with `@cf/`, which some OpenAI clients reject. Quote them in JSON.
- **Sources**: https://developers.cloudflare.com/workers-ai/platform/pricing/ ,
  https://developers.cloudflare.com/workers-ai/platform/limits/ ,
  https://developers.cloudflare.com/workers-ai/platform/errors/ ,
  https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/

---

## 8. AMD Radeon Cloud Token Factory

- **Name / URL / repo**: AMD Radeon Cloud Token Factory, https://developer.amd.com.cn/radeon/tokenfactory,
  docs https://amd-aim.github.io/radeon-cloud-docs/, endpoint
  `https://developer.amd.com.cn/radeon/api/v1`
- **Kind**: free model API
- **Signup tier**: **T2**. AMD developer account on the China site. Phone and identity
  verification are typical. No card is charged. One person, one key, enforced.
- **Free quota** [official docs, last updated 2026-12-12]:
  - Daily cap measured in **points (pts)** per account, reset at **00:00 Beijing time
    (UTC+8)**.
  - Per account: **20 requests per minute** on a 60 second sliding window.
  - Per API key: **30 requests per minute**, **8 concurrent requests**.
  - Per IP: 120 RPM where a trusted client address is available.
  - Long-prompt rule: on `Qwen3.8-Flash-Next` only one request of 128K or more tokens runs
    at a time per key and per account. On `Inkling-2-Mini` the threshold is 64K. A second
    long request gets 429 with `Retry-After: 30`.
  - Non-streaming requests are cut at about 10 minutes. Streams are cut at about 30 minutes.
  - The docs give 10 pts/day as an **example**, not a guarantee. Observed accounts often get
    about 1 pt/day. At the example rate of 0.28 pts per 1M input tokens and 0.56 per 1M
    output for DeepSeek-V4.1-Flash, 1 pt is roughly 2.4M mixed tokens. Real accounts should
    read `GET /v1/usage`.
  - The usage endpoint returns `daily_cost_limit_usd`, `daily_cost_used_usd`,
    `daily_cost_remaining_usd`, `rpm_limit`, and `daily_reset_at`.
- **Free models** [official, 2026-12-06 catalog]: `DeepSeek-V4.1-Flash`,
  `DeepSeek-V4-Flash`, `Qwen3.8-27B`, `Qwen4-35B-A3B`, `Qwen3.8-Flash-Next`,
  `GLM-5.3-Flash`, `MiMo-V2.6-Flash`, `Hy4-flash`, `Inkling-2-Mini`,
  `MiniCPM5-2B`, `MiniCPM-V-4.7-1B`, `MiniCPM-V-4.7-35B-A3B`, `Gemma-4-31B-IT`,
  plus OCR and speech models. Coding-relevant picks: `DeepSeek-V4.1-Flash`,
  `Qwen4-35B-A3B`, `GLM-5.3-Flash`.
- **Claude access**: none. But it **does** expose an Anthropic-compatible `/v1/messages`
  route, so Claude Code can be pointed at it with `ANTHROPIC_BASE_URL`.
- **Integration surface**: HTTP API, OpenAI-compatible and Anthropic-compatible.
- **Headless invocation**:
  `curl https://developer.amd.com.cn/radeon/api/v1/chat/completions -H "Authorization: Bearer $RADEON_API_KEY" -d '{"model":"DeepSeek-V4.1-Flash",...}'`
  Claude Code: `ANTHROPIC_BASE_URL=https://developer.amd.com.cn/radeon/api claude`.
- **Auth storage**: `RADEON_API_KEY`, from the Token Factory console.
- **Quota-exhausted signal**:
  - HTTP 429 with `Retry-After`.
  - Platform admission errors are wrapped in `detail`:
    `{"detail":{"error":{"message":"Model API rate limit exceeded; please retry later","type":"rate_limit_error","code":"token_rate_limit_exceeded"}}}`
    with codes `token_rate_limit_exceeded`, `ip_rate_limit_exceeded`,
    `token_concurrency_rate_limit_exceeded`,
    `large_prompt_concurrency_rate_limit_exceeded`, `model_concurrency_rate_limit_exceeded`,
    `process_concurrency_rate_limit_exceeded`, `global_concurrency_rate_limit_exceeded`.
  - Gateway metering errors are top level, with `code: "rate_limit_exceeded"` and the
    message `Rate limit exceeded: maximum 20 requests per minute for this OneClick user.`
  - Daily cap: same shape with `Daily usage limit exceeded: maximum $N per period for this
    OneClick user.` and `Retry-After` set to the seconds left in the period.
  - Every successful response carries `X-RateLimit-Limit-User-RPM`,
    `X-RateLimit-Remaining-User-RPM`, `X-RateLimit-Reset`,
    `X-RateLimit-Remaining-User-Daily-USD` and friends.
  - On `/v1/messages` the error uses the Anthropic envelope
    `{"type":"error","error":{"type":"rate_limit_error","message":"..."}}`.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: **the strictest in this lane.** The API terms say: one person,
  one API key; holding keys on more than one account for the same person (including email
  aliases with dots or `+` tags) disables keys; sharing, transferring or selling a key is
  banned; automating account creation is banned; reselling is banned, including "exposing
  the API to third parties, directly or behind a proxy, gateway or aggregator"; pooling
  accounts or keys to raise capacity is banned; circumventing quotas is banned. The service
  is "not for production" and has no SLA. A local single-user CLI that the owner runs for
  themselves is a defensible reading. A hosted router that fronts AMD for other people is
  exactly what the terms forbid.
- **Gotchas**:
  - The docs live on a China domain. Latency from outside Asia is real.
  - Model names are case-sensitive and branded (`DeepSeek-V4.1-Flash`, not
    `deepseek-v4.1-flash`).
  - Because limits are enforced at two layers with different error shapes, a client must
    check both `detail.error.code` and top-level `error.code`.
  - `GET /v1/models` is the only source of truth for what is live now.
- **Sources**: https://amd-aim.github.io/radeon-cloud-docs/api/rate-limits/ ,
  https://amd-aim.github.io/radeon-cloud-docs/api/usage/ ,
  https://amd-aim.github.io/radeon-cloud-docs/api/terms/ ,
  https://amd-aim.github.io/radeon-cloud-docs/models/overview/

---

## 9. Cerebras

- **Name / URL / repo**: Cerebras Cloud, https://cloud.cerebras.ai, docs
  https://inference-docs.cerebras.ai
- **Kind**: free model API (trial only)
- **Signup tier**: **T2**. A verified payment method is required before API access turns on,
  even though the credits are free.
- **Free quota** [official, 2026-12-12]: **there is no permanent free tier.** New accounts
  get **$5 in credits** after adding a payment method. Credits expire **30 days** after they
  are granted. Cerebras states this directly in its FAQ: "Cerebras doesn't currently offer a
  no-cost tier that renews automatically or a per-model always-free allowance."
  - Free Trial limits per model: `gpt-oss-120b` 5 RPM, 30K uncached TPM, 90K total TPM,
    1M TPH, 1M TPD. `qwen-3.8-27b` 300 RPM, 150K uncached TPM, 750K total TPM, no hourly or
    daily token cap. `inkling-2-small` 15 RPM, 30K uncached TPM, 1M TPD.
  - Rate limiting uses a token bucket, so capacity refills continuously. Two independent
    buckets are enforced: uncached TPM and total TPM (3x uncached by default).
  - At the limit: HTTP **429**, and the message states whether the uncached or total bucket
    was exceeded.
- **Free models**: every model in the shared catalog is usable on the trial:
  `gpt-oss-120b`, `qwen-3.8-27b`, `inkling-2-small`. `qwen-3.8-27b` at 300 RPM is the
  interesting one for coding.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible.
- **Headless invocation**:
  `OPENAI_API_BASE=https://api.cerebras.ai/v1 aider --model openai/qwen-3.8-27b`
- **Auth storage**: `CEREBRAS_API_KEY`. Keys in the Cloud Console.
- **Quota-exhausted signal**: 429, with `Retry-After` and a body naming the bucket. When the
  trial ends, access stops entirely rather than degrading.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: trial credits are one per customer. Card reuse and multiple
  accounts to farm $5 credits is the obvious abuse path and is not permitted.
- **Gotchas**:
  - Set `max_completion_tokens` low. Cerebras reserves the requested output budget against
    the quota before the request runs, so a large `max_tokens` can trigger a 429 that the
    actual output would never have caused.
  - Cache hits do not count against uncached TPM, so stable prefixes help a lot.
  - 30 days is short. This is a bootstrap provider, not a steady-state one.
- **Sources**: https://inference-docs.cerebras.ai/support/rate-limits ,
  https://www.cerebras.ai/pricing

---

## 10. SambaNova Cloud

- **Name / URL / repo**: SambaNova Cloud, https://cloud.sambanova.ai, docs
  https://docs.sambanova.ai
- **Kind**: free model API
- **Signup tier**: **T1**. Email signup. Free tier applies when no payment method is linked.
- **Free quota** [official, 2026-12-12]:
  - `gpt-oss-120b`: **20 RPM, 20 RPD, 200,000 tokens per day**.
  - `gemma-4-31B-it`: **20 RPM, 20 RPD, 200,000 tokens per day**.
  - Developer tier (card linked): 60 RPM, 12,000 RPD, 20M tokens per day across models.
  - The 20 requests per day cap makes this a "one or two big calls per day" provider, not an
    agent loop provider. 200K tokens/day is decent if packed into few requests.
  - Every response returns `x-ratelimit-limit-requests`,
    `x-ratelimit-remaining-requests`, `x-ratelimit-reset-requests`,
    `x-ratelimit-limit-requests-day`, `x-ratelimit-remaining-requests-day`,
    `x-ratelimit-reset-requests-day`.
- **Free models**: `gpt-oss-120b`, `gemma-4-31B-it`. All SambaCloud models are marked
  Preview, for evaluation only, and can be removed at short notice.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible.
- **Headless invocation**:
  `OPENAI_API_BASE=https://api.sambanova.ai/v1 aider --model openai/gpt-oss-120b`
- **Auth storage**: `SAMBANOVA_API_KEY`.
- **Quota-exhausted signal**: 429 plus the `x-ratelimit-remaining-requests-day` header
  reaching 0. Documented error codes are in the API error page.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: preview/evaluation only. Not for production. Low enforcement
  risk for a personal CLI, but the 20 RPD cap makes abuse pointless.
- **Gotchas**:
  - 20 RPD is per model, so two models give 40 requests.
  - Because RPD is so low, use it for a single large refactor prompt, not for iterative
    tool use.
- **Sources**: https://docs.sambanova.ai/docs/en/models/rate-limits

---

## 11. Together AI

- **Name / URL / repo**: Together AI, https://www.together.ai, docs
  https://docs.together.ai, endpoint `https://api.together.xyz/v1`
- **Kind**: free model API (one free model, otherwise paid)
- **Signup tier**: **T1**. Email or OAuth. Card needed only for paid usage.
- **Free quota** [official pricing page, 2026-12-12]: there is no general free tier listed.
  **[secondary]** Together removed its free tier in July 2025 according to its own support
  article. One model is listed at **Free / Free**: `Prism-ML/Ternary-Bonsai-2-27B`. No
  published request or token cap for that model. Treat it as a promotional free model.
- **Free models**: `Prism-ML/Ternary-Bonsai-2-27B` (the only zero-priced text model on the
  free filter of the models page). Everything else is per-token paid.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible.
- **Headless invocation**:
  `OPENAI_API_BASE=https://api.together.xyz/v1 aider --model openai/Prism-ML/Ternary-Bonsai-2-27B`
- **Auth storage**: `TOGETHER_API_KEY`.
- **Quota-exhausted signal**: undocumented for the free model. 429 or 402 for paid.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: normal terms. A single free promotional model is not an abuse
  surface.
- **Gotchas**:
  - Ternary (1.58-bit) weights behave differently from full-precision models on long
    contexts. Test tool-call reliability before routing.
  - The free model can be withdrawn without notice, as the whole free tier was in 2025.
- **Sources**: https://www.together.ai/pricing , https://www.together.ai/models?price=free ,
  https://support.together.ai/articles/1862638756-changes-to-free-tier-and-billing-july-2025

---

## 12. Alibaba Cloud Model Studio (DashScope)

- **Name / URL / repo**: Alibaba Cloud Model Studio, international console
  https://modelstudio.console.alibabacloud.com, docs
  https://www.alibabacloud.com/help/en/model-studio, endpoint (Singapore)
  `https://dashscope-intl.aliyuncs.com/compatible-mode/v1`
- **Kind**: free model API (per-model trial quota)
- **Signup tier**: **T2**. Alibaba Cloud account with completed account information and
  phone verification. Real-name rules apply. Card not required to get the free quota.
- **Free quota** [official, last updated 2026-12-11]:
  - **Each model has its own independent free quota, typically 1,000,000 tokens**, valid
    for **90 days** from activation, model release, or approval, whichever is later.
  - Only the **Singapore region** has free quotas.
  - Quotas are not transferable between models, and snapshot versions count as separate
    models (for example `qwen-max` and `qwen-max-2026-05-17` each get their own quota).
  - Re-registering does not grant another quota. One quota per person, matched on ID,
    phone, email and association data.
  - "Free Quota Only" mode (off by default) makes the API stop at exhaustion and return
    **HTTP 403** with error code **`AllocationQuota.FreeTierOnly`**. Without it, billing
    silently switches to pay-as-you-go.
  - Quota is visible in the console with a blue bar, and updates at minute granularity.
  - Separate from this: OAuth authentication gets an independent free quota of **2,000 calls
    per day**, which does not show in the API-key quota page.
  - Model eligibility churns hard. Quotas were removed for many models in late 2026,
    including `qwen3-coder-plus`, `qwen3-coder-flash`, `deepseek-v4.1-flash-1017`,
    `deepseek-v4-pro`, `kimi-k3`, `qwen3.7-flash` and `qwen3.7-max`. Check the console for
    the current list before relying on a model.
- **Free models**: whatever the console marks with a remaining quota. Historically the Qwen
  coder family; as of 2026-12-12 the free-quota set is smaller and mostly newer models.
  Coding-relevant candidates to check in the console: current `qwen3.8-*` and `qwen4-*`
  entries that still show a quota bar.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible mode plus the native DashScope shape.
- **Headless invocation**:
  `OPENAI_API_BASE=https://dashscope-intl.aliyuncs.com/compatible-mode/v1 aider --model openai/qwen3.8-max`
- **Auth storage**: `DASHSCOPE_API_KEY`. Key from the Model Studio console.
- **Quota-exhausted signal**: **403 `AllocationQuota.FreeTierOnly`** if Free Quota Only is
  enabled. If it is not enabled, there is no signal: requests keep working and you get
  billed. A load balancer should require the user to enable Free Quota Only, then key off
  the 403.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: anti-multi-account rules are explicit and enforced by identity
  matching. Account rotation is a direct violation.
- **Gotchas**:
  - 90 days starts at activation, so an unused account burns its clock doing nothing.
  - IDE plugins (Cline, CodeBuddy) can burn a 1M quota in one long session because they
    resend full context. The docs warn about this by name.
  - The international and China regions are separate products with separate quotas.
- **Sources**: https://www.alibabacloud.com/help/en/model-studio/new-free-quota ,
  https://www.alibabacloud.com/help/en/model-studio/model-pricing

---

## 13. SiliconFlow (硅基流动)

- **Name / URL / repo**: SiliconFlow, https://siliconflow.cn (international:
  https://siliconflow.com), docs https://docs.siliconflow.cn, endpoint
  `https://api.siliconflow.cn/v1`
- **Kind**: free model API
- **Signup tier**: **T2**. Phone number plus real-name verification (identity document) on
  the China platform.
- **Free quota** [official pricing page and rate-limit docs, 2026-12-12]:
  - Models explicitly priced at 0 are free to call. There is no separate daily token
    allowance published for them.
  - Rate limits are per model and measured in RPM/TPM (or RPD/TPD, RPH, IPM/IPD for other
    modalities). Published ranges: chat models 1,000 to 10,000 RPM and 50K to 5M TPM;
    embeddings 2,000 to 10,000 RPM; rerankers 2,000 RPM.
  - The limit that triggers first wins. There is no published per-account daily pool.
  - Promotional voucher: a 16 CNY voucher for verified users, claimable in the activity
    center, valid 180 days. That is separate from free models.
- **Free models** [official pricing page, 2026-12-12]: the free chat list has shrunk a lot.
  Currently zero-priced: `THUDM/GLM-Z1-9B-0414`, `tencent/Hunyuan-MT-7B` (translation),
  `XingChenAGI/Xing4.1-Preview`, plus free embeddings (`BAAI/bge-m3`,
  `bge-large-en-v1.5`, `bge-large-zh-v1.5`, `bge-reranker-v2-m3`) and OCR.
  Coding-relevant: `GLM-Z1-9B-0414` and `Xing4.1-Preview`. Neither is strong. The Qwen
  coder free models that made SiliconFlow popular are gone.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible.
- **Headless invocation**:
  `OPENAI_API_BASE=https://api.siliconflow.cn/v1 aider --model openai/THUDM/GLM-Z1-9B-0414`
- **Auth storage**: `SILICONFLOW_API_KEY`.
- **Quota-exhausted signal**: HTTP 429 on the model's RPM/TPM. Body is a JSON error with a
  numeric code.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: real-name verification ties one identity to one account.
  Account farming is not viable.
- **Gotchas**:
  - `Pro/` prefixed variants are paid. Do not infer price from model size.
  - Some models are free only for a promotion window.
  - Latency from outside China is high.
- **Sources**: https://siliconflow.cn/pricing ,
  https://docs.siliconflow.cn/docs/userguide/faqs/rate-limit-and-upgradation

---

## 14. ModelScope (魔搭, Alibaba)

- **Name / URL / repo**: ModelScope API-Inference, https://modelscope.cn, docs
  https://modelscope.cn/docs/model-service/API-Inference, endpoint
  `https://api-inference.modelscope.cn/v1`
- **Kind**: free model API
- **Signup tier**: **T2**. ModelScope account bound to an Alibaba Cloud account that has
  completed real-name verification.
- **Free quota** [secondary, 2026-12-10 tracker; official docs page is a JavaScript app and
  did not render for me]: daily "魔粒" (magic credits). 200 per day from daily login, plus 50
  per day for binding an Alibaba Cloud account. Inference consumes roughly 0.5 credits per
  call for light models, 1 for mainstream models, 2 for flagship models. The older rule of
  2,000 calls/day total and 500 calls/day per model is superseded by the credit system.
  Treat the numbers as **[unverified]** until read in the console.
- **Free models** [official model list endpoint, checked 2026-12-12]: the public
  `/v1/models` list includes `deepseek-ai/DeepSeek-V4.1-Flash`, `deepseek-ai/DeepSeek-V4-Pro`,
  `deepseek-ai/DeepSeek-V4-Flash-0731` and many Qwen and GLM entries. Which of these are free
  depends on the credit rules above.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible for chat.
- **Headless invocation**:
  `OPENAI_API_BASE=https://api-inference.modelscope.cn/v1 aider --model openai/deepseek-ai/DeepSeek-V4.1-Flash`
- **Auth storage**: `MODELSCOPE_API_KEY` (a ModelScope SDK token). Chat without a token
  returns `{"error":{"message":"Authentication failed, please make sure that a valid
  ModelScope token is supplied.","request_id":"..."}}` with HTTP 401, which I confirmed
  live.
- **Quota-exhausted signal**: undocumented. Expect an exhausted-credit error or a 429.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: real-name verification. Free shared inference is explicitly for
  experience and development testing, with no SLA.
- **Gotchas**:
  - The daily credit refill makes this a "come back tomorrow" provider, not a pool.
  - The free catalog overlaps with Alibaba Model Studio but is a different quota system.
- **Sources**: https://api-inference.modelscope.cn/v1/models ,
  https://modelscope.cn/docs/model-service/API-Inference/limits ,
  https://www.modelscope.cn/posts/435591

---

## 15. Scaleway Generative APIs

- **Name / URL / repo**: Scaleway Generative APIs, https://www.scaleway.com/en/generative-apis/,
  docs https://www.scaleway.com/en/docs/generative-apis/, endpoint
  `https://api.scaleway.ai/v1`
- **Kind**: free model API (one-time token grant)
- **Signup tier**: **T2**. Scaleway account, and a payment method for verification is
  standard.
- **Free quota** [official FAQ, reviewed 2026-04-13, still live 2026-12-12]:
  - **1,000,000 tokens free per account, one time.** No monthly refresh.
  - Also 60 minutes of audio transcription.
  - After 1M tokens, billing starts per token, applied to the most expensive tokens first,
    minimum billing unit 1,000 tokens.
  - The free tier is applied per project proportionally if you use several projects.
  - Rate limits are organization quotas plus per-project limits, measured in tokens per
    minute. Concurrent request caps are per model. Batch API has no rate limit.
- **Free models**: whatever the Serverless catalog offers, including `qwen3.5-397b-a17b`,
  `mistral-small-3.2-24b-instruct-2506`, `gpt-oss-120b`, `voxtral` audio models,
  `qwen3-embedding-8b`. Check the supported-models page for the live list.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible.
- **Headless invocation**:
  `OPENAI_API_BASE=https://api.scaleway.ai/v1 aider --model openai/qwen3.5-397b-a17b`
- **Auth storage**: `SCW_SECRET_KEY` (an IAM API key secret).
- **Quota-exhausted signal**: 429 for rate limits. For the one-time grant there is no
  distinct error; billing simply starts. A supervisor should track token usage locally.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: one grant per account. No published anti-agent clause.
- **Gotchas**:
  - The 1M grant is a trial, so it is a bootstrap provider only.
  - Models are hosted in Paris. Good latency for Europe, poor for Asia.
  - Automatic prompt caching (50 to 90 percent hit rate) is billed at a discount.
- **Sources**: https://www.scaleway.com/en/docs/generative-apis/faq/ ,
  https://www.scaleway.com/en/pricing/model-as-a-service/#generative-apis

---

## 16. Vercel AI Gateway

- **Name / URL / repo**: Vercel AI Gateway, https://vercel.com/ai-gateway, docs
  https://vercel.com/docs/ai-gateway, endpoint `https://ai-gateway.vercel.sh/v1`
- **Kind**: proxy/router
- **Signup tier**: **T1**. Vercel account. No card for the free tier.
- **Free quota** [official, 2026-12-12]:
  - **$5 of AI Gateway credits per month**, included on the free tier of every Vercel team
    account.
  - Free tier can use only a **subset of models** ("Free Tier eligible models"). The rest
    require purchased credits.
  - Free tier has **lower per-model rate limits** and **BYOK is not available**.
  - The $5 is a credit balance, not a request allowance. At provider list prices that is
    roughly 10M tokens on a cheap model or under 1M on an expensive one.
  - At the limit: 429. Some 429s come from the upstream provider, not the gateway.
  - No rollover is documented.
- **Free models**: the free-tier-eligible subset. Claude and GPT frontier models are in the
  paid catalog only. Check https://vercel.com/ai-gateway/models with the free filter.
- **Claude access**: none free.
- **Integration surface**: HTTP API, OpenAI-compatible. Also first-party docs for Aider,
  Cline, Claude Code, Codex, Cursor, OpenCode, Roo Code, Zed and others.
- **Headless invocation**:
  `OPENAI_API_BASE=https://ai-gateway.vercel.sh/v1 aider --model openai/<model-id>`
- **Auth storage**: `AI_GATEWAY_API_KEY`.
- **Quota-exhausted signal**: 429, plus the credit balance in the dashboard. There is an
  endpoint for credits but no documented per-key remaining-credit field in the response body.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: standard Vercel terms. Free tier is a product trial, not a
  fleet allowance.
- **Gotchas**:
  - Zero markup on tokens, so the $5 buys real list-price inference.
  - Credits expire monthly. Do not hoard.
  - Because the free model subset changes, pin model IDs and re-check monthly.
- **Sources**: https://vercel.com/docs/ai-gateway/pricing ,
  https://vercel.com/docs/ai-gateway/rate-limits

---

## 17. Cohere (trial key)

- **Name / URL / repo**: Cohere, https://cohere.com, docs https://docs.cohere.com, endpoint
  `https://api.cohere.ai/compatibility/v1` (OpenAI-compatible) or native `https://api.cohere.ai/v2`
- **Kind**: free model API (trial key)
- **Signup tier**: **T1**. Email signup. Trial keys are self-serve and free.
- **Free quota** [official, 2026-12-12]:
  - Trial keys: **1,000 API calls per month**, and **20 requests per minute per model** on
    the Chat API.
  - Production and evaluation keys have much higher limits, but evaluation keys are granted
    by Cohere sales.
  - Other endpoints: Embed 2,000 inputs/min, Rerank 10 req/min, Tokenize 100 req/min,
    Audio Transcriptions 20 req/min and 1,000/month.
  - At the limit: 429.
- **Free models** [official rate-limit table]: Command A+, Command A Reasoning,
  Command A Translate, Command A Vision, Command A, Command R+, Command R, Command R7B,
  **North Mini Code**. North Mini Code is the coding-relevant one.
- **Claude access**: none.
- **Integration surface**: HTTP API. OpenAI compatibility at `/compatibility/v1`.
- **Headless invocation**:
  `OPENAI_API_BASE=https://api.cohere.ai/compatibility/v1 aider --model openai/north-mini-code`
- **Auth storage**: `COHERE_API_KEY`.
- **Quota-exhausted signal**: 429, and the monthly cap appears as a 429 rather than a
  distinct error. Track call count locally because the reset is monthly and not exposed in
  headers.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: trial keys are for evaluation. 1,000 calls per month is small
  enough that abuse is self-limiting.
- **Gotchas**:
  - 1,000 calls per month is about 33 per day. Enough for a few focused tasks.
  - Command models are strong at structured output and weak at long agentic loops.
  - The OpenAI compatibility layer does not expose every native feature.
- **Sources**: https://docs.cohere.com/docs/rate-limits

---

## 18. AionLabs

- **Name / URL / repo**: AionLabs, https://www.aionlabs.ai, docs
  https://www.aionlabs.ai/docs, endpoint `https://api.aionlabs.ai/v1`
- **Kind**: free model API
- **Signup tier**: **T2**. Signup plus **payment card verification through Stripe**. The card
  is never charged, but one card activates one free account.
- **Free quota** [official, 2026-12-12]:
  - **15 RPM, 20K TPM, 20,000 tokens per day** on the shared free tier.
  - Until the card is verified, API calls return **`403 permission_error`**.
  - 20K tokens per day is small: about one medium file edit.
- **Free models**: `Aion-2.0` (DeepSeek V3.2 finetune), `Aion-2.5`, `Aion-3.0` (GLM based),
  `Aion-3.0 Mini`, `Aion-3.5` (GLM), `Aion-3.5 Mini`, `Aion-RP 1.0` (Llama 3.1 8B).
  Coding-relevant: `Aion-3.5`.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible.
- **Headless invocation**:
  `OPENAI_API_BASE=https://api.aionlabs.ai/v1 aider --model openai/Aion-3.5`
- **Auth storage**: `AIONLABS_API_KEY`.
- **Quota-exhausted signal**: 429 for rate/token limits; `403 permission_error` before card
  verification.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: one card, one free account, stated explicitly. Card rotation to
  farm accounts is a clear violation.
- **Gotchas**:
  - 20K tokens/day is below the context window of most coding prompts. Use it for small
    isolated edits.
  - The card requirement makes it T2 by the brief's ranking, despite being free.
- **Sources**: https://www.aionlabs.ai/docs/rate-limits/ , https://www.aionlabs.ai/docs/models/

---

## 19. IBM watsonx.ai (Lite)

- **Name / URL / repo**: IBM watsonx.ai, https://www.ibm.com/products/watsonx-ai, endpoint
  region-specific, for example `https://us-south.ml.cloud.ibm.com`
- **Kind**: free model API
- **Signup tier**: **T1**. IBM Cloud account. No card for the Lite plan.
- **Free quota** [official pricing page, 2026-12-12]:
  - **Up to 300,000 tokens per month** on Foundation Models in the free/Lite plan.
  - **2 requests per second**.
  - Paid tiers are per-million-token, and some third-party models are listed at $0.10 per
    million tokens.
  - At the limit: 429, or a plan-limit error. The monthly reset is tied to the billing
    period, not the calendar month.
- **Free models**: IBM Granite family plus third-party models from Meta, Google, DeepSeek
  and Mistral. Which ones are included in the 300K free tokens depends on the plan and
  region; check the model catalog in the console.
- **Claude access**: none.
- **Integration surface**: HTTP API. OpenAI-compatible chat is available through the
  watsonx inference endpoint, but authentication is IAM, not a bearer API key.
- **Headless invocation**:
  exchange an IBM Cloud API key for an IAM token, then
  `POST https://us-south.ml.cloud.ibm.com/ml/v1/text/chat?version=2024-05-31` with
  `Authorization: Bearer $IAM_TOKEN`. Most OpenAI SDKs need a custom token provider.
- **Auth storage**: `WATSONX_APIKEY`, `WATSONX_PROJECT_ID`, `WATSONX_URL`. The IAM token is
  derived and expires hourly.
- **Quota-exhausted signal**: 429, and the monthly token counter in the console. There is no
  simple remaining-quota header.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: standard IBM Cloud terms. Lite plans are for development.
- **Gotchas**:
  - IAM token exchange makes it the most integration-heavy provider here. Many harnesses
    will not work without a small adapter.
  - 300K tokens per month is roughly 3 to 10 agent sessions.
- **Sources**: https://www.ibm.com/products/watsonx-ai/pricing

---

## 20. iFLYTEK Spark (讯飞星火)

- **Name / URL / repo**: iFLYTEK Spark, https://www.xfyun.cn, docs
  https://www.xfyun.cn/doc/spark/HTTP调用文档.html, endpoint
  `https://spark-api-open.xf-yun.com/v1/`
- **Kind**: free model API
- **Signup tier**: **T2**. Chinese phone number and real-name verification.
- **Free quota** [official HTTP docs, 2026-12-12]: the `Lite` model is documented as
  **free to use** ("支持免费使用"). No published RPM or daily cap. Other versions (Pro,
  Pro-128K, Max, Max-32K, 4.0 Ultra) are paid, and the docs mention claiming free quota on
  the product page for those.
- **Free models**: `lite` (8K context, 4K max output) via the classic HTTP interface.
  **[secondary]** the Spark model page also lists `spark-x2.5-1.7b` at 0 CNY per million
  tokens, and `spark-x2.5-4b` as a limited-time free offer. Not coding-grade.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible at `spark-api-open.xf-yun.com/v1`.
- **Headless invocation**:
  `OPENAI_API_BASE=https://spark-api-open.xf-yun.com/v1 aider --model openai/lite`
- **Auth storage**: `SPARK_API_PASSWORD` (called APIPassword in the console).
- **Quota-exhausted signal**: undocumented. Expect an iFLYTEK error code in the JSON body
  rather than an HTTP status.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: Chinese real-name rules. Free tier is a product funnel.
- **Gotchas**:
  - 8K context and 4K output is far below what an agent needs.
  - Different model versions use different APIPasswords, which is unusual and breaks the
    "one key for everything" assumption.
- **Sources**: https://www.xfyun.cn/doc/spark/HTTP调用文档.html ,
  https://spark.xfyun.cn/sparkapi

---

## 21. Volcengine Ark (火山方舟)

- **Name / URL / repo**: Volcengine Ark, https://www.volcengine.com/product/ark, docs
  https://docs.volcengine.com/docs/ark, endpoint `https://ark.cn-beijing.volces.com/api/v3`
- **Kind**: free model API (one-time trial)
- **Signup tier**: **T2**. Mainland account with real-name verification.
- **Free quota** [official, 2026-12-12]:
  - "安心体验模式" (safe trial mode) gives **500,000 tokens** of model inference to new
    users who enable it at first activation.
  - When the allowance is nearly exhausted, the service **pauses automatically** instead of
    billing. That is a clean exhaustion behaviour.
  - The mode must be chosen when the inference service is first activated. It cannot be
    re-enabled after being turned off.
  - It covers inference tokens only. Plugins, knowledge bases and other features bill
    separately.
- **Free models**: most text models except the multimodal embedding and simultaneous
  interpretation models, and two third-party 3D models. The Doubao family and third-party
  models are included.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible.
- **Headless invocation**:
  `OPENAI_API_BASE=https://ark.cn-beijing.volces.com/api/v3 aider --model openai/<endpoint-id>`
  Ark often requires an endpoint ID rather than a model name.
- **Auth storage**: `ARK_API_KEY`.
- **Quota-exhausted signal**: the service pauses. Expect a 4xx with a quota message rather
  than a clean 429. Monitor the console.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: real-name verification. Trial quota is once per identity.
- **Gotchas**:
  - Endpoint IDs, not model IDs, are the common integration trap.
  - 500K tokens is one long session, so treat it as a demo.
- **Sources**: https://docs.volcengine.com/docs/ark/free-tokens-only-mode ,
  https://docs.volcengine.com/docs/ark/activation-management

---

## 22. Tencent Cloud TokenHub

- **Name / URL / repo**: Tencent Cloud TokenHub, https://cloud.tencent.com/product/tokenhub,
  docs https://cloud.tencent.com/document/product/1823
- **Kind**: free model API (one-time trial)
- **Signup tier**: **T2**. Tencent Cloud account with real-name verification.
- **Free quota** [secondary, 2026-12-10 tracker; the official page did not render]: mainland
  new users get **1,000,000 tokens** for language models, valid for one year, from an
  activity that currently lists 2026-12-31 as its end date. **One-time**, not recurring.
  The international site version gives 90 days and may require a $1 pre-authorization.
  The old Hunyuan platform was shut down: no new keys after 2026-06-30, full shutdown
  2026-09-30. Mark **[unverified]** on the exact number.
- **Free models**: Hunyuan models and third-party models available in TokenHub. Check the
  console for the current free pack.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible.
- **Headless invocation**:
  `OPENAI_API_BASE=https://api.lkeap.cloud.tencent.com/v1 aider --model openai/<model>`
  (base URL **[unverified]** for the current TokenHub generation).
- **Auth storage**: `TENCENT_API_KEY` or the SDK secret pair.
- **Quota-exhausted signal**: undocumented. Calls stop when the free pack is exhausted if
  post-paid billing is off.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: real-name rules. One trial per identity.
- **Gotchas**:
  - Turn off post-paid billing or the trial silently becomes a bill.
  - The product was renamed and re-platformed in 2026, so most online guides are stale.
- **Sources**: https://cloud.tencent.com/document/product/1823/130053 ,
  https://cloud.tencent.com/document/product/1823/130058

---

## 23. Hugging Face Inference Providers

- **Name / URL / repo**: Hugging Face Inference Providers, https://huggingface.co/docs/inference-providers,
  endpoint `https://router.huggingface.co/v1`
- **Kind**: proxy/router (with credits)
- **Signup tier**: **T1**. Hugging Face account. Free.
- **Free quota** [official pricing, 2026-12-12]:
  - **Free users get no monthly credits.** They can use Inference Providers only by buying
    credits or upgrading to PRO.
  - **PRO users get $2.00 per month** of credits.
  - Team and Enterprise get $2.00 per seat per month.
  - Credits are shared across Inference Providers, Inference Endpoints, Spaces hardware and
    Jobs.
  - Hugging Face passes provider prices through with no markup.
  - At the limit: 402 or 429 depending on the provider behind the router.
- **Free models**: with no credits, none. With $2 of PRO credits, whatever the router
  exposes, including strong open models from Cerebras, Together, Novita, Hyperbolic,
  Scaleway, OVHcloud and others. The provider list rotates.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible through the router.
- **Headless invocation**:
  `OPENAI_API_BASE=https://router.huggingface.co/v1 aider --model openai/<provider>/<model>`
- **Auth storage**: `HF_TOKEN`.
- **Quota-exhausted signal**: 402 when credits run out, 429 for provider rate limits. The
  router surfaces the upstream error.
- **Platforms + install**: any OS. HTTP only. The `huggingface_hub` Python client is
  optional.
- **ToS / automation risk**: normal terms. Credit farming via multiple free accounts has no
  payoff because free accounts get zero credits.
- **Gotchas**:
  - The removal of free monthly credits is recent and breaks most older guides.
  - $2 per month is about 2 to 10 medium coding calls. This is a top-up, not a pool.
- **Sources**: https://huggingface.co/docs/inference-providers/pricing ,
  https://huggingface.co/docs/inference-providers/index

---

## 24. OVHcloud AI Endpoints

- **Name / URL / repo**: OVHcloud AI Endpoints, https://www.ovhcloud.com/en/public-cloud/ai-endpoints/,
  docs https://docs.ovhcloud.com
- **Kind**: free model API (trial credit)
- **Signup tier**: **T2**. OVHcloud account, payment method for the Public Cloud project.
- **Free quota** [official product page, 2026-12-12]:
  - **US$200 of Public Cloud free trial credit** for a first Public Cloud project, valid
    for **one month**. It applies to Public Cloud services, including AI Endpoints token
    usage.
  - Rate limit: **400 requests per minute per project** in Base mode.
  - Batch mode is 50 percent of the Base price, with its own limits.
  - There is no recurring free inference tier. The playground is free to try.
- **Free models**: more than 20 open-weight models, including LLM, TTS/STT, document and
  image analysis. Check the catalog page for the live list.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible. OVH publishes integration guides for
  OpenCode, Continue, Kilo Code, LiteLLM, Pydantic AI, Docker Agent and others.
- **Headless invocation**:
  `OPENAI_API_BASE=https://oai.endpoints.kepler.ai.cloud.ovh.net/v1 aider --model openai/<model>`
  (base URL **[unverified]** on today's page; confirm in the console).
- **Auth storage**: an OVH AI Endpoints API key.
- **Quota-exhausted signal**: 429 for rate; credit exhaustion turns into billing, so track
  usage.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: trial credit is once per customer. Zero data retention is
  promised, which is a plus for private code.
- **Gotchas**:
  - One month of credit is short.
  - EU hosting is a differentiator for European users.
- **Sources**: https://www.ovhcloud.com/en/public-cloud/ai-endpoints/ ,
  https://www.ovhcloud.com/en/public-cloud/prices/#ai-endpoints

---

## 25. Ollama Cloud

- **Name / URL / repo**: Ollama, https://ollama.com, pricing https://ollama.com/pricing,
  endpoint `https://ollama.com/v1` (OpenAI-compatible) or native `/api/chat`
- **Kind**: free model API (no free tier)
- **Signup tier**: **T1**. Email or OAuth. Free to sign up.
- **Free quota** [official pricing, 2026-12-12]: **no free tokens on cloud.** The "Pay as you
  go" plan is $0 per month with per-token billing, 3 concurrent requests, and no service fee.
  That is "no subscription", not "free inference". Pro ($20/month or $200/year) includes $60
  of usage credits. Max ($100/month) includes $300. Local models on your own hardware remain
  free.
  - Off-peak pricing applies outside 12:00 to 18:00 UTC on weekdays and all day on weekends.
  - Example rates per 1M tokens: `deepseek-v4.1-flash` $0.30 input / $1.20 output ($0.15 /
    $0.60 off-peak), `glm-5.3-flash` $0.15 / $0.50, `gpt-oss:120b` $0.15 / $0.60,
    `qwen`-class and `kimi-k2.7-code` $0.95 / $4.00.
  - At the limit: 402 or 429 when the balance is empty.
- **Free models**: none on cloud. Locally, any model you can run.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible for cloud, plus the native Ollama API.
  The `ollama` CLI drives local models only.
- **Headless invocation**:
  `OPENAI_API_BASE=https://ollama.com/v1 aider --model openai/deepseek-v4.1-flash`
- **Auth storage**: `OLLAMA_API_KEY` for cloud. Local needs no key.
- **Quota-exhausted signal**: 402/429 on an empty balance.
- **Platforms + install**: macOS, Linux, Windows. `curl -fsSL https://ollama.com/install.sh | sh`
  or the desktop app.
- **ToS / automation risk**: normal terms. No free quota, so no abuse surface.
- **Gotchas**:
  - Many 2025 guides still claim a free cloud tier. It was removed; the pricing transition
    happened around 2026-08-31 and cloud became paid on 2026-11-09.
  - Local Ollama is still the best zero-cost option for a machine with enough RAM, and it is
    outside this lane's API scope.
- **Sources**: https://ollama.com/pricing , https://ollama.com/blog/transparent-pricing

---

## 26. Mistral La Plateforme (tombstone)

- **Name / URL / repo**: Mistral AI, https://mistral.ai, docs https://docs.mistral.ai,
  endpoint `https://api.mistral.ai/v1`
- **Kind**: free model API (none)
- **Signup tier**: **T1** to sign up, **T2** for usable API access.
- **Free quota** [official, 2026-12-12]: **none.** The docs state: "Free mode includes a
  monthly allowance for trying Vibe and Studio, but no API usage." Model requests with a
  free-tier key fail with **HTTP 402, code 2314**. Access requires prepaid pay-as-you-go
  credits or a Pro/Team plan.
  - At the limit: 402 with code 2314.
- **Free models**: none on the API. The "Experiment" plan that older guides describe no
  longer grants API calls.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible.
- **Headless invocation**: would be `OPENAI_API_BASE=https://api.mistral.ai/v1`, but calls
  return 402 on a free account.
- **Auth storage**: `MISTRAL_API_KEY`.
- **Quota-exhausted signal**: **402 with error code 2314**. This is the clearest "free API is
  gone" signal in the lane.
- **Platforms + install**: any OS. HTTP only. `mistral-vibe` CLI exists but needs a plan.
- **ToS / automation risk**: not applicable, since there is no free API.
- **Gotchas**:
  - A free Mistral account still works for the web chat and for Vibe/Studio trial usage.
  - Do not route to Mistral expecting free coding. Remove it from any provider list written
    before late 2026.
- **Sources**: https://docs.mistral.ai/admin/billing-usage/limits ,
  https://docs.mistral.ai/resources/error-glossary

---

## 27. GitHub Models (tombstone)

- **Name / URL / repo**: GitHub Models, https://docs.github.com/en/github-models
- **Kind**: free model API (retired)
- **Signup tier**: n/a.
- **Free quota** [official, 2026-12-12]: **retired.** "As of July 30, 2026, GitHub Models has
  been fully retired. The playground, model catalog, inference API, and bring your own key
  (BYOK) are no longer available to any customer." GitHub points users to Azure AI Foundry
  and GitHub Copilot.
- **Free models**: none.
- **Claude access**: none. GitHub Models was always a separate service from Copilot. Copilot
  model access is lane 02 and lane 03.
- **Integration surface**: none. The endpoint is gone.
- **Headless invocation**: none.
- **Auth storage**: n/a.
- **Quota-exhausted signal**: every request fails, effectively 404/401.
- **Platforms + install**: n/a.
- **ToS / automation risk**: n/a.
- **Gotchas**:
  - Most free-API lists still include GitHub Models with 150 requests/day. That is dead.
  - Copilot Free still exists, but it is a product surface, not an API key.
- **Sources**: https://docs.github.com/en/github-models/use-github-models/prototyping-with-ai-models

---

## 28. Chutes

- **Name / URL / repo**: Chutes, https://chutes.ai, pricing https://chutes.ai/pricing
- **Kind**: free model API (no free tier)
- **Signup tier**: **T1** to sign up, **T2** to use (prepaid credits).
- **Free quota** [official, 2026-12-12]: **none.** The pricing page is a prepaid credit
  model: "Add prepaid credits and pay the selected model's rate as you make requests." There
  is no free allowance described, and the old Chutes free monthly credits are gone from the
  page.
- **Free models**: none free. The catalog includes DeepSeek, Qwen, GLM, Kimi, MiniMax and
  others at per-token rates.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible.
- **Headless invocation**:
  `OPENAI_API_BASE=https://llm.chutes.ai/v1 aider --model openai/<model>`
- **Auth storage**: `CHUTES_API_KEY`.
- **Quota-exhausted signal**: 402 on empty balance, 429 on rate.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: normal terms.
- **Gotchas**:
  - Chutes was a popular free option in 2025. Budget for it as paid now.
  - It also sells GPU compute, so pricing pages mix two products. Do not read "starting at"
    GPU prices as inference prices.
- **Sources**: https://chutes.ai/pricing

---

## 29. Novita AI

- **Name / URL / repo**: Novita AI, https://novita.ai, pricing https://novita.ai/pricing
- **Kind**: free model API (no free tier)
- **Signup tier**: **T1** to sign up, **T2** to use.
- **Free quota** [official pricing page, 2026-12-12]: **no free tier is described.** The page
  is a per-million-token price list for DeepSeek V4/V4.1, GLM 5.x/4.7, Kimi K2.6/K3, Qwen
  3.8/4, MiniMax and others. No signup credit and no free model row appeared.
- **Free models**: none found.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible.
- **Headless invocation**:
  `OPENAI_API_BASE=https://api.novita.ai/v3/openai aider --model openai/<model>`
- **Auth storage**: `NOVITA_API_KEY`.
- **Quota-exhausted signal**: 402/429.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: normal terms.
- **Gotchas**:
  - Novita sometimes runs signup-credit promotions. Check the dashboard, not the price page.
  - It is a useful paid fallback because it carries the newest Chinese open models quickly.
- **Sources**: https://novita.ai/pricing

---

## 30. Fireworks AI

- **Name / URL / repo**: Fireworks AI, https://fireworks.ai, pricing
  https://fireworks.ai/pricing
- **Kind**: free model API (credits only, none current)
- **Signup tier**: **T2**. Card or prepaid credits.
- **Free quota** [official pricing page, 2026-12-12]: **no free inference tier.** Usage draws
  down prepaid credits. The only free offer visible is a **training** promotion: "Free
  through January 7" for training Inkling 2 Small and GLM-5.3-Flash. That is fine-tuning
  compute, not inference.
  - The AMD AI Developer Program historically gave a **$50 Fireworks credit** as a
    one-time perk (redemption code valid 90 days). That is a promotion, not a tier.
- **Free models**: none currently free. Serverless prices start at $0.05 per 1M input
  tokens.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible.
- **Headless invocation**:
  `OPENAI_API_BASE=https://api.fireworks.ai/inference/v1 aider --model openai/accounts/fireworks/models/<model>`
- **Auth storage**: `FIREWORKS_API_KEY`.
- **Quota-exhausted signal**: 402 on empty credits, 429 on rate.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: normal terms.
- **Gotchas**:
  - Promotions reset quarterly. Re-check before writing it off.
  - Fireworks model IDs include an `accounts/fireworks/models/` path, which breaks naive
    model-name parsing.
- **Sources**: https://fireworks.ai/pricing , https://developer.amd.com/ai-developer-program/

---

## 31. Hyperbolic

- **Name / URL / repo**: Hyperbolic, https://hyperbolic.ai, docs https://docs.hyperbolic.xyz,
  endpoint `https://api.hyperbolic.xyz/v1`
- **Kind**: free model API (no free tier)
- **Signup tier**: **T2**. Account plus credit purchase for inference.
- **Free quota** [official docs, 2026-12-12]: **none.** The inference docs say you "pay per
  token from your credit balance". No free allowance, no signup credit and no free model
  list appeared.
- **Free models**: none free. The catalog is open-weight text and vision models.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible.
- **Headless invocation**:
  `OPENAI_API_BASE=https://api.hyperbolic.xyz/v1 aider --model openai/<model>`
- **Auth storage**: `HYPERBOLIC_API_KEY`.
- **Quota-exhausted signal**: 402/429.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: normal terms.
- **Gotchas**:
  - Hyperbolic is now mainly a GPU cloud. Inference is a side product and its model list is
    narrower than in 2025.
  - Small trial credits appear and vanish. Verify in the dashboard.
- **Sources**: https://docs.hyperbolic.xyz/docs/getting-started ,
  https://hyperbolic.ai/docs/inference/overview

---

## 32. Nebius Token Factory

- **Name / URL / repo**: Nebius Token Factory, https://tokenfactory.nebius.com, docs
  https://docs.tokenfactory.nebius.com, endpoint `https://api.tokenfactory.nebius.com/v1/`
- **Kind**: free model API (no free tier found)
- **Signup tier**: **T1**. Google or GitHub login. Card for paid usage.
- **Free quota** [official quickstart, 2026-12-12]: **no free allowance is documented.** The
  pages describe per-token billing only. Nebius has run signup-credit promotions in the
  past. Mark **[unverified]** for any current credit.
- **Free models**: none confirmed free. The catalog includes DeepSeek R1/V3/V4, Qwen, Llama,
  gpt-oss and others.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible. Fine-tuning is also offered.
- **Headless invocation**:
  `OPENAI_API_BASE=https://api.tokenfactory.nebius.com/v1/ aider --model openai/<model>`
- **Auth storage**: `NEBIUS_API_KEY`.
- **Quota-exhausted signal**: 402/429.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: normal terms.
- **Gotchas**:
  - Login is Google or GitHub only, no email and password.
  - Model IDs are Hugging Face style, for example `deepseek-ai/DeepSeek-R1-0528`.
- **Sources**: https://docs.tokenfactory.nebius.com/ , https://docs.nebius.com/studio/inference/pricing

---

## 33. Kluster.ai

- **Name / URL / repo**: Kluster.ai, https://www.kluster.ai
- **Kind**: free model API (unreachable)
- **Signup tier**: **T2** historically (card for the free credits).
- **Free quota** [unverified, 2026-12-12]: **could not verify.** `kluster.ai` redirected and
  the host did not respond to my requests on 2026-12-12 (`docs.kluster.ai` 301 to
  `www.kluster.ai`, then connection failure). Older records describe $50 of free credits.
  Treat the service as unavailable until it responds.
- **Free models**: unknown.
- **Claude access**: none known.
- **Integration surface**: HTTP API, OpenAI-compatible (historical).
- **Headless invocation**: `OPENAI_API_BASE=https://api.kluster.ai/v1` (historical,
  unverified).
- **Auth storage**: `KLUSTER_API_KEY` (historical).
- **Quota-exhausted signal**: unknown.
- **Platforms + install**: n/a.
- **ToS / automation risk**: n/a.
- **Gotchas**:
  - Do not ship a provider entry for a host that does not resolve. Put it behind a feature
    flag and probe before enabling.
- **Sources**: https://www.kluster.ai (no response), https://docs.kluster.ai (redirect only)

---

## 34. iFlow (心流)

- **Name / URL / repo**: iFlow, https://iflow.cn
- **Kind**: free model API (dead)
- **Signup tier**: n/a.
- **Free quota** [secondary, 2026-12-10 tracker; site checked 2026-12-12]: **service ended.**
  The free LLM API and hosted model library shut down on **2026-04-17**, after a
  **2026-03-20** shutdown notice. Today `iflow.cn` is only a consumer chat assistant, with no
  API product or developer console visible.
- **Free models**: none.
- **Claude access**: none.
- **Integration surface**: none. The iFlow CLI still exists but must be pointed at another
  provider's compatible API.
- **Headless invocation**: none.
- **Auth storage**: n/a.
- **Quota-exhausted signal**: requests fail; the service is gone.
- **Platforms + install**: n/a.
- **ToS / automation risk**: n/a.
- **Gotchas**:
  - iFlow appears in many 2025 free-model lists with a "free API" claim. It is dead.
  - Lane 02 covers the CLI separately.
- **Sources**: https://iflow.cn , https://vibex.iflow.cn/t/topic/4819 ,
  https://vibex.iflow.cn/t/topic/5753

---

## 35. Moonshot AI (Kimi open platform)

- **Name / URL / repo**: Moonshot AI, https://platform.moonshot.ai, endpoint
  `https://api.moonshot.ai/v1`
- **Kind**: free model API (no free tier)
- **Signup tier**: **T2** in practice (phone and identity verification on the China
  platform, card for international billing).
- **Free quota** [official pricing page, 2026-12-12]: **no free inference.** The pricing page
  lists per-token rates for Kimi K2.6, K2.7 Code, K3, K3.1 Pro and Highspeed variants. The
  only "free" items are file content extraction and file storage, which are "temporarily
  free".
  - Occasional signup coupons exist. None was visible today.
- **Free models**: none free. Coding-relevant paid models: Kimi K2.7 Code, K3, K3.1 Pro.
- **Claude access**: none. Kimi sells a paid Anthropic-compatible coding plan (lane 05).
- **Integration surface**: HTTP API, OpenAI-compatible. Anthropic-compatible endpoint exists
  for the coding plan.
- **Headless invocation**:
  `OPENAI_API_BASE=https://api.moonshot.ai/v1 aider --model openai/kimi-k2.7-code`
- **Auth storage**: `MOONSHOT_API_KEY`.
- **Quota-exhausted signal**: 402/429.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: normal terms.
- **Gotchas**:
  - Kimi is a strong coding model but not a free one. Do not plan capacity around it.
  - The China (`platform.moonshot.cn`) and international (`platform.moonshot.ai`) platforms
    are separate.
- **Sources**: https://platform.moonshot.ai/docs/pricing/chat

---

## 36. Index-Translate (Bilibili), zero-key

- **Name / URL / repo**: Index-Translate, https://github.com/bilibili/Index-Translate,
  endpoint `https://index-translate.bilibili.com/v1`
- **Kind**: free model API
- **Signup tier**: **T0**. No account, no email, no key. The official docs say the examples
  need no real key, and any placeholder string works if a client insists.
- **Free quota** [official README, 2026-12-12]: a free public API for
  `Index-Translate-35B-A3B`. **No published limit.** The README and the tracker mention
  roughly 30 RPM as an observed guideline, not a guarantee. I made one live call on
  2026-12-12 and got HTTP 200 with a correct translation in under 2 seconds.
- **Free models**: `Index-Translate-35B-A3B` (default), plus image translation variants
  (`2B`, `9B`) and audio models in the family. **Translation only.** It is not a general
  chat or coding model, so its use for freecode is narrow: localizing docs, commit messages
  and UI strings as a sub-step.
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible Chat Completions and Responses.
- **Headless invocation**:
  `curl https://index-translate.bilibili.com/v1/chat/completions -H "Content-Type: application/json" -H "Authorization: Bearer index" -d '{"model":"Index-Translate-35B-A3B","messages":[{"role":"user","content":"Translate to Chinese: hello world"}]}'`
  Verified live: returns `你好，世界` with `system_fingerprint: vllm-0.23.0-tp2-...`.
- **Auth storage**: none. Any placeholder string.
- **Quota-exhausted signal**: undocumented. Expect 429.
- **Platforms + install**: any OS. HTTP only. The repo also ships a Python client.
- **ToS / automation risk**: public free endpoint with no published terms against automated
  use, but also no promise of availability. Do not build a dependency on it.
- **Gotchas**:
  - Long inputs are reported to loop, truncate or stop early (GitHub issue 20).
  - Browser extensions can hit CORS or WAF. The repo provides a local bridge on
    `http://127.0.0.1:8080/v1`.
  - Because it is translation-specialized, it will refuse or mangle general coding prompts.
- **Sources**: https://github.com/bilibili/Index-Translate ,
  https://index-translate.bilibili.com/v1/chat/completions (live call)

---

## 37. SK Telecom A.X 4.0 guest API, zero-key

- **Name / URL / repo**: SKT A.X 4.0, https://github.com/SKT-AI/A.X-4.0, endpoint
  `https://guest-api.sktax.chat/v1`
- **Kind**: free model API
- **Signup tier**: **T0** on paper. SKT publishes a **public anonymous key in the official
  README**: `sktax-XyeKFrq67ZjS4EpsDlrHHXV8it`, model `ax4`.
- **Free quota** [official README, 2026-12-12]: "A.X 4.0 APIs are FREE now! We provide public
  key for anonymous users." **No rate limit or quota is published.**
  - **Live status: could not reach.** `guest-api.sktax.chat` did not resolve from my network
    on 2026-12-12 (`Could not resolve host`). It may be geo-restricted to Korea, or retired.
    Mark **[unverified]** and probe before enabling.
- **Free models**: `ax4` (A.X 4.0, Qwen2.5-based 7B/72B family, tuned for Korean and English).
- **Claude access**: none.
- **Integration surface**: HTTP API, OpenAI-compatible. The README shows both curl and the
  OpenAI Python client.
- **Headless invocation**:
  `curl https://guest-api.sktax.chat/v1/chat/completions -H "Authorization: Bearer sktax-XyeKFrq67ZjS4EpsDlrHHXV8it" -d '{"model":"ax4","messages":[...]}'`
- **Auth storage**: the public key above. No account.
- **Quota-exhausted signal**: unknown.
- **Platforms + install**: any OS. HTTP only.
- **ToS / automation risk**: a public guest key implies open use, but also no guarantees. It
  is a Korean telecom research demo. Do not send private code.
- **Gotchas**:
  - The key is in a public README, so it is shared by everyone and can be revoked at any
    time.
  - Model quality is below the other free options here.
  - DNS failure today is the main fact.
- **Sources**: https://github.com/SKT-AI/A.X-4.0/blob/main/apis/README.md

---

## Cross-cutting findings

### 1. The free-model landscape consolidated in 2026, it did not expand

Five entries in this lane died or closed their free API within months of each other:
GitHub Models (retired 2026-07-30), Mistral free API (402 code 2314), Ollama Cloud free
tokens (paid since 2026-11-09), iFlow API (closed 2026-04-17), and the old Cerebras
permanent free tier (now a $5/30-day trial behind a card). Chutes, Novita, Fireworks,
Hyperbolic and Nebius no longer advertise free inference.

What replaced them: free Flash-tier models from Chinese labs (GLM-4.7-Flash,
GLM-4.5-Flash), Gemma 4 free on Google's API, and a long tail of trial credits.

Practical rule for freecode: build the provider list as **data with an expiry date**, refresh
monthly, and never hardcode a model ID in the routing logic.

### 2. Request caps and token caps bind differently, and coding agents hit the token cap first

A coding agent turn is not a chat turn. Typical shapes:

- Small edit: 5K to 20K input tokens, 1K to 5K output.
- Multi-file refactor: 50K to 200K input.
- Full-repo context with a 200K window: 200K input per turn.

So:

| Provider | Daily requests | Daily tokens | What a coder actually gets |
|---|---|---|---|
| OpenRouter free (50/day) | 50 | uncapped | 50 large turns, or 5 refactors |
| OpenRouter free (1000/day) | 1000 | uncapped | effectively token-bound |
| Groq free | 1000 per model | 200K | about 10 to 20 turns |
| SambaNova free | 20 per model | 200K | 1 large call, or 20 tiny ones |
| NVIDIA NIM free | no daily cap published (40 RPM) | not published | many small turns, the best request budget |
| Cloudflare free | no daily cap (300 RPM) | about 130K to 1.5M | 1 to 3 real sessions |
| Cohere trial | 1,000 per month | not published | about 33 turns per day |
| Z.ai / BigModel Flash | not published | not published | unknown, probe |
| Gemini free | per project | per project | model dependent |
| Alibaba free | n/a | 1M per model | one long session per model |
| AMD Token Factory | no daily cap (20 RPM) | pts per day | 1 to 2M tokens if the account is generous |

Consequence: the scheduler should track both counters, and should estimate prompt size
before dispatch. A provider that looks huge in requests can fail on the first large prompt
(Groq's 8K TPM is the sharpest example).

### 3. Quota-exhausted signals, consolidated

| Provider | Status | Body or header to match |
|---|---|---|
| OpenRouter | 429 | `"code":429,"message":"Rate limit exceeded"`; `X-RateLimit-Remaining`; mid-stream `finish_reason:"error"` |
| Google | 429 | `RESOURCE_EXHAUSTED`, `Quota exceeded for quota metric` |
| Groq | 429 | `x-ratelimit-remaining-tokens: 0`; `retry-after` |
| NVIDIA | 429 | no body contract published |
| Z.ai / BigModel | unknown | numeric business `code` in JSON |
| Cloudflare | 429 or 3040 | `You have used up your daily free allocation of 10,000 neurons.` |
| AMD | 429 | `detail.error.code` or top-level `error.code`; `Retry-After` |
| Cerebras | 429 | message names uncached vs total bucket |
| SambaNova | 429 | `x-ratelimit-remaining-requests-day: 0` |
| Together | unknown | 429/402 |
| Alibaba | 403 | `AllocationQuota.FreeTierOnly` |
| SiliconFlow | 429 | JSON error code |
| ModelScope | unknown | 401 for auth; exhaustion undocumented |
| Scaleway | 429 | rate only; credit exhaustion is silent |
| Vercel | 429 | may be upstream |
| Cohere | 429 | monthly cap also 429 |
| AionLabs | 403 / 429 | `permission_error` before card verify |
| IBM | 429 | plan-limit error |
| iFLYTEK | 101xx? | error code in JSON body (not HTTP status) |
| Volcengine | 4xx | service pauses |
| Tencent | unknown | calls stop when pack empty |
| Hugging Face | 402/429 | router surfaces upstream error |
| Mistral | **402** | `code 2314` (free API gone) |

Three lessons for lane 09 and for freecode's detector:

1. Match on body codes, not only HTTP status. Alibaba uses 403, Mistral uses 402, Cloudflare
   uses a 3040 code, AMD nests the real code under `detail.error`.
2. Watch for mid-stream exhaustion. OpenRouter documents it. Others likely do it too.
3. Prefer a reporting endpoint when one exists: OpenRouter `GET /key`, AMD `GET /usage`.
   Every other provider forces local accounting.

### 4. ToS risk ranking for a load balancer

Highest risk, because the terms name the exact pattern a router uses:

- **AMD Token Factory**: bans proxies, gateways, aggregators, pooling keys, multi-account,
  and automated account creation. A local personal CLI is defensible; a hosted pool is not.
- **Alibaba Model Studio**: one free quota per identity, matched across ID, phone and email.
  Re-registration does not help and is treated as abuse.
- **AionLabs**: one card, one free account, stated.
- **OpenRouter**: states that extra accounts and keys do not change limits, so rotation has
  no upside and some downside.
- **Google**: per-project limits plus an explicit anti-circumvention clause.
- **NVIDIA / SambaNova / Cerebras**: trial and evaluation only, not production.

Lower risk: Cloudflare, Groq, Cohere, Scaleway, Vercel, IBM, Hugging Face. These have plain
self-serve terms and a quota that simply stops.

For freecode specifically: a **single-user local CLI** that uses the user's own keys is the
safe design. A **shared gateway that resells or pools** free quotas is the design that
several of these terms forbid. This should shape the product, not just the documentation.

### 5. Best free coding stack available today, in order

Ranked for coding quality per free unit, based on the stated model capability and the quota
shape (sentiment is lane 10's job):

1. **Z.ai GLM-4.7-Flash** and **BigModel glm-4.7-flash**. 200K context, 128K output, agentic
   coding tuning, free, no published cap. The best free coding model in the lane. Risk:
   undisclosed throttling.
2. **Google Gemini 4 Hydrogen / 3.8 Flash free tier**. Strong models, but the quota is
   per-project and unpublished. Good for a few high-value turns per day.
3. **NVIDIA NIM**: `deepseek-v4.1-flash`, `glm-5.3`, `kimi-k3`, `minimax-m3.1-flash` at 40
   RPM, no published daily cap. The best request budget, and strong models.
4. **OpenRouter free models** (`nemotron-3-ultra`, `muse-ember-1.1`, `flint-v1.1`). Best
   breadth and the cleanest quota API. 50/day is the constraint.
5. **AMD Token Factory** (`DeepSeek-V4.1-Flash`, `Qwen4-35B-A3B`, `GLM-5.3-Flash`). Strong
   models, good protocol coverage (OpenAI plus Anthropic), but strict ToS and a China
   endpoint.
6. **Groq** (`gpt-oss-120b`). Fastest loop, 200K tokens/day.
7. **Cloudflare** (`glm-4.7-flash`, `gemma-4-26b`, `gpt-oss-120b`). One clean daily budget,
   good error string.
8. **Cerebras** (`qwen-3.8-27b` at 300 RPM). Excellent for 30 days, then gone.
9. **Cohere** (`north-mini-code`, Command A). 1,000 calls/month, good for structured work.
10. **SambaNova** (`gpt-oss-120b`). 20 requests/day, use for one big call.
11. **Scaleway / Alibaba / Volcengine / Vercel / IBM**. One-time or monthly credits, useful
    for bursts.
12. **SiliconFlow / ModelScope / iFLYTEK**. Weak or small free models; keep as last resort.

### 6. Integration notes for freecode

- 34 of the 37 entries use the OpenAI-compatible shape. One adds an Anthropic-compatible
  route (AMD). One needs no key (Index-Translate). One needs IAM token exchange (IBM). This
  means a single OpenAI-shaped adapter covers almost the whole lane, plus one Anthropic
  adapter, plus two special cases.
- Auth is always an environment variable plus an HTTP header. There is no OAuth dance except
  IBM (IAM token exchange). That is a large advantage over lane 02 CLI agents.
- None of these providers ships an ACP server or a CLI. They are HTTP-only by nature. The
  "integration surface" for every entry is the same, so freecode's value here is routing,
  quota accounting and failover, not process supervision.
- Model IDs are not stable across providers. `deepseek-v4.1-flash` exists on NVIDIA, AMD,
  DeepInfra-style hosts and ModelScope with different casing and prefixes. Keep a mapping
  table keyed by (provider, model_id).
- The cleanest pre-flight checks are OpenRouter `/key` and AMD `/usage`. Everything else
  requires local counters, so the CLI should persist per-provider usage between runs.

---

## Summary table

| # | Provider | Tier | Free quota | Free coding models | Claude? | Surface |
|---|---|---|---|---|---|---|
| 1 | OpenRouter | T1 | 20 RPM; 50 RPD, or 1,000 RPD after about $10 lifetime | nemotron-3-ultra, muse-ember-1.1, flint-v1.1, gemma-4 | No | HTTP OpenAI |
| 2 | Google AI Studio | T1 | Per project, unpublished; 429 RESOURCE_EXHAUSTED | gemini-4-hydrogen, gemini-3.8-flash, gemma-4 | No | HTTP OpenAI + native |
| 3 | Groq | T1 | 30 RPM, 1K RPD, 8K TPM, 200K TPD | gpt-oss-120b, gpt-oss-20b, qwen3.8-27b | No | HTTP OpenAI |
| 4 | NVIDIA NIM | T1 | 40 RPM, no published daily cap | deepseek-v4.1-flash, glm-5.3, kimi-k3, minimax-m3.1-flash | No | HTTP OpenAI |
| 5 | Z.ai | T1 | Free models, no published limits | glm-4.7-flash, glm-4.5-flash | No (paid plan) | HTTP OpenAI |
| 6 | Zhipu BigModel | T2 | Free models, no published limits | glm-4.7-flash, glm-4.5-flash | No | HTTP OpenAI |
| 7 | Cloudflare Workers AI | T1 | 10K neurons/day = about $0.11; 300 RPM | glm-4.7-flash, gemma-4-26b, gpt-oss-120b | No | HTTP OpenAI + binding |
| 8 | AMD Token Factory | T2 | 20 RPM/account, 30 RPM/key, 8 concurrent, daily pts | DeepSeek-V4.1-Flash, Qwen4-35B-A3B, GLM-5.3-Flash | No (Anthropic route) | HTTP OpenAI + Anthropic |
| 9 | Cerebras | T2 | $5 trial, 30 days | qwen-3.8-27b (300 RPM), gpt-oss-120b, inkling-2-small | No | HTTP OpenAI |
| 10 | SambaNova | T1 | 20 RPM, 20 RPD, 200K TPD | gpt-oss-120b, gemma-4-31B-it | No | HTTP OpenAI |
| 11 | Together AI | T1 | One free model, no cap published | Ternary-Bonsai-2-27B | No | HTTP OpenAI |
| 12 | Alibaba Model Studio | T2 | 1M tokens per model, 90 days; 403 FreeTierOnly | current qwen3.8 / qwen4 entries | No | HTTP OpenAI |
| 13 | SiliconFlow | T2 | Zero-priced models; per-model RPM/TPM | GLM-Z1-9B, Xing4.1-Preview | No | HTTP OpenAI |
| 14 | ModelScope | T2 | Daily credits (about 200 calls), unverified | DeepSeek V4.1 Flash, V4 Pro | No | HTTP OpenAI |
| 15 | Scaleway | T2 | 1M tokens once per account | qwen3.5-397b, gpt-oss-120b | No | HTTP OpenAI |
| 16 | Vercel AI Gateway | T1 | $5 per month, free-tier model subset | subset, check filter | No | HTTP OpenAI |
| 17 | Cohere | T1 | 20 RPM, 1,000 calls/month | North Mini Code, Command A | No | HTTP OpenAI |
| 18 | AionLabs | T2 | 15 RPM, 20K TPM, 20K TPD, card verify | Aion-3.5 | No | HTTP OpenAI |
| 19 | IBM watsonx.ai | T1 | 300K tokens/month, 2 RPS | Granite and third-party | No | HTTP + IAM |
| 20 | iFLYTEK Spark | T2 | Spark Lite free, no cap published | none coding-grade | No | HTTP OpenAI |
| 21 | Volcengine Ark | T2 | 500K tokens once, auto-pause | Doubao family | No | HTTP OpenAI |
| 22 | Tencent TokenHub | T2 | 1M tokens once, 1 year (unverified) | Hunyuan, third-party | No | HTTP OpenAI |
| 23 | Hugging Face | T1 | No credits free; PRO $2/month | whatever the router offers | No | HTTP OpenAI |
| 24 | OVHcloud AI Endpoints | T2 | $200 trial credit, 1 month, 400 RPM | 20+ open models | No | HTTP OpenAI |
| 25 | Ollama Cloud | T1 | None, pay per token | none free | No | HTTP OpenAI + native |
| 26 | Mistral | T2 | None, 402 code 2314 | none | No | HTTP OpenAI |
| 27 | GitHub Models | n/a | Retired 2026-07-30 | none | No | none |
| 28 | Chutes | T2 | None, prepaid | none free | No | HTTP OpenAI |
| 29 | Novita AI | T2 | None found | none free | No | HTTP OpenAI |
| 30 | Fireworks | T2 | None; training promo only | none free | No | HTTP OpenAI |
| 31 | Hyperbolic | T2 | None | none free | No | HTTP OpenAI |
| 32 | Nebius Token Factory | T1 | None documented | none confirmed | No | HTTP OpenAI |
| 33 | Kluster.ai | T2 | Unreachable 2026-12-12 | unknown | No | HTTP (unverified) |
| 34 | iFlow | n/a | Dead 2026-04-17 | none | No | none |
| 35 | Moonshot | T2 | None | none free (Kimi paid) | No (paid plan) | HTTP OpenAI |
| 36 | Index-Translate | T0 | Free, no key, about 30 RPM observed | translation-only | No | HTTP OpenAI |
| 37 | SKT A.X guest | T0 | Public key, no quota published; DNS failed | ax4 (translation-leaning) | No | HTTP OpenAI |

Counts: 37 entries. 18 have a recurring free allowance (2 of them are T0 or effectively
keyless). 6 are one-time or time-limited grants. 9 are paid-only. 2 are dead. 2 were
unreachable. 0 give free Claude.

---

## Leads not chased

Verified as existing but not fully checked, or not time-boxed into this lane:

- **Baidu Qianfan**: historically free ERNIE Speed and Lite quotas. The docs page would not
  render for me. Check `cloud.baidu.com/doc/qianfan` for the current free model list.
- **MiniMax open platform**: pricing shows paid text and video, no free LLM tier found. The
  Anthropic-compatible coding plan is paid. Re-check for signup coupons.
- **StepFun**: `step-3.5-flash` and `step-5-preview` appear in NVIDIA's free catalog. A
  direct StepFun platform free tier was not verified.
- **Poolside**: `poolside/laguna-xs-2-1` appears in NVIDIA's catalog. No direct free API
  found.
- **Nebius signup credits**: some regions advertise starter credit. Not confirmed today.
- **DeepInfra, Parasail, Phala, Inceptron, Inception, Arcee, Friendli, Upstage, AI21**:
  appear in OpenAI-compatible provider lists. Free tiers unverified. Most are paid.
- **AI/ML API (aimlapi)**: advertises a free tier with a small token allowance. Not
  verified.
- **Requesty, Unify, Portkey, OpenPipe**: routing layers with trial credits. Portkey and
  Requesty may give free credits on signup. Not verified.
- **GLHF.chat, Arli AI, Targon, Redpencil**: small hosts that have offered free model access
  in the past. Not verified.
- **Lambda Chat**: free web chat on Lambda's hosted models, no API key path confirmed.
- **Google Vertex AI and Azure AI Foundry**: $300 and $200 style trial credits. These are
  cloud credits, not model APIs, and they need a card. Out of lane.
- **AWS Bedrock**: no free model tier. Out of lane.
- **OpenCode Zen free models**: lane 01 covers this. It is a real free API for OpenCode, but
  it is first-party to a harness, not a general provider.
- **Kilo Code, Cline, Roo free model pools**: lane 01. They front OpenRouter-style free
  models and add their own caps.
- **Pollinations, LLM7.io, g4f, Puter**: lane 01. Zero-signup, but they are proxies over
  other people's free tiers, with heavy reliability and ToS caveats.
- **Chinese provincial and telecom clouds** (Xingchen, StreamLake Vanchin, Coze): free
  resource packs exist but are account- and campaign-specific and mostly not OpenAI-shaped.
  Coze credits are platform credits, not API tokens.
- **Kimi, GLM, Qwen, MiniMax Anthropic-compatible endpoints**: lane 05 covers free-tier
  status and ToS risk for pointing Claude Code at them.
