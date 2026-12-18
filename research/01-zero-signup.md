# Lane 01: Zero-signup (Tier 0) coding tools and anonymous free models

Checked: 2026-12-12. All facts below come from a live fetch or a live HTTP probe on that date,
unless the field says `UNVERIFIED`.

Tier legend from the brief: T0 = no account at all, T1 = free account with email or OAuth,
T2 = phone, card, or waitlist, T3 = trial only.

Method note: I did not install or run any of these tools. I fetched docs, READMEs, source files,
and model catalogues. I also sent a small number of direct HTTP requests to public endpoints to
confirm anonymous access and to capture the real quota error. Each probe is named in the entry.

## Headline result

The zero-signup space is real, but it is much smaller than the marketing suggests, and it changes
fast. On 2026-12-12 there are six reliable account-free model surfaces that a harness can drive,
plus two undocumented leftovers:

1. OpenCode Zen free models, through the literal API key `public`.
2. Kilo Gateway free models, through the literal API key `anonymous`.
3. AI Horde, through the anonymous key `0000000000` on an OpenAI-compatible endpoint.
4. Pollinations legacy text endpoint, no key, but now only one model.
5. DuckDuckGo AI Chat (duck.ai), no account, six models including Claude Haiku 5.5, but a
   JavaScript anti-bot challenge sits in front of it.
6. OVHcloud AI Endpoints anonymous tier, no key, 2 requests per minute per model.

The leftovers are LLM7 `turbo` models (works without a key, no longer documented) and Puter guest
accounts (free through the SDK, paywalled on the OpenAI-compatible endpoint). Local runtimes are
also T0, but they need your own hardware.

Everything else that once was T0 has moved up a tier or died. Amp Free is paused and will not
return. HuggingChat and LMArena now require login. The Kilo and OpenCode "free" pools are per-IP
buckets that a parallel agent fan-out destroys in minutes.

---

## 1. OpenCode and OpenCode Zen free models

**Name / URL / repo**: OpenCode, https://opencode.ai. Repo https://github.com/anomalyco/opencode
(MIT, 232,603 stars, latest release v2.5.1 on 2026-12-09; npm `@opencode/cli` 2.5.1).
Free model gateway: https://opencode.ai/inference/openai/v1 (also `/zen/v1` and `/inference/v1`).

**Kind**: CLI agent. Also ships a desktop app and a web client.

**Signup tier**: T0. No account, no email, no OAuth. Three independent proofs:
- The marketing page says: "The easiest way to start is to download OpenCode and use the free
  models. No account needed."
- The FAQ says: "OpenCode comes with a set of free models that you can use without creating an
  account."
- The provider plugin sets the API key to the literal string `public` when no key is present, and
  it enables the provider (`packages/core/src/plugin/provider/opencode.ts`, `apiKey: "public"`).
  A live probe of the gateway with `Authorization: Bearer public` reached billing logic and
  returned a quota error, not an auth error.

**Free quota**: A per-IP daily bucket with a UTC day boundary. The numeric cap is not published.
Observed on 2026-12-12 at 15:26 UTC: HTTP 429 with `retry-after: 30813`, which is 8h33m and lands
exactly at 00:00 UTC. Per the observed-signals note, the bucket was exhausted by a burst of about
13 parallel sessions in about 2 minutes. A third-party analysis of the gateway (tingly-box) names
a per-IP daily request limiter (`zen/util/ipRateLimiter.ts`, `free.dailyRequests`) and a per-IP
trial token pool (`trialLimiter.ts`), but the values are server config, not in the public repo.
Two models also have their own daily request limit: Muse Ember 1.1 Free and SubQ Savant 1.4 Free.
All free models are documented as "free for a limited time". Checked 2026-12-12.

**Free models**: 11 of 118 entries in `GET /inference/v1/models` have input price 0. Live list,
with context and output limits:

| Model ID | Context | Max output | Tools | Open weights |
| --- | --- | --- | --- | --- |
| `big-pickle` | 200,000 | 32,000 | yes | no |
| `deepseek-v4.1-flash-free` | 200,000 | 32,000 | yes | yes |
| `mimo-v2.6-flash-free` | 200,000 | 32,000 | yes | yes |
| `iceman-free` | 262,144 | 131,072 | yes | no |
| `nemotron-3.5-super-vl-free` | 1,048,576 | 131,072 | yes | yes |
| `nemotron-3.5-lightning-free` | 262,144 | 262,144 | yes | yes |
| `hy4-flash-free` | 1,048,576 | 65,536 | yes | yes |
| `subq-savant-1.4-free` | 4,194,304 | 4,194,304 | yes | no |
| `muse-ember-1.1-free` | 1,048,576 | 270,000 | yes | no |
| `flint-v1.1-free` | 262,144 | 262,144 | yes | yes |
| `jev-1.13-free` | 64,000 | none | no (decision model) | no |

`big-pickle` is free but does not carry a `-free` suffix, so a filter on the name misses it. The
docs also still describe `Tidepool Alpha Free`, and the zen-proxy README mentions
`space-bunny-free`, but neither is in the live catalogue on 2026-12-12. Free model churn is real.

**Claude access**: None free. Claude models are paid Console models (`claude-opus-5-5`,
`claude-sonnet-5-5`, `claude-haiku-5-5`, and others) and need credits or an OpenCode Go
subscription.

**Integration surface**: ACP native. `opencode acp` speaks ACP v1 over stdio, starts a private
server, supports `session/load`, fork, list, resume, delete, and exits when the client closes
stdin. Headless JSON is also native: `opencode run --format json` emits newline-delimited JSON.
There is also a full HTTP server API.

**Headless invocation**:
```bash
opencode run --model opencode/deepseek-v4.1-flash-free --format json "Fix the failing test"
opencode run --standalone --format json "Explain this repository"
opencode acp
```

**Auth storage**: Saved keys and OAuth tokens live in the server SQLite database, normally
`~/.local/share/opencode/opencode.db` (`opencode debug paths db`). The legacy `auth.json` is
migrated in. The free path does not write a credential, it uses the literal key `public`. The env
override for a real key is `OPENCODE_API_KEY`. `OPENCODE_DISABLE_FREE_MODELS=1` hides all free
models and makes an explicit free selection fail with `Model unavailable`.

**Quota-exhausted signal**: HTTP 429 with this exact body from the gateway:
```json
{"type":"error","error":{"type":"FreeUsageLimitError","message":"Free usage limit reached. Free models work in OpenCode (https://opencode.ai); subscribe to OpenCode Go to keep going: https://opencode.ai/go?utm_source=gateway&utm_medium=refusal&utm_campaign=free-limit"}}
```
The response carries `retry-after` in seconds. The client maps this to error type
`provider.free-limit`, status 429, and the UI text "Free usage resets at <time>". Related strings
that a supervisor must also treat as quota or gate failures:
- `403 FreeTierError` when the client identity looks wrong.
- `400 MissingSessionID` when session headers are missing.
- `FreeUsageLimitError` with message `Error from provider (Console): Rate limit exceeded. Please
  try again later.` (seen in issue #42074).

**Platforms + install**: macOS, Linux, Windows, ARM64 and x64. x64 needs SSE4.2 and POPCNT.
```bash
curl -fsSL https://opencode.ai/v2/install | bash
brew install anomalyco/tap/opencode-v2
npm install -g @opencode/cli
```
Windows package managers are not supported. Standalone zips exist for all platforms.

**ToS / automation risk**: Use from OpenCode is the intended path. Heavy automated fan-out from one
IP burns a shared bucket, and the gateway fingerprints clients. The account is not the unit, the
IP is. There is no published ban policy for the free tier.

**Gotchas**:
- The limit is per IP, not per session or per account.
- Request size matters. Issue #58751 reports that a large assembled context fails with
  `FreeUsageLimitError` on every turn while a fresh session on the same account succeeds in the
  same minute. A supervisor must not read a quota error as "the model is bad".
- Issue #58205 reports `FreeUsageLimitError` with no usage in the window, so the reset accounting
  is opaque. Always honour `retry-after` and have a fallback.
- Data policy differs per model. Big Pickle, Iceman Free, Tidepool Alpha Free, and Flint 1.1 Free
  may use data for training. The NVIDIA models carry NVIDIA trial terms ("do not submit personal
  or confidential data").
- Free models are stealth or experimental models. Treat quality as variable.

**Sources**:
- https://opencode.ai/docs/console/models (fetched, free model list and privacy)
- https://opencode.ai/docs/models (free model hiding, `OPENCODE_DISABLE_FREE_MODELS`)
- https://opencode.ai/docs/cli/acp (ACP surface)
- https://opencode.ai/docs/cli/commands (`run --format json`)
- https://opencode.ai/docs/cli/providers (auth storage)
- https://opencode.ai/docs.md (install)
- https://opencode.ai/llms-full.txt ("No account needed")
- https://raw.githubusercontent.com/anomalyco/opencode/dev/packages/core/src/plugin/provider/opencode.ts
- `GET https://opencode.ai/inference/v1/models` (live, 118 models, 11 at price 0)
- `POST https://opencode.ai/inference/openai/v1/chat/completions` with `Bearer public` (live 429,
  `retry-after: 30813`)
- https://github.com/anomalyco/opencode/issues/42074, /issues/58205, /issues/58751
- https://github.com/tingly-dev/tingly-box/blob/main/.design/opencode-quota.md (gateway internals)

---

## 2. Kilo Code, Kilo CLI, and the Kilo Gateway

**Name / URL / repo**: Kilo Code, https://kilo.ai. Repo https://github.com/Kilo-Org/kilocode
(MIT, 28,291 stars). CLI package `@kilocode/cli` 7.8.40, binary names `kilo` and `kilocode`.
Gateway: https://ai-gateway.kilo.ai/api/v1 and https://api.kilo.ai/api/gateway.

**Kind**: IDE extension (VS Code, JetBrains), CLI agent, and a free model API (Kilo Gateway).

**Signup tier**: T0 for the gateway and for free models in the CLI. T1 for a Kilo account, which
unlocks credits and paid models. The docs state: "Free models are available to both authenticated
and anonymous users. Anonymous users are rate-limited to 200 requests per hour per IP address."
The source confirms the anonymous key: `ANONYMOUS_API_KEY = "anonymous"` in
`packages/kilo-gateway/src/api/constants.ts`, and the provider loader uses it when no token exists.

**Free quota**: 200 requests per hour per IP, documented in two places. Requests per model are not
metered separately. The marketing "Free models" page says the tested free catalogue currently has
2 models, but the live catalogue marks 11 entries `isFree`. Checked 2026-12-12.

**Free models**: 11 entries with `isFree: true` in the live 465 model catalogue:

| Model ID | Context | Max output | Notes |
| --- | --- | --- | --- |
| `kilo-auto/free` | 256,000 | 32,768 | router, picks a free model per session |
| `meta/muse-ember-1.1:free` | 1,048,576 | 524,288 | text, image, audio, video, PDF |
| `recursive/flint-v1.1:free` | 262,144 | 235,929 | text |
| `scaledown/toolcall:free` | 1,000,000 | 900,000 | text, tool-call oriented |
| `nvidia/nemotron-3.5-super-vl:free` | 1,000,000 | 131,072 | multimodal |
| `nvidia/nemotron-3.5-lightning:free` | 1,000,000 | 65,536 | text |
| `nvidia/nemotron-3-ultra-550b-a55b:free` | 1,000,000 | 65,536 | text |
| `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` | 256,000 | 65,536 | multimodal |
| `openrouter/free` | 200,000 | not listed | free router behind OpenRouter |
| `reflection/beam-contributor` | 1,048,576 | 131,072 | text |
| `stealth/glyph-cluster` | 256,000 | 256,000 | code oriented, stealth |

A live anonymous probe of `kilo-auto/free` returned HTTP 200 with `model:
meta/muse-ember-1.1:free` and `cost: 0`.

**Claude access**: None in the free pool. Claude models are paid pass-through models.

**Integration surface**: ACP native. Kilo CLI is a fork of OpenCode and keeps
`packages/opencode/src/cli/cmd/acp.ts`, so `kilo acp` starts an ACP server. Headless JSON works
through `kilo run --format json`. The gateway itself is OpenAI-compatible over HTTP.

**Headless invocation**:
```bash
kilo run --format json -m kilo-auto/free "Refactor parseToken"
kilo acp
```

Gateway request:
```bash
curl https://ai-gateway.kilo.ai/api/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"kilo-auto/free","messages":[{"role":"user","content":"hi"}]}'
```
No `Authorization` header is needed for free models. `Authorization: Bearer anonymous` also works.

**Auth storage**: The CLI stores a Kilo token when you sign in. Without a token it uses the literal
`anonymous` key. The exact token path is `UNVERIFIED`. The gateway also accepts `KILO_API_KEY` and
OAuth 2.1 tokens for paid use.

**Quota-exhausted signal**: HTTP 429, documented body:
```json
{"error":{"message":"Rate limit exceeded for free models. Please try again later.","code":429}}
```
No `retry-after` is documented for the free pool.

**Platforms + install**: macOS, Linux, Windows. Binaries for Windows x64, macOS arm64 and x64.
```bash
npm install -g @kilocode/cli
curl -fsSL https://kilo.ai/cli/install | bash
```
VS Code extension and JetBrains plugin are separate.

**ToS / automation risk**: High for a load balancer. The Kilo terms forbid "any spider, crawler,
scraper or other automatic device, process or software that intercepts, mines, scrapes, extracts
or otherwise accesses the Services", and forbid circumventing "any security or access control
mechanism". Anonymous access is documented, so single-client use is fine, but programmatic
rotation across a machine pool is a grey area at best.

**Gotchas**:
- `kilo-auto/free` is a router. The model that actually answers changes per session. A supervisor
  cannot pin a specific free model unless it names one directly.
- Auto Free "may route your requests to providers that log prompts and outputs", including NVIDIA
  trial endpoints. Do not send confidential code.
- The marketing free page and the live catalogue disagree (2 versus 11). Trust `isFree` in
  `GET /models`.
- The gateway has two base URLs. `api.kilo.ai/api/gateway` is what g4f uses.
  `ai-gateway.kilo.ai/api/v1` is what the docs use. Both answered 200 on 2026-12-12.

**Sources**:
- https://kilo.ai/landing/free-models
- https://kilo.ai/pricing
- https://raw.githubusercontent.com/Kilo-Org/kilocode/main/packages/kilo-docs/pages/gateway/authentication.md
- https://raw.githubusercontent.com/Kilo-Org/kilocode/main/packages/kilo-docs/pages/gateway/usage-and-billing.md
- https://raw.githubusercontent.com/Kilo-Org/kilocode/main/packages/kilo-docs/pages/gateway/models-and-providers.md
- https://raw.githubusercontent.com/Kilo-Org/kilocode/main/packages/kilo-docs/pages/getting-started/rate-limits-and-costs.md
- `GET https://ai-gateway.kilo.ai/api/v1/models` (live, 465 models, 11 `isFree`)
- `POST https://ai-gateway.kilo.ai/api/v1/chat/completions` with `kilo-auto/free` (live 200)
- https://github.com/Kilo-Org/kilocode (README, `kilo acp`, `kilo run --format json`)

---

## 3. AI Horde (OpenAI-compatible endpoint)

**Name / URL / repo**: AI Horde, https://aihorde.net. Repo https://github.com/Haidra-Org/AI-Horde
(AGPL-3.0, 1,757 stars). OpenAI-compatible endpoint: https://oai.aihorde.net/v1.

**Kind**: free model API (community GPU pool), with many third-party GUIs.

**Signup tier**: T0. The anonymous API key is literally `0000000000`. The README says: "If you do
not want to register, use `0000000000` as the API key to connect anonymously. Anonymous requests
have the lowest priority when the horde is busy."

**Free quota**: No hard request quota. Access is governed by queue priority (kudos). Anonymous
users have no kudos tracking and the lowest priority, and the docs warn that "anonymous use may be
restricted when the Horde is under high load". A live probe charged 15.0 kudos for a short reply
and waited 3.6 seconds. Checked 2026-12-12.

**Free models**: 22 entries on the OpenAI-compatible `/v1/models`, and 36 on the native
`/api/v2/status/models`. Coding-relevant examples: `Qwen/Qwen3.8-Flash-Next`,
`koboldcpp/Qwen3.5-35B-A3B-heretic-v2`, `koboldcpp/Qwen4-35B-A3B`,
`koboldcpp/Gemma-4-E4B-it`, `koboldcpp/Cydonia-24B-v4zg-Q4_K_M`,
`koboldcpp/Inkling-2-Mini`, `koboldcpp/Llama-3.2-3B-Instruct`.
Most workers are community koboldcpp instances. Availability and quality vary.

**Claude access**: None. Open-weight models only.

**Integration surface**: HTTP API only, but OpenAI-compatible, so any harness that accepts a base
URL and bearer token can use it. The native REST API supports text and image generation.

**Headless invocation**:
```bash
curl https://oai.aihorde.net/v1/chat/completions \
  -H "Authorization: Bearer 0000000000" \
  -H "Content-Type: application/json" \
  -H "Client-Agent: freecode:1.0" \
  -d '{"model":"Qwen/Qwen3.8-Flash-Next","messages":[{"role":"user","content":"hi"}],"max_tokens":32}'
```
`max_tokens` below 16 is rejected. Use 16 or more.

**Auth storage**: None. The key is the constant `0000000000`, or a registered key from
https://aihorde.net/register. No file is written.

**Quota-exhausted signal**: No 429 observed. The documented failure modes are queue stalls and
timeouts. Real strings seen:
- `400` `{"error":{"message":"Invalid 'max_tokens': the AI Horde refuses a token limit below 16 ...","code":"UnsupportedChatParameter"}}`
- `{"faulted":true}` on the status endpoint when a request fails.
- Anonymous requests can wait indefinitely at peak load. Use a client timeout and a different
  provider.

**Platforms + install**: Service side only, nothing to install. Any HTTP client works. There are
CLI GUIs, but the OpenAI endpoint is the simplest surface.

**ToS / automation risk**: Low for automation. The service is built for API clients. Rules: kudos
cannot be bought or sold, trading kudos violates the ToS, and anonymous use must not be abused.
Send a meaningful `Client-Agent` header.

**Gotchas**:
- Quality is bimodal. A 0.6B model and a 35B model sit in the same catalogue.
- The OpenAI endpoint advertises 22 models, the native API 36. The OpenAI list is the safe one.
- No tool calling guarantee. Test tool support before you rely on it for agentic edits.
- Output length and context depend on the worker that picks up the job.

**Sources**:
- https://raw.githubusercontent.com/Haidra-Org/AI-Horde/main/README.md
- https://raw.githubusercontent.com/Haidra-Org/AI-Horde/main/index_stable.md
- `GET https://oai.aihorde.net/v1/models` with `Bearer 0000000000` (live, 22 models)
- `POST https://oai.aihorde.net/v1/chat/completions` with `Bearer 0000000000` (live 200,
  `x_horde.kudos = 15.0`, `queue_wait_seconds = 3.62`)
- `GET https://aihorde.net/api/v2/status/models?type=text` (live, 36 models)

---

## 4. Pollinations (legacy anonymous text endpoint)

**Name / URL / repo**: Pollinations, https://pollinations.ai. Repo
https://github.com/pollinations/pollinations (MIT, 5,370 stars). Anonymous endpoint:
https://text.pollinations.ai/openai. New platform: https://gen.pollinations.ai.

**Kind**: free model API (text, image, audio, video), plus a CLI (`polli`) and SDKs.

**Signup tier**: T0 for the legacy `text.pollinations.ai` endpoint. T1 for the new
`gen.pollinations.ai` platform, which needs an API key from a GitHub login.

**Free quota**: The legacy endpoint still answers anonymously and reports
`"user_tier":"anonymous"`. No rate-limit headers were present, and no limit is published. The
legacy `/models` list now contains exactly one model. The new platform returns `401 UNAUTHORIZED`
without a key. Checked 2026-12-12.

**Free models**: `openai-fast` (described as "GPT-6 Luna, no reasoning (Azure)"). A request with
`"model":"openai"` also answered and reported `gpt-6-luna-classic`. The anonymous catalogue is
down from the 20+ models it had in earlier years. Everything else on the new platform needs a key
and a Quest or paid balance.

**Claude access**: None on the anonymous endpoint. The new platform lists Anthropic as an upstream,
but Claude models need a key and balance.

**Integration surface**: HTTP API only, OpenAI-compatible. There is an official CLI `polli`
(`@pollinations/cli`), but it requires `polli auth login`, so it is not a T0 path.

**Headless invocation**:
```bash
curl https://text.pollinations.ai/openai \
  -H "Content-Type: application/json" \
  -d '{"model":"openai-fast","messages":[{"role":"user","content":"hi"}],"max_tokens":32}'
```

**Auth storage**: None for the legacy endpoint. The new platform stores credentials at
`~/.pollinations/credentials.json` and reads `POLLINATIONS_API_KEY`.

**Quota-exhausted signal**: Not observed. The new platform returns `401` with
`{"success":false,"error":{"message":"A valid API key is required. ...","code":"UNAUTHORIZED"}}`.
The legacy endpoint returns `200` with `user_tier: "anonymous"`. If it starts refusing, expect a
`429` from Cloudflare. UNVERIFIED exact string.

**Platforms + install**: HTTP from anywhere. CLI: `npm install -g @pollinations/cli`.

**ToS / automation risk**: Medium. Pollinations is developer-facing and allows API use, but the
legacy anonymous endpoint is undocumented now and could be removed without notice. Do not build a
product on it as the only path.

**Gotchas**:
- The anonymous tier is one model. Treat it as a last-resort worker for small edits.
- Responses are cached (`x-cache: HIT` was observed), so identical prompts can return instantly.
- The new platform is the supported path. It has a free "Quest" balance, but you must log in with
  GitHub to get a key.
- `polli` has harness key support (`polli harness <id> on --expires-in --budget --models`), which
  is useful for per-agent budgets once you are on the keyed platform.

**Sources**:
- https://raw.githubusercontent.com/pollinations/pollinations/main/README.md
- https://raw.githubusercontent.com/pollinations/pollinations/main/APIDOCS.md
- https://raw.githubusercontent.com/pollinations/pollinations/main/packages/polli-cli/README.md
- `GET https://text.pollinations.ai/models` (live, 1 model: `openai-fast`)
- `POST https://text.pollinations.ai/openai` (live 200, `user_tier: anonymous`)
- `POST https://gen.pollinations.ai/v1/chat/completions` (live 401 `UNAUTHORIZED`)

---

## 5. DuckDuckGo AI Chat (duck.ai) and Duck2api

**Name / URL / repo**: DuckDuckGo AI Chat, https://duck.ai. No official API. Community proxy:
https://github.com/aurora-develop/Duck2api (827 stars, last push 2026-08-31). Older clients:
https://github.com/mumu-lhl/duckduckgo-ai-chat, https://github.com/mrgick/duck_chat.

**Kind**: web chat (duck.ai), proxy/router (Duck2api).

**Signup tier**: T0. No account, no email, no key. DuckDuckGo's own status endpoint answered 200
without credentials.

**Free quota**: Three rolling windows are visible in the client bundle: a 6-hour window, a daily
window, and a weekly window. Numeric caps are not published. The UI also caps chat length per
conversation. Checked 2026-12-12.

**Free models**: From the live client bundle, models flagged `availableTo: Free`:
- `gpt-6-luna` (shown as GPT-6)
- `gpt-5.4-mini` (shown as GPT-5.4)
- `claude-haiku-5-5` (shown as Claude)
- `mistral-small-2603` (shown as Mistral)
- `tinfoil/gpt-oss-120b`
- `tinfoil/gemma4-31b`

Paid or Pro only: `gpt-6.2-sol`, `claude-sonnet-5-5`, `claude-opus-5-5`, `gpt-6.1-terra`.

**Claude access**: YES, free. Claude Haiku 5.5 is on the Free tier. Claude Sonnet 5.5 and Claude
Opus 5.5 are paid tiers. This is the only account-free path to a current Claude model that I found.

**Integration surface**: No official API. The web app uses `POST /duckchat/v1/status` and
`POST /duckchat/v1/chat` with a per-session `x-vqd-hash-1` token. That token is a JavaScript
proof-of-work / anti-bot challenge, and the server verifies that the client executed it. Duck2api
exposes an OpenAI-compatible API (`/v1/chat/completions`, `/v1/responses`, `/v1/images/*`,
`/v1/audio/*`) and handles the challenge.

**Headless invocation**:
```bash
# Duck2api local proxy, then any OpenAI client
git clone https://github.com/aurora-develop/Duck2api && cd Duck2api && go build -o duck2api
./duck2api
curl http://localhost:8080/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"claude-haiku-4-5","messages":[{"role":"user","content":"hi"}]}'
```
Direct use needs the vqd challenge solved. The status call is:
```bash
curl https://duckduckgo.com/duckchat/v1/status -H "x-vqd-accept: 1"
```
It returns an `x-vqd-hash-1` header that contains base64 JavaScript.

**Auth storage**: None. No cookie is required for anonymous chat. Duck2api can add its own
`Authorization` key for its local endpoint.

**Quota-exhausted signal**: HTTP 429. The limit-extension modal also treats HTTP 439 as rate
limited. Real UI strings from the bundle:
- `6-hour usage limit reached. You can continue this chat after %s.`
- `6-hour usage limit reached. You can keep chatting by using your daily limit.`
- `Daily usage limit reached. You can continue this chat after %s.`
- `Duck.ai has reached the maximum number of messages for one day. Please continue this chat tomorrow.`
- `Too many requests. Please take a short break and try again.`
- `You've reached the maximum chat length in ...`

**Platforms + install**: Web from any browser. Duck2api is Go, builds on Linux, macOS, Windows, or
runs as `ghcr.io/aurora-develop/duck2api:latest`.

**ToS / automation risk**: High. DuckDuckGo ships an anti-bot challenge specifically to stop
automation. The terms do not grant API access. Duck2api adds a residential proxy pool option
(`proxies.txt`), which is exactly the pattern that gets accounts and IPs blocked. Use only for
low-volume personal work, if at all.

**Gotchas**:
- Model names drift. Duck2api still lists `claude-haiku-4-5`, while the live bundle has moved to
  `claude-haiku-5-5`. Verify against `/v1/models` after any update.
- The challenge is JavaScript, not a simple header. Node or pythonmonkey is needed to solve it.
  g4f's DuckDuckGo provider documents this dependency.
- The 6-hour window is "bypassable" by spending the daily window. A supervisor must model both.
- DuckDuckGo anonymizes requests to model providers. That is good for privacy and bad for
  reproducibility.

**Sources**:
- https://duck.ai (live HTML)
- https://duck.ai/dist/duckai-dist/entry.duckai.7a621ff4cf8b10e789c1.js (live bundle, model
  `availableTo` flags and quota strings)
- `GET https://duckduckgo.com/duckchat/v1/status` (live 200, `x-vqd-hash-1` challenge)
- https://raw.githubusercontent.com/aurora-develop/Duck2api/main/README.md
- https://raw.githubusercontent.com/xtekky/gpt4free/main/README.md (DuckDuckGo challenge note)

---

## 6. gpt4free (g4f)

**Name / URL / repo**: gpt4free, https://github.com/xtekky/gpt4free (GPL-3.0, 67,187 stars).
PyPI `g4f` 9.2.4, released 2026-12-12. Site https://g4f.dev.

**Kind**: proxy/router. It aggregates many free providers behind one Python client, an
OpenAI-compatible API, a CLI, and an MCP server.

**Signup tier**: T0 for the subset of providers that need no account. The project itself needs no
account. Individual providers vary: some are anonymous, some need cookies or HAR files, some need
keys. Checked 2026-12-12.

**Free quota**: No single quota. It is the union of the upstream providers. When one provider
refuses, g4f rotates to another. There is no published limit and no reliable per-provider table.

**Free models**: The provider folder shows the current set. Anonymous-leaning providers include:
`DuckDuckGo`, `Pollinations`, `KiloCode`, `OpenRouterFree`, `Qwen`, `PhindAi`, `Perplexity`,
`Copilot`, `ChatGPT`, `ChatGptOss`, `DeepAI`, `OperaAria`, `Yqcloud`, `TeachAnything`,
`Cloudflare`, and `BraveSearch` (search only). The `KiloCode` provider targets
`https://api.kilo.ai/api/gateway` with model `kilo-auto/free`, and `OpenRouterFree` filters to
`:free` models. Model names come from each provider and change often.

**Claude access**: Indirect and unreliable. Some scraped providers can surface Claude models when
their web sessions allow it. There is no stable free Claude route. Do not count on it.

**Integration surface**: HTTP API only for a supervisor. `python -m g4f --port 8080` starts an
OpenAI-compatible API. There is a CLI (`g4f`, `python -m g4f.cli`) and an MCP server
(`g4f mcp`, or `g4f mcp --http --port 8765`). A Rust rewrite provides `g4f-cli api`.

**Headless invocation**:
```bash
pip install -U g4f
python -m g4f --port 8080
curl http://localhost:8080/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"hi"}]}'
```

**Auth storage**: None by default. Cookies and HAR files persist under `har_and_cookies/`, and
config can live in files or env vars. There is no fixed credential path.

**Quota-exhausted signal**: Provider-specific. g4f surfaces the upstream error text and rotates.
Common signals are `429`, `401`, `403`, and provider strings such as "rate limit", "cloudflare",
or "captcha". A supervisor should treat any provider error as a reason to switch provider, not
model.

**Platforms + install**: Linux, macOS, Windows. Python package, Docker images
(`hlohaus789/g4f`), and a Go launcher (`g4f-go`).

**ToS / automation risk**: Very high. g4f reverse-engineers consumer web endpoints. That violates
the terms of most upstream providers, and OpenAI sent a takedown notice in 2023. Use it as a
research artifact, not as a production dependency.

**Gotchas**:
- Reliability is the main problem. Providers break daily. The project releases constantly for this
  reason.
- The hosted demo at `g4f.space` and `g4f.dev` answers without a key, but it is a shared public
  service with no guarantees.
- Some providers need a real browser (Chrome/Chromium) or Node for JavaScript challenges.
- The API surface is OpenAI-compatible, so integration cost is low. The hidden cost is debugging.

**Sources**:
- https://raw.githubusercontent.com/xtekky/gpt4free/main/README.md
- https://pypi.org/pypi/g4f/json (9.2.4, 2026-12-12)
- https://api.github.com/repos/xtekky/gpt4free/contents/g4f/Provider/free (provider list)
- https://raw.githubusercontent.com/xtekky/gpt4free/main/g4f/Provider/free/KiloCode.py
- `GET https://g4f.space/api/models` (live 200, Pollinations-backed public proxy)
- https://github.com/xtekky/gpt4free (stars, license)

---

## 7. LLM7.io

**Name / URL / repo**: LLM7.io, https://llm7.io. API https://api.llm7.io/v1. No public repo.

**Kind**: free model API / gateway.

**Signup tier**: T0 for `turbo` models, with a caveat. Free access is no longer documented, but it
still works. Everything else is T1 (key from dash.llm7.io).

**Free quota**: Not published. The docs no longer describe a free tier or its limits. A live probe
of a `turbo` model with no key returned HTTP 200. A `pro` model with no key returned 401. Checked
2026-12-12.

**Free models**: 89 models in the catalogue, split into `pro` (84), `turbo` (4), and one untyped.
The four `turbo` models are `gemma4:31b`, `gpt-oss:20b`, `minimax-m2.7`, and
`mistral-Nemo-Instruct-2407`. `gpt-oss:20b` answered anonymously. No model is priced at zero.

**Claude access**: None free.

**Integration surface**: HTTP API only, OpenAI-compatible at `https://api.llm7.io/v1`.

**Headless invocation**:
```bash
curl https://api.llm7.io/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-oss:20b","messages":[{"role":"user","content":"hi"}],"max_tokens":32}'
```

**Auth storage**: None for anonymous `turbo`. Keys are issued at https://dash.llm7.io and sent as a
bearer token.

**Quota-exhausted signal**: Not observed for `turbo`. For keyed models without a key:
`401 {"error":{"message":"Missing API key.","type":"authentication_error","param":null,"code":"missing_api_key"}}`.
For a model that is not served: `400 {"error":{"message":"Model 'x' is currently unavailable.",...,"code":"model_unavailable"}}`.

**Platforms + install**: HTTP from anywhere.

**ToS / automation risk**: Medium. The free anonymous route is undocumented and can end without
notice. There is no published ban policy.

**Gotchas**:
- The free route is a leftover, not a product. It can disappear at any deploy.
- Only `turbo` models answer. `pro` models need a key even though they appear in the public
  catalogue.
- The site is JS-rendered. The API is the only reliable interface.
- The community tracker `mnfst/awesome-free-llm-apis` notes it has been checked daily since
  2026-11-19, which is the best evidence that the route is intentional.

**Sources**:
- `GET https://api.llm7.io/v1/models` (live, 89 models, tiers)
- `POST https://api.llm7.io/v1/chat/completions` with `gpt-oss:20b`, no key (live 200)
- `POST https://api.llm7.io/v1/chat/completions` with `Inkling-Small`, no key (live 401)
- https://llm7.io (live HTML)
- https://raw.githubusercontent.com/mnfst/awesome-free-llm-apis/main/README.md (footnote 10)

---

## 8. OVHcloud AI Endpoints (anonymous tier)

**Name / URL / repo**: OVHcloud AI Endpoints, https://www.ovhcloud.com/en/public-cloud/ai-endpoints/.
Anonymous base URL: https://oai.endpoints.kepler.ai.cloud.ovh.net/v1.

**Kind**: free model API.

**Signup tier**: T0. No account, no key. The anonymous tier is permanent and documented by OVH
(the community tracker records it as "permanent free anonymous tier ... no signup or API key
required").

**Free quota**: 2 requests per minute per IP, per model. Higher limits need a Public Cloud project
and an API key. The response headers show a tight per-model budget
(`ratelimit-limit: 1`, `ratelimit-remaining: 0`, `ratelimit-reset: 1672301`). The header value and
the documented value disagree, so treat the real limit as 1 to 2 RPM. Checked 2026-12-12.

**Free models**: 33 entries in `/v1/models`, hosted in the EU. Coding-relevant:
`Qwen3.5-397B-A17B`, `gpt-oss-120b`, `gpt-oss-20b`, `Qwen3.8-27B`, `Qwen3.6-27B`,
`Qwen3.5-9B`, `qwen3.6-35b-a3b`, `Mistral-Small-3.2-24B-Instruct-2506`,
`Meta-Llama-3_3-70B-Instruct`, `Qwen2.5-VL-72B-Instruct`, `nemotron3-omni-30b`,
`nemotron3-nano-30b`, `gemma-4-26b-a4b`. The catalogue also has TTS, ASR, and embedding models.

**Claude access**: None.

**Integration surface**: HTTP API only, OpenAI-compatible.

**Headless invocation**:
```bash
curl https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"Qwen3.5-9B","messages":[{"role":"user","content":"hi"}],"max_tokens":32}'
```

**Auth storage**: None for the anonymous tier. A key is a bearer token for paid use.

**Quota-exhausted signal**: HTTP 429 with
`{"message":"API rate limit exceeded","request_id":"..."}`.
The headers `ratelimit-limit`, `ratelimit-remaining`, and `ratelimit-reset` are exposed, so a
supervisor can read the budget before it hits zero.

**Platforms + install**: HTTP from anywhere.

**ToS / automation risk**: Low to medium. The anonymous tier is intentional. It is meant for
testing and small use. A parallel agent pool will hit the per-model limit immediately.

**Gotchas**:
- The limit is per model, so you can run several models in parallel and get more total throughput.
- The 2 RPM limit makes it unsuitable for multi-step agent loops. Use it for single turns.
- The models endpoint is open even when chat is rate limited.
- EU hosting is useful for data residency.

**Sources**:
- `GET https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/models` (live, 33 models)
- `POST https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions` with `Qwen3.5-9B`
  (live 200, `ratelimit-*` headers)
- Same endpoint with `gpt-oss-120b` under load (live 429 "API rate limit exceeded")
- https://raw.githubusercontent.com/mnfst/awesome-free-llm-apis/main/README.md (footnote 7)

---

## 9. Puter.js

**Name / URL / repo**: Puter.js, https://developer.puter.com. Repo
https://github.com/HeyPuter/puter. SDK `@heyputer/puter.js` 2.6.5. CLI `@heyputer/cli`.

**Kind**: free model API (SDK and HTTP driver), with a web OS and app platform.

**Signup tier**: T0 possible through an anonymous guest account, T1 with a Puter account. The
rate-limit table has a separate `Anonymous` column, and the docs say: "Anonymous is a temporary
(guest) account." There is no API key in the browser SDK. Programmatic use from Node needs an auth
token. Checked 2026-12-12.

**Free quota**: Anonymous tier: 20 AI requests per 10 seconds, 2 concurrent. Free account: 30 per
10 seconds, 3 concurrent. Paid: 200 per 10 seconds, 20 concurrent. Every account also gets a free
monthly usage allowance, shown in the dashboard; the amount is not published. When the allowance
is spent, calls fail with `402 insufficient_funds`. Checked 2026-12-12.

**Free models**: 500+ models from OpenAI, Anthropic, Google, xAI, Mistral, Alibaba, DeepSeek,
OpenRouter, and others. The default chat model is `gpt-6-luna`. The public catalogue is at
https://developer.puter.com/ai/models/.

**Claude access**: YES, through `puter.ai.chat` and `/drivers/call`, billed to the user's own
allowance. The OpenAI- and Anthropic-compatible endpoints need a paid plan.

**Integration surface**: SDK in the browser, and an HTTP driver API (`/drivers/call`) that the SDK
uses. The OpenAI-compatible (`/puterai/openai/v1/*`) and Anthropic-compatible
(`/puterai/anthropic/v1/messages`) endpoints exist but return `402 subscription_required` on a
free account. The CLI manages sites, workers, files, and apps. It is not an AI agent.

**Headless invocation**: No official headless agent. The closest path is the driver API with an
auth token, or a small Node script using the SDK:
```js
const puter = require("@heyputer/puter.js").init(process.env.PUTER_AUTH_TOKEN);
const r = await puter.ai.chat("hi", { model: "gpt-6-luna" });
```

**Auth storage**: Browser session or `PUTER_AUTH_TOKEN`. The CLI stores a token after
`puter login` (browser flow) and can read `PUTER_AUTH_TOKEN` in CI.

**Quota-exhausted signal**: `402 insufficient_funds` when the monthly allowance is spent.
`429 upstream_rate_limited` when every provider refuses and the wait would exceed 10 seconds.
`402 subscription_required` on the compatible endpoints for free accounts.

**Platforms + install**: Browser SDK, Node package, and CLI.
```bash
npm install @heyputer/puter.js
npm install -g @heyputer/cli
```

**ToS / automation risk**: Medium. The User-Pays model is designed for apps with signed-in users.
Minting guest tokens to drive a personal CLI is not the intended use, and Puter can rate limit per
network.

**Gotchas**:
- The attractive "free Claude" path is `puter.ai.chat`, not the Anthropic-compatible endpoint. The
  compatible endpoint is paywalled.
- Free allowance size is not documented. Read it from `puter.auth.getMonthlyUsage()`.
- The SDK is browser-first. Node support exists but is less documented.
- Puter's own apps and the desktop client count as separate apps for rate limits.

**Sources**:
- https://developer.puter.com/ai/ (live)
- https://developer.puter.com/pricing/ (live, User-Pays)
- https://docs.puter.com/rate-limits-and-quotas/index.md (AI limits, anonymous column)
- https://docs.puter.com/user-pays-model/index.md
- https://docs.puter.com/cli/index.md
- https://docs.puter.com/llms-full.txt (compatible endpoints need a paid plan, `402`)
- https://raw.githubusercontent.com/HeyPuter/puter/main/README.md

---

## 10. zen-proxy and zen-claude (third-party OpenCode Zen bridge)

**Name / URL / repo**: zen-proxy, https://github.com/12errh/zen-proxy (MIT, 159 stars, pushed
2026-12-10). Companion command `zen-claude`.

**Kind**: proxy/router. It turns OpenCode's anonymous free models into a standard OpenAI API and a
standard Anthropic Messages API.

**Signup tier**: T0. It uses `Authorization: Bearer public` and mimics the OpenCode client.

**Free quota**: Inherits the OpenCode Zen per-IP daily bucket. The proxy forwards the real client
IP (`x-real-ip` / `x-forwarded-for` when `trustForwarded` is on) and deliberately omits it for
loopback so the machine's real IP is counted. It rotates the session and project pair every 30
minutes, and it explicitly says "Do not abuse or rotate IPs." Checked 2026-12-12.

**Free models**: Whatever the OpenCode free catalogue has. The proxy reads it from its own
`models.json`, refreshed by a GitHub Action every 6 hours, and probes models serially because a
rapid burst is blanket-403'd. On 2026-12-12 expect the same 11 models as section 1.

**Claude access**: Not Claude models. It gives Claude Code, the client, access to free open models.
That is a different thing, and the report must not confuse them. The Claude Code path is the
project's claim; I did not re-test it here.

**Integration surface**: HTTP proxy with three surfaces: OpenAI Chat Completions, OpenAI Responses,
and Anthropic Messages (`/v1/messages`, `/v1/messages/count_tokens`). `zen-claude` sets
`ANTHROPIC_BASE_URL=http://127.0.0.1:8787` and launches Claude Code with a generated settings file.

**Headless invocation**:
```bash
bun zen-proxy.mjs
curl http://127.0.0.1:8787/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"deepseek-v4.1-flash-free","messages":[{"role":"user","content":"hi"}]}'
zen-claude
```

**Auth storage**: None for anonymous. Config lives in `zen-proxy.json` or env vars (`PORT`,
`ZEN_URL`, `ZEN_KEY`, `PROXY_KEY`, `TRUST_FORWARDED`, and others). A BYOK key can be supplied with
`x-zen-key`.

**Quota-exhausted signal**: The OpenCode signals (`429 FreeUsageLimitError`, `403 FreeTierError`,
`400 MissingSessionID`). The proxy treats a `429` as a shared-bucket condition, honors
`retry-after`, and moves to the next model. A personal allowance exhaustion is retried once with
the configured key before moving on.

**Platforms + install**: Linux, macOS, Windows. Requires Bun >= 1.2 for the anonymous tier because
the gate fingerprints the TLS and HTTP stack. Node works only with a real Zen key.
```bash
curl -fsSL https://raw.githubusercontent.com/12errh/zen-proxy/main/install.sh | bash
```

**ToS / automation risk**: Very high. The whole point is to defeat a client-identity gate. It
spoofs the OpenCode harness prompt, tool manifest, headers, and TLS fingerprint. That is
circumvention by design. It is technically impressive and useful as a map of the gate, but freecode
should not ship it as the default path.

**Gotchas**:
- The gate now checks more than headers: TLS/H2 fingerprint, the full ~1.8 KB harness system text,
  the tool manifest, `stream: true`, and a real `max_completion_tokens`.
- Model probes must be paced. About 8 concurrent probes from one identity cause blanket 403s.
- It is a single-maintainer project that tracks a moving gate. Expect breakage.
- It proves the shape of the OpenCode free gate, which is useful even if freecode calls OpenCode
  directly instead.

**Sources**:
- https://raw.githubusercontent.com/12errh/zen-proxy/main/llms.txt
- https://raw.githubusercontent.com/12errh/zen-proxy/main/README.md
- https://github.com/12errh/zen-proxy (stars, license, last push)

---

## 11. Local runtimes: Ollama, LM Studio, llama.cpp

**Name / URL / repo**: Ollama https://ollama.com, LM Studio https://lmstudio.ai, llama.cpp
https://github.com/ggml-org/llama.cpp.

**Kind**: free model API (local inference).

**Signup tier**: T0. No account, no network, no quota.

**Free quota**: Unlimited by software. Bounded by local RAM, VRAM, and electricity. Checked
2026-12-12.

**Free models**: Any GGUF or safetensors model you download. Coding-relevant examples that fit a
small machine: Qwen3-Coder 7B to 30B, Gemma 4 26B A4B, Devstral Small, gpt-oss-20b.

**Claude access**: None.

**Integration surface**: HTTP API, OpenAI-compatible. OpenCode auto-discovers Ollama at
`http://127.0.0.1:11434`, LM Studio at `http://127.0.0.1:1234`, and vLLM at
`http://127.0.0.1:8000`.

**Headless invocation**:
```bash
ollama serve
opencode run --model ollama/qwen3-coder:30b --format json "Explain this function"
```

**Auth storage**: None. Optional `OLLAMA_API_KEY` for a remote host.

**Quota-exhausted signal**: None. Failures are OOM, context overflow, or model not found.

**Platforms + install**: macOS, Linux, Windows.
```bash
curl -fsSL https://ollama.com/install.sh | sh
brew install ollama
winget install Ollama.Ollama
```

**ToS / automation risk**: None.

**Gotchas**:
- This is the only truly unlimited T0 option, and the only one that works offline.
- Quality at 7B to 14B is below the hosted free models. Use it for mechanical edits and tests.
- On a 7 GB machine, a 7B Q4 model is the practical ceiling. A 30B model will swap and stall.
- OpenCode's discovery reads context and tool support from the runtime, so tool calling works if
  the model supports it.

**Sources**:
- https://opencode.ai/docs/models (local discovery)
- https://ollama.com (install)

---

## 12. Cline and the Cline CLI

**Name / URL / repo**: Cline, https://cline.bot. Repo https://github.com/cline/cline
(Apache-2.0, 72,204 stars). CLI npm package `cline` 3.0.76, also `@cline/cli` 0.0.13.

**Kind**: IDE agent (VS Code, JetBrains), CLI agent, desktop app, cloud agents.

**Signup tier**: T1. Free models need a Cline account. The docs say: "Free models are available to
any user with a Cline account."

**Free quota**: Rotating limited-time promotions with a per-model quota. The quota value is not
published. After it is spent, you must move to ClinePass ($9.99/month), Cline credits, or BYOK.
Checked 2026-12-12.

**Free models**: Not listed in the docs. The CLI shows models tagged FREE under the Cline provider.
The set rotates. At the time of check it is not enumerable without an account. `UNVERIFIED` exact
list.

**Claude access**: Not through the free promotion. Claude is available with a key, a Claude Code
subscription, or Cline credits.

**Integration surface**: The CLI has a real headless mode. `--json` emits newline-delimited JSON.
Headless activates on `--json`, piped stdin, or redirected output. ACP support was not found.

**Headless invocation**:
```bash
npm install -g cline
cline auth
cline --json "list TODO comments"
cline -P cline -m <free-model> --auto-approve true --json "fix the failing test"
cline --data-dir /tmp/cline-state --json "review this diff"
```

**Auth storage**: `cline auth` writes provider credentials. The exact path is `UNVERIFIED`.
`--data-dir` gives an isolated state directory, which is useful for parallel agents. Config can
also live in a project config dir.

**Quota-exhausted signal**: Not documented and not reachable without an account. Expect a provider
`429` or an in-band message that the free quota is spent. `UNVERIFIED` exact string.

**Platforms + install**: macOS, Linux, Windows.
```bash
npm install -g cline
```
Also a VS Code extension and a JetBrains plugin.

**ToS / automation risk**: Low to medium. Automated headless runs are a documented feature. Account
sharing to multiply free quotas is not.

**Gotchas**:
- Free models are not available through the Cline API, only in the IDE extension and CLI. A
  supervisor cannot call a Cline HTTP endpoint for free inference.
- The Cline provider and ClinePass are different providers in the UI. Free models can appear under
  both during promotions.
- `--auto-approve true` is the default in headless mode. That is convenient and dangerous. Set it
  explicitly.
- Free usage may be used to improve model performance. Do not send private code.

**Sources**:
- https://docs.cline.bot/getting-started/free-models.md
- https://docs.cline.bot/usage/cli-overview.md
- https://cline.bot/pricing
- https://github.com/cline/cline (stars, license)

---

## 13. Amp (Amp Free paused)

**Name / URL / repo**: Amp, https://ampcode.com. No public source repo found. CLI package
`@sourcegraph/amp` 0.0.1797076851-gf71995.

**Kind**: CLI agent, editor extension, cloud agents (Orbs).

**Signup tier**: T1. An account is required. Amp Free, the ad-supported mode, is dead.

**Free quota**: None for hosted inference. Amp Free is paused. The announcement says verbatim:
"Update 4: Amp Free is paused. We don't intend to bring it back, but you never know." The current
Hobby plan is $0 but includes no free tokens: it gives "Use tokens from anywhere", "Use your
ChatGPT, Claude & other subs", BYOK, and pay-as-you-go for Amp-hosted Orbs. Checked 2026-12-12.

**Free models**: None hosted. You bring a subscription or a key. At launch, Amp Free used a mix of
open models and frontier models with limited context, and Update 2 said the smart agent ran Opus
4.5. That history matters because it was a real free Claude path, and it is gone.

**Claude access**: Only through your own Claude subscription or key. No free tier.

**Integration surface**: CLI with an "Execute Mode" for non-interactive runs, plus a threads and
orbs API. ACP support was not found.

**Headless invocation**: The docs list an Execute Mode, but the exact flag was not in the fetched
page. `UNVERIFIED`. Do not guess it in code.

**Auth storage**: Browser sign-in, token stored by the CLI. `UNVERIFIED` exact path.

**Quota-exhausted signal**: Not applicable now. The old Amp Free limits were undocumented ("There
are some rate limits").

**Platforms + install**: macOS, Linux, Windows. The CLI is distributed through npm and a native
installer.

**ToS / automation risk**: Low, but there is no free path to automate.

**Gotchas**:
- Do not build a plan around Amp Free. It is paused with no return date.
- Amp's value now is BYOK and subscription reuse, which belongs to a different lane.
- The pricing page still shows "Hobby Free", which can mislead a reader into thinking free
  inference exists. It does not.

**Sources**:
- https://ampcode.com/free (live pricing page)
- https://ampcode.com/news/amp-free (live announcement, Update 4)
- https://ampcode.com/manual (CLI and Execute Mode sections)
- npm `@sourcegraph/amp` version

---

## 14. HuggingChat

**Name / URL / repo**: HuggingChat, https://huggingface.co/chat. Part of Hugging Face.

**Kind**: web chat.

**Signup tier**: T1. A Hugging Face account is required to send a message. A live probe of the
conversation API returned `401 {"error":"You have to be logged in.","message":"You have to be logged in."}`.

**Free quota**: Free with an account. Limits are not published. Checked 2026-12-12.

**Free models**: 104 models in the public `/chat/api/models` catalogue, plus `omni`, which routes
automatically. Open-weight models only.

**Claude access**: None. Open-weight models only.

**Integration surface**: No official API. The internal API is cookie-based and the wrappers on
GitHub are from 2023. `UNVERIFIED` whether the old `huggingchat-api` clients still work.

**Headless invocation**: None official. The old community pattern is a Python client with a
cookie. Not recommended.

**Auth storage**: Hugging Face session cookie in the browser.

**Quota-exhausted signal**: Not documented. Expect a `429` or an in-band message.

**Platforms + install**: Web only. `huggingface_hub` provides model access, not chat access.

**ToS / automation risk**: High for scraping. The web app is not an API product. Use the Inference
Providers API (lane 04) instead if you need programmatic access.

**Gotchas**:
- The model catalogue is public and open, so it is a good source of model names.
- `omni` is a router, so the answering model changes.
- Login is mandatory now. That is the main change from the older anonymous era.

**Sources**:
- https://huggingface.co/chat (live)
- `GET https://huggingface.co/chat/api/models` (live, 104 models)
- `POST https://huggingface.co/chat/api/v2/conversations` (live 401 "You have to be logged in.")

---

## 15. LMArena (now Arena)

**Name / URL / repo**: Arena, https://lmarena.ai which redirects to https://arena.ai.

**Kind**: web chat and model comparison.

**Signup tier**: T1. The landing page now says: "Sign up for free to access the world's top AI
models for chatting, coding, and creating, all in one place." Anonymous battle mode is no longer
offered on the page.

**Free quota**: Free account. Limits are not published. Checked 2026-12-12.

**Free models**: Not enumerable without an account. Historically it exposed frontier models
including Claude and GPT. `UNVERIFIED` current free list.

**Claude access**: Likely yes with an account, but `UNVERIFIED` which Claude versions and how much.

**Integration surface**: No official API. A direct API probe returned
`403 {"error":"Route not allowed"}`. Community reverse proxies exist
(https://github.com/jtostrings/LMarenaBridge, 101 stars).

**Headless invocation**: None official. Reverse proxies drive the web app with a browser session.

**Auth storage**: Browser session. Reverse proxies export cookies.

**Quota-exhausted signal**: Not documented.

**Platforms + install**: Web only.

**ToS / automation risk**: Very high. The site is a research arena, and automated scraping violates
its terms. Reverse proxies are a ban risk.

**Gotchas**:
- The redirect from `lmarena.ai` to `arena.ai` breaks old scripts.
- The API rejects non-browser routes with `403 Route not allowed`.
- This is not a viable freecode backend. It is only interesting as a model-quality signal source
  (lane 10).

**Sources**:
- https://lmarena.ai (live, signup wall)
- `POST https://lmarena.ai/api/stream/create-evaluation` (301 to arena.ai, then 403 "Route not
  allowed")
- https://arena.ai (live)
- https://github.com/jtostrings/LMarenaBridge (community proxy)

---

## 16. MiMo Code (Xiaomi)

**Name / URL / repo**: MiMo Code, https://mimo.xiaomi.com/coder. Repo
https://github.com/XiaomiMiMo/MiMo-Code.

**Kind**: CLI agent and desktop app.

**Signup tier**: T1. Login is by Xiaomi MiMo Platform OAuth, or by ChatGPT Pro/Plus OAuth, or by a
provider API key. There is no anonymous path. Checked 2026-12-12.

**Free quota**: Not published. The MiMo platform may include free quota for new accounts.
`UNVERIFIED`.

**Free models**: `MiMo-V2.6-Pro` and `MiMo-V2.6-Flash` on the MiMo platform. The tool also
supports any OpenAI-compatible provider and OpenRouter.

**Claude access**: None free. Claude would need an Anthropic key.

**Integration surface**: CLI with a headless mode. No ACP. Note that the README mentions "ACP"
only as the Windows code page (65001), not the Agent Client Protocol.

**Headless invocation**:
```bash
curl -fsSL https://mimo.xiaomi.com/install | bash
mimo run --dangerously-skip-permissions "fix the failing test"
```

**Auth storage**: OAuth tokens from `mimo` login, plus `mimocode.jsonc` config. `UNVERIFIED` exact
credential path.

**Quota-exhausted signal**: `UNVERIFIED`. Expect the MiMo platform's own quota error.

**Platforms + install**: macOS, Linux, Windows.
```bash
curl -fsSL https://mimo.xiaomi.com/install | bash
powershell -ep Bypass -c "irm https://mimo.xiaomi.com/install.ps1 | iex"
```

**ToS / automation risk**: Medium. Headless mode is supported. Account sharing is not.

**Gotchas**:
- `--dangerously-skip-permissions` is required for unattended runs. Handle the sandbox yourself.
- The tool is an OpenCode fork in spirit and has a comparable feature set: plan mode, compaction,
  goals, voice, MCP.
- Xiaomi models also appear in other agents (Cursor, Cline, Zed), which is a cheaper integration
  path than running MiMo Code.

**Sources**:
- https://raw.githubusercontent.com/XiaomiMiMo/MiMo-Code/main/README.md

---

## 17. Crush (Charm)

**Name / URL / repo**: Crush, https://github.com/charmbracelet/crush (29,592 stars, license
NOASSERTION in the GitHub API). Site https://crush.charm.land.

**Kind**: CLI agent (TUI).

**Signup tier**: T1 at best. There is no anonymous free model. Crush's first-party provider is
Charm Hyper, which has "subscription and prepaid options". There is no free tier documented.
Checked 2026-12-12.

**Free quota**: None documented. `UNVERIFIED` whether new Hyper accounts get a trial credit.

**Free models**: Hyper open-weight models. Any other provider needs a key.

**Claude access**: Through your own Anthropic key. No free path.

**Integration surface**: TUI, plus a client/server mode with an HTTP server API and an events
stream. No ACP agent support was found.

**Headless invocation**: None documented in the README. Drive the server API, or use a PTY.
`UNVERIFIED` whether a `crush run` subcommand exists.

**Auth storage**: Provider keys in the Crush config, set through the model picker or config file.

**Quota-exhausted signal**: Upstream provider errors only. No Crush-specific signal.

**Platforms + install**: macOS, Linux, Windows, Android, FreeBSD, OpenBSD, NetBSD.
```bash
brew install charmbracelet/tap/crush
npm install -g @charmland/crush
winget install charmbracelet.crush
```

**ToS / automation risk**: Low, if you use your own keys.

**Gotchas**:
- Crush is a strong harness (LSP context, MCP, mid-session model switch) but it is not a free model
  source. Do not list it as T0.
- The server API is the only clean automation surface.
- It is actively developed (pushed 2026-12-12).

**Sources**:
- https://raw.githubusercontent.com/charmbracelet/crush/main/README.md
- https://crush.charm.land (docs index)
- https://github.com/charmbracelet/crush (stars, last push)

---

## 18. Mux / Xum (coder/mux)

**Name / URL / repo**: Xum, formerly Mux, https://mux.coder.com which now serves Xum docs.
Repo https://github.com/coder/mux (2,082 stars, pushed 2026-12-12).

**Kind**: agent orchestrator and desktop app.

**Signup tier**: Not a model provider. It has no free models. It is provider-agnostic and asks for
provider keys. Checked 2026-12-12.

**Free quota**: None. It is a harness, not a quota source.

**Free models**: None built in. It ships curated model IDs for Anthropic, OpenAI, Google, xAI,
DeepSeek, and others. All need keys.

**Claude access**: Only with your own Anthropic key or subscription.

**Integration surface**: Desktop app, browser UI, CLI, and an ACP client integration. It is a
consumer of agents, not an agent.

**Headless invocation**: CLI goal runs exist, but the CLI is for managing workspaces and agents.
`UNVERIFIED` exact non-interactive prompt command.

**Auth storage**: Provider keys in Settings, per project secrets, and a local server.

**Quota-exhausted signal**: Not applicable.

**Platforms + install**: Desktop app for macOS, Linux, Windows. Open source.

**ToS / automation risk**: Low.

**Gotchas**:
- The lane brief listed "Mux" as a free-model candidate. It is not one. It is a parallel-agent
  orchestrator that could host freecode's competitors.
- Useful as prior art for workspace isolation and parallel agents (lane 08 and lane 12).

**Sources**:
- https://mux.coder.com (live, redirects to Xum docs)
- https://xum.cdr.dev/config/models.md (curated models, keys required)
- https://github.com/coder/mux (stars, last push)

---

## 19. Blackbox AI

**Name / URL / repo**: Blackbox, https://www.blackbox.ai.

**Kind**: other. The company now sells secure AI infrastructure, training, and inference. The
pricing page lists "Core surfaces: API, CLI" under an enterprise plan.

**Signup tier**: T2. The pricing page is enterprise only: "Commit annual enterprise spend",
"custom contracts", "talk to sales". No consumer free tier is advertised. Checked 2026-12-12.

**Free quota**: None found. `UNVERIFIED` whether the old app.blackbox.ai consumer tier still gives
free messages.

**Free models**: The marketing page claims a 300+ model catalogue for enterprise.

**Claude access**: Likely inside the 300+ catalogue, but paid.

**Integration surface**: API and CLI for enterprise. No public documentation page was reachable
(`docs.blackbox.ai` returned 404 at the checked path).

**Headless invocation**: `UNVERIFIED`.

**Auth storage**: `UNVERIFIED`.

**Quota-exhausted signal**: `UNVERIFIED`.

**Platforms + install**: `UNVERIFIED`.

**ToS / automation risk**: High uncertainty. The consumer product and the enterprise product appear
to have diverged.

**Gotchas**:
- The npm packages named `blackbox-cli` are unrelated (Ellipsis Technology). `@blackboxai/cli`
  only installs MCP servers. Do not confuse them with a coding agent.
- The old "free Blackbox coding assistant" is not visible on the current site.

**Sources**:
- https://www.blackbox.ai (live)
- https://www.blackbox.ai/pricing (live, enterprise)
- npm `blackbox-cli`, `@blackboxai/cli` metadata

---

## 20. Phind

**Name / URL / repo**: Phind, https://phind.com.

**Kind**: web chat and AI search.

**Signup tier**: `UNVERIFIED`. `phind.com` and `www.phind.com` return HTTP 403 to non-browser
clients behind Cloudflare, so I could not read the current signup policy.

**Free quota**: `UNVERIFIED`.

**Free models**: `UNVERIFIED`. Historically Phind used its own fine-tuned models and later
frontier models.

**Claude access**: `UNVERIFIED`.

**Integration surface**: No official public API found. Only unofficial scrapers from 2023 and
2024, all stale.

**Headless invocation**: None reliable.

**Auth storage**: `UNVERIFIED`.

**Quota-exhausted signal**: `UNVERIFIED`.

**Platforms + install**: Web only.

**ToS / automation risk**: High for scraping.

**Gotchas**:
- g4f still ships a `PhindAi` provider, which suggests the web endpoint still exists in some form.
  That is weak evidence, not proof.
- Treat Phind as out of scope until a browser session confirms its status.

**Sources**:
- `HEAD https://phind.com` (403, Cloudflare)
- https://github.com/xtekky/gpt4free/blob/main/g4f/Provider/free/PhindAi.py
- GitHub search for Phind API clients (all stale)

---

## Summary table

| Name | Tier | Free quota | Claude? | Surface |
| --- | --- | --- | --- | --- |
| OpenCode + Zen free | T0 | per-IP daily, reset 00:00 UTC, 11 models | no | ACP + `run --format json` + HTTP |
| Kilo Code / Kilo Gateway | T0 | 200 req/hour/IP, 11 free models | no | ACP + `run --format json` + HTTP |
| AI Horde | T0 | no request cap, lowest queue priority, 22 models | no | OpenAI-compatible HTTP |
| Pollinations legacy | T0 | no published limit, 1 model (`openai-fast`) | no | OpenAI-compatible HTTP |
| duck.ai | T0 | 6h + daily + weekly windows, 6 models | YES, Haiku 5.5 | web only, JS challenge; Duck2api proxy |
| gpt4free | T0 | union of upstream providers, volatile | indirect | OpenAI-compatible HTTP |
| LLM7.io | T0 (`turbo`) | unpublished, 4 turbo models | no | OpenAI-compatible HTTP |
| OVHcloud AI Endpoints | T0 | 2 RPM per IP per model, 33 models | no | OpenAI-compatible HTTP |
| Puter.js | T0 guest / T1 | 20 req/10s anonymous, monthly allowance | YES via SDK | SDK, `/drivers/call`; compatible API is paid |
| zen-proxy | T0 | inherits OpenCode per-IP bucket | no (Claude Code client only) | OpenAI + Anthropic HTTP proxy |
| Ollama / LM Studio / llama.cpp | T0 | unlimited, local hardware | no | OpenAI-compatible localhost |
| Cline + CLI | T1 | rotating promos, quota unpublished | no (BYOK) | `cline --json` |
| Amp | T1 | none (Amp Free paused) | no (own sub) | CLI execute mode |
| HuggingChat | T1 | free account, limits unpublished | no | web only, no API |
| LMArena / Arena | T1 | free account, limits unpublished | likely, unverified | web only, no API |
| MiMo Code | T1 | unpublished | no | `mimo run` |
| Crush | T1 | none | no (own key) | TUI + server API |
| Mux / Xum | n/a | none, orchestrator | no | desktop + CLI + ACP client |
| Blackbox | T2 | none found (enterprise) | paid only | enterprise API/CLI |
| Phind | unknown | unverified (403) | unverified | web only |

## Leads not chased

- Qwen Chat (chat.qwen.ai), Kimi (kimi.com), Z.ai chat, and DeepSeek web. I did not confirm
  whether any still allow anonymous chat. DeepSeek requires a phone number in most regions.
  Spend time here only if a web chat is acceptable as a backend.
- Perplexity. Anonymous access limits and the current free model set were not checked.
- Websim, Komo, Andi, iAsk. Possible anonymous web chats with frontier models, but no clean
  automation surface.
- Hugging Face Spaces with anonymous Gradio APIs. Some Spaces allow unauthenticated calls and host
  code models. This could be a T0 API if a stable Space exists. Not verified.
- Microsoft Copilot web. Anonymous use exists in some regions but there is no API.
- Google Colab and Kaggle free GPUs as a self-hosted Ollama host. Interesting for a "free
  inference" tier, but it needs a Google or Kaggle account, so T1.
- `openrouter/free` as a direct anonymous endpoint. The Kilo gateway exposes it, but OpenRouter
  itself needs a key. Lane 04 owns the details.
- The exact numeric per-IP cap of OpenCode Zen free. The gateway source is not public and the value
  lives in server config (`ZEN_LIMITS.free.dailyRequests`). A controlled probe from a clean IP
  could measure it.
- The exact free-model quota of Cline, MiMo, HuggingChat, and LMArena. All need an account, so
  they were out of reach without creating one.
- Puter's guest token minting flow. The docs describe guest accounts and anonymous rate limits, but
  I did not test a headless guest token.
- DeepInfra, Novita, Hyperbolic, Fireworks, and other T1 providers. Lane 04 covers them.
- Grok CLI, Gemini CLI, Qwen Code, Copilot CLI, Codex CLI, Claude Code, Cursor CLI, Warp, Factory
  Droid, Rovo Dev. All need an account, so lane 02 owns them.
- Blackbox's consumer app at app.blackbox.ai. It returned the same enterprise shell, so the free
  consumer tier may be gone. A browser session could confirm.
- Phind's current status. A browser session is needed because Cloudflare blocks plain HTTP.
