# Lane 05: Ways to run Claude Code, or get Claude models, for free

Researched 2026-12-12. Every claim below was checked against a live page on that date unless
marked `UNVERIFIED`. Npm versions come from `npm view`. Repo stars and push dates come from
`gh api repos/OWNER/REPO`.

Read this first, because it changes the shape of the lane:

1. **Anthropic still has no free API tier.** Anything called "free Claude" is one of three
   things: a third-party product that bundles Claude under its own subsidy, a cloud credit
   grant, or someone else's OAuth token run through a proxy. Only the first two are safe.
2. **The free-Claude-IDE era is mostly over.** As of today, Google Antigravity gives Claude
   only on paid Google AI Pro and Ultra. Trae free lists no Claude. GitHub Copilot Free does
   not let you pick a model at all. Kiro Free is the last mainstream IDE that still ships a
   Claude model (Claude Sonnet 4.5) on a $0 plan.
3. **The proxy ecosystem is now the biggest source of "free Claude", and the biggest ban
   risk.** CLIProxyAPI alone has 60,525 stars and wraps Antigravity, Codex, Kimi, Grok,
   Devin and Claude Code accounts. Every one of those paths converts a subscription seat into
   an API. Most of them break the terms of the service that issued the seat.
4. **Claude Code is now a generic Anthropic-protocol client.** Anthropic documents the
   gateway path itself (`ANTHROPIC_BASE_URL` plus `ANTHROPIC_AUTH_TOKEN`). Pointing Claude
   Code at Z.ai, Kimi, DeepSeek, MiniMax or Alibaba is supported by those vendors and is not
   a terms violation. Only the token-extraction proxies are.
5. **One popular "free model API" is dead.** GitHub Models was fully retired on 2026-07-30.
   Any 2025-era list that recommends it is wrong.

---

# Part A: Anthropic-compatible endpoints that Claude Code can use

All of Part A uses the same mechanism. Claude Code reads `ANTHROPIC_BASE_URL` and
`ANTHROPIC_AUTH_TOKEN`. Claude Code then speaks the Anthropic Messages protocol to that host.
Anthropic documents this as the "LLM gateway" path, so it is a supported configuration and
not a hack.

Common gotchas for the whole part:

- Set every model tier. If you set only the main model, sub-agents and background
  summarisation silently fail. The tiers are `ANTHROPIC_MODEL`,
  `ANTHROPIC_DEFAULT_OPUS_MODEL`, `ANTHROPIC_DEFAULT_SONNET_MODEL`,
  `ANTHROPIC_DEFAULT_HAIKU_MODEL`, `ANTHROPIC_DEFAULT_FABLE_MODEL` and
  `CLAUDE_CODE_SUBAGENT_MODEL`.
- `~/.claude/settings.json` `env` values beat shell exports. Stale values there are the
  number one cause of "my key is ignored".
- Most vendors now require `CLAUDE_CODE_AUTO_COMPACT_WINDOW` and
  `CLAUDE_CODE_MAX_CONTEXT_TOKENS` because Claude Code assumes a 200K window.
- Claude Code 2.1.x added a fourth tier, Fable. Set `ANTHROPIC_DEFAULT_FABLE_MODEL` or Fable
  will not appear in `/model`.

---

## A1. Z.ai GLM Coding Plan (Anthropic endpoint)

- **Name / URL / repo**: Z.ai, https://z.ai , docs https://docs.z.ai/devpack/tool/claude ,
  endpoint `https://api.z.ai/api/anthropic`
- **Kind**: free model API vendor with a paid coding subscription, plus genuinely free
  per-token models (see A2)
- **Signup tier**: T1 for a free account (email). T2 in practice for the coding plan, because
  it is a paid subscription and needs a card. The plan starts at **18 USD/month** (Lite).
- **Free quota**: No free coding plan. Plans are Lite 2,000 credits per 5 hours and 10,000
  per week, Pro 12,000/60,000, Max 28,000/140,000. Credits reset 5 hours after use, and the
  weekly bucket resets every 7 days. Off-peak use (outside Mon-Fri 14:00-18:00 UTC+8) is
  charged at 50 percent. Checked 2026-12-12.
- **Free models**: The free part of Z.ai is the general API, not the coding plan.
  `GLM-4.7-Flash`, `GLM-4.5-Flash` and `GLM-4.6V-Flash` show a price of "Free" for input,
  cached input and output. `GLM-5.3-Flash` has a limited-time 50 percent credit discount
  from Nov 24 to Dec 24.
- **Claude access**: None. It substitutes GLM for Claude. Today the shipped default mapping
  is GLM-5.3-Flash for opus, sonnet and haiku, and the docs recommend `glm-5.4[1m]` for the
  opus and sonnet tiers.
- **Integration surface**: HTTP API only (Anthropic Messages). Any Anthropic client works.
- **Headless invocation**: Use Claude Code itself, for example
  `ANTHROPIC_BASE_URL=https://api.z.ai/api/anthropic ANTHROPIC_AUTH_TOKEN=$KEY claude -p "hi"`.
  Z.ai also ships `npx @z_ai/coding-helper` to write the settings file for you.
- **Auth storage**: API key in `~/.claude/settings.json` under `env.ANTHROPIC_AUTH_TOKEN`, or
  in the shell. Z.ai keys are made at `z.ai/manage-apikey/apikey-list`.
- **Quota-exhausted signal**: `HTTP 429`. GLM error codes exist (`1302` rate limit, `1113`
  insufficient balance) but I could not confirm them against a live response, so treat the
  exact code as `UNVERIFIED`. Detection on status code alone is safe.
- **Platforms + install**: Any OS. Client side needs Node 18+ or the native Claude Code
  installer.
- **ToS / automation risk**: Low. Z.ai sells this use case openly. The risk is account-level:
  one subscription is one person. Sharing the key across machines or people is a
  subscription breach. Do not run parallel fan-out on one key, because the 5-hour bucket is
  per account.
- **Gotchas**: The coding plan endpoint and the standard API endpoint are different hosts
  (`/api/anthropic` vs `/api/coding/paas/v4`). A coding-plan key on the wrong host returns
  401. Also set `API_TIMEOUT_MS=3000000`, because GLM long tasks exceed the default.
- **Sources**: https://docs.z.ai/devpack/tool/claude , https://docs.z.ai/devpack/overview ,
  https://docs.z.ai/guides/overview/pricing , https://docs.z.ai/devpack/latest-model

## A2. Z.ai / BigModel free GLM-Flash models

- **Name / URL / repo**: Z.ai open platform, https://z.ai/model-api . China sibling is
  BigModel, https://open.bigmodel.cn
- **Kind**: free model API
- **Signup tier**: T1 (email or phone). The China platform may require a phone number, which
  would make it T2 for non-Chinese users.
- **Free quota**: Per-token price of zero for `GLM-4.7-Flash`, `GLM-4.5-Flash` and
  `GLM-4.6V-Flash`. No published request cap on the pricing page. Rate limits exist but are
  not published as a number. Checked 2026-12-12.
- **Free models**: `GLM-4.7-Flash`, `GLM-4.5-Flash`, `GLM-4.6V-Flash`.
- **Claude access**: None. It is a Claude substitute.
- **Integration surface**: HTTP API only, both OpenAI-style and Anthropic-style hosts.
- **Headless invocation**: `claude -p "..."` with `ANTHROPIC_BASE_URL` set, or any
  OpenAI-compatible client against `/api/paas/v4`.
- **Auth storage**: API key, same as A1.
- **Quota-exhausted signal**: `429`. `UNVERIFIED` exact body.
- **Platforms + install**: Any OS, HTTP only.
- **ToS / automation risk**: Low. Free models are meant for programmatic use.
- **Gotchas**: I did not verify that the free Flash models are served on the
  `/api/anthropic` host. The pricing page lists them on the general API. A supervisor should
  probe one `/v1/messages` call per model before trusting it. Free Flash models are also
  weaker than GLM-5.x, so treat them as last-resort capacity, not as a Claude replacement.
- **Sources**: https://docs.z.ai/guides/overview/pricing

## A3. Moonshot Kimi (Anthropic Messages endpoint)

- **Name / URL / repo**: Kimi API Platform, https://platform.kimi.ai , endpoint
  `https://api.moonshot.ai/anthropic`
- **Kind**: free model API vendor, paid
- **Signup tier**: T1 (email). Pay-as-you-go needs a top-up, so real usage is T2.
- **Free quota**: No standing free tier found on the platform pages I fetched. Kimi sells a
  "Kimi Code" subscription separately. Treat the free tier as none, and mark any claim of
  free Kimi tokens as `UNVERIFIED`.
- **Free models**: None confirmed. Paid models are `kimi-k3.1-pro`,
  `kimi-k3.1-pro-highspeed` and `kimi-k3`.
- **Claude access**: None.
- **Integration surface**: HTTP API only. Both OpenAI format (`/v1`) and Anthropic Messages
  (`/anthropic`) exist. Moonshot publishes a full Claude Code guide.
- **Headless invocation**: `claude -p "..."` with the settings block from their guide. Their
  own verification command is
  `curl https://api.moonshot.ai/anthropic/v1/messages -H "Authorization: Bearer $MOONSHOT_API_KEY" -H "Content-Type: application/json" -d '{"model":"kimi-k3","max_tokens":1,"messages":[{"role":"user","content":"hi"}]}'`.
- **Auth storage**: `ANTHROPIC_AUTH_TOKEN` in `~/.claude/settings.json`. Moonshot warns that
  a leftover `ANTHROPIC_API_KEY` conflicts with it. Also `MOONSHOT_API_KEY` for their SDKs.
- **Quota-exhausted signal**: `401` for a key/host mismatch. Balance and rate errors are
  `429` and `402`. Exact bodies `UNVERIFIED`.
- **Platforms + install**: Any OS. HTTP only.
- **ToS / automation risk**: Low. The vendor documents Claude Code use.
- **Gotchas**: Their guide publishes a cleanup script for stale `ANTHROPIC_*` keys in
  `~/.claude/settings.json` and in shell rc files. That is a real failure mode for a load
  balancer that swaps providers: a stale `env` block wins over your exports. Also note
  `CLAUDE_CODE_EFFORT_LEVEL=max` is recommended, and K3 always thinks.
- **Sources**: https://platform.kimi.ai/docs/guide/claude-code-kimi ,
  https://platform.kimi.ai/docs (quickstart), https://platform.kimi.ai/docs/api/messages

## A4. DeepSeek Anthropic endpoint

- **Name / URL / repo**: DeepSeek, https://platform.deepseek.com , endpoint
  `https://api.deepseek.com/anthropic`
- **Kind**: free model API vendor, paid and very cheap
- **Signup tier**: T1 (email). T2 for real use because you must add credit.
- **Free quota**: No standing free tier. DeepSeek has run promotional free periods before,
  but nothing on the current docs. `UNVERIFIED` for any current grant.
- **Free models**: None. Paid models are `deepseek-v4-pro` and `deepseek-flash`.
- **Claude access**: None, but it does something useful: it accepts Claude model names and
  maps them. `claude-opus*` maps to `deepseek-v4-pro` (billed at V4 Pro price), and
  `claude-sonnet*` and `claude-haiku*` map to `deepseek-flash`. Unknown non-`claude` names
  return 400.
- **Integration surface**: HTTP API only. Anthropic Messages, OpenAI chat, and Responses.
- **Headless invocation**: `ANTHROPIC_BASE_URL=https://api.deepseek.com/anthropic
  ANTHROPIC_API_KEY=$KEY claude -p "hi"`. Auth accepts either `x-api-key` or
  `Authorization: Bearer`.
- **Auth storage**: `ANTHROPIC_API_KEY` (note: not `AUTH_TOKEN` here) or bearer token.
- **Quota-exhausted signal**: `402` for insufficient balance, `429` for rate limit, `400` for
  an unsupported model name. The docs confirm the 400 model behaviour. Exact 402/429 strings
  are `UNVERIFIED`.
- **Platforms + install**: Any OS, HTTP only.
- **ToS / automation risk**: Low. Documented integration.
- **Gotchas**: The model-name mapping is the killer feature for a load balancer. You can
  leave Claude Code configured with `claude-sonnet-*` names and DeepSeek will route them.
  Caveats from the docs: `cache_control` is ignored, `thinking.budget_tokens` is ignored,
  `deepseek-v4-pro` cannot process images (it substitutes `[Unsupported Image]`), and
  thinking mode requires you to send back the full assistant content array including
  thinking blocks or you get a 400.
- **Sources**: https://api-docs.deepseek.com/guides/anthropic_api

## A5. MiniMax Anthropic endpoint

- **Name / URL / repo**: MiniMax, https://platform.minimax.io , endpoint
  `https://api.minimax.io/anthropic`
- **Kind**: free model API vendor, paid, with an "M Plan" coding subscription
- **Signup tier**: T1 (email). T2 for the M Plan or for top-up.
- **Free quota**: None found. Today the pricing page lists only pay-as-you-go
  (M4 at 0.80/3.10 USD per M tokens, M3.1-Flash at 0.15/0.60) and the M Plan subscription.
  The old "M2 free for a limited time" promotion is gone from the docs I fetched.
  Checked 2026-12-12.
- **Free models**: None on a free tier. Paid: `MiniMax-M4`, `MiniMax-M3.1-Flash`.
- **Claude access**: None.
- **Integration surface**: HTTP API only. Anthropic Messages and OpenAI format.
- **Headless invocation**: Their setup wizard is `npx -y mmx-cli@latest agent setup`. Manual
  path is the standard `ANTHROPIC_BASE_URL` plus `ANTHROPIC_AUTH_TOKEN` in
  `~/.claude/settings.json`, with `MiniMax-M4[1m]` for every tier.
- **Auth storage**: `ANTHROPIC_AUTH_TOKEN` in `~/.claude/settings.json`. Their docs warn to
  `unset ANTHROPIC_AUTH_TOKEN` and `unset ANTHROPIC_BASE_URL` from the shell first, because
  shell exports beat the file.
- **Quota-exhausted signal**: `429`. `UNVERIFIED` exact body.
- **Platforms + install**: Any OS. Node 18+ for the wizard.
- **ToS / automation risk**: Low for the documented path. The M Plan is one seat.
- **Gotchas**: Thinking is always on for M4 and cannot be disabled. `MAX_THINKING_TOKENS=0`
  and `alwaysThinkingEnabled: false` have no effect. That matters for a load balancer that
  wants cheap, fast calls: you cannot get them here. Recommended window is 512K
  (`CLAUDE_CODE_AUTO_COMPACT_WINDOW=524288`), not 1M.
- **Sources**: https://platform.minimax.io/docs/m-plan/claude-code ,
  https://platform.minimax.io/docs/pricing/overview ,
  https://platform.minimax.io/docs/api-reference/text-anthropic-api

## A6. Alibaba Cloud Model Studio (Qwen) Anthropic endpoints, with a real free quota

- **Name / URL / repo**: Alibaba Cloud Model Studio (Bailian), https://modelstudio.console.alibabacloud.com
  Docs: https://www.alibabacloud.com/help/en/model-studio/claude-code
- **Kind**: free model API vendor with a free new-user quota, plus paid plans
- **Signup tier**: T2. Signup needs a full Alibaba Cloud account with completed account
  information, and the console states that from 2026-09-15 you must complete account
  information before activation. This normally means identity verification.
- **Free quota**: **1,000,000 tokens per model, valid 90 days**, Singapore region only. Each
  model and each dated snapshot has its own independent bucket. Quota is not shared across
  models and does not refresh. Separate OAuth quota: **2,000 calls per day**, which is the
  Alibaba side of the Qwen Code OAuth free tier. Checked 2026-12-12.
- **Free models**: Whatever currently carries an unexpired free bucket. Several model
  families had their free quota removed on 2026-11-15 and 2026-11-19 (`qwen3.7-flash`,
  `qwen3.7-max`, `deepseek-v4.1-flash-1017`, `qwen3.8-max-0902`, `deepseek-v4-pro`,
  `kimi-k3`). So the free set is volatile. The console model page is the only reliable
  answer at runtime.
- **Claude access**: None.
- **Integration surface**: HTTP API only. There are three separate Anthropic hosts, and each
  needs its own key type:
  - Token Plan: `https://token-plan.ap-southeast-1.maas.aliyuncs.com/apps/anthropic`
  - Pay-as-you-go: `https://dashscope-intl.aliyuncs.com/apps/anthropic` (older docs also
    show `https://{WorkspaceId}.ap-southeast-1.maas.aliyuncs.com/apps/anthropic`)
  - Coding Plan: `https://coding-intl.dashscope.aliyuncs.com/apps/anthropic`
- **Headless invocation**: `claude -p "Hello"` after export, or the settings-file form. Their
  own smoke test is literally `claude -p "Hello"`.
- **Auth storage**: `ANTHROPIC_AUTH_TOKEN` in `~/.claude/settings.json`. Alibaba also
  documents setting `hasCompletedOnboarding: true` in `~/.claude.json` to skip Anthropic
  login. ModelStudio CLI is a separate `npm install -g bailian-cli`.
- **Quota-exhausted signal**: **This is the best-documented signal in the lane.** With "Free
  Quota Only" enabled, the service stops and returns **HTTP 403 with error code
  `AllocationQuota.FreeTierOnly`**. Without that switch, billing silently flips to
  pay-as-you-go, which is the dangerous case. Enable Free Quota Only before you automate.
  Also note the docs say quota display lags by minutes, so a supervisor must not trust the
  console number for a live decision.
- **Platforms + install**: Any OS. HTTP only. IDE plugins (Cline, CodeBuddy) burn quota fast
  because they resend full context; the docs say so explicitly.
- **ToS / automation risk**: Low for the API. One free quota per identity, and the docs say a
  second account with the same ID, phone or email will not get another quota. Multi-account
  farming is therefore explicitly blocked, not just discouraged.
- **Gotchas**: Three hosts, three key types, and a mismatch gives `401 invalid_api_key`. The
  legacy `https://dashscope-intl.aliyuncs.com/api/v2/apps/claude-code-proxy` host only serves
  retired models. The Anthropic host has no `/v1/models` endpoint, so a health check that
  probes model lists will get a 404 and wrongly mark the provider dead. Mode `auto` can break
  on the Token Plan host because the classifier call fails with "Not run · auto mode's check
  had no usable answer".
- **Sources**: https://www.alibabacloud.com/help/en/model-studio/claude-code ,
  https://www.alibabacloud.com/help/en/model-studio/new-free-quota

## A7. Qwen Code OAuth free tier

- **Name / URL / repo**: Qwen Code CLI, https://github.com/QwenLM/qwen-code
- **Kind**: CLI agent with a free OAuth quota
- **Signup tier**: T1 (a Qwen or Alibaba account through OAuth device flow). No card.
- **Free quota**: **2,000 calls per day** through OAuth authentication. This is stated in the
  Alibaba free-quota FAQ as a separate bucket from API-key quotas. Checked 2026-12-12.
- **Free models**: `qwen3-coder-plus` class models (the exact current list moves; the OAuth
  path serves the coding models).
- **Claude access**: None.
- **Integration surface**: CLI agent. It has its own headless mode (`qwen -p`). It is not an
  Anthropic endpoint by itself, but it is the cheapest way to reach Qwen models with no card.
- **Headless invocation**: `qwen -p "..."` (`UNVERIFIED` exact flag set today; the CLI has
  changed its flags across versions).
- **Auth storage**: OAuth token cached in the user config directory after `qwen` first run.
- **Quota-exhausted signal**: `429` from the OAuth path. The daily reset is UTC-based.
  Exact string `UNVERIFIED`.
- **Platforms + install**: macOS, Linux, Windows. `npm install -g @qwen-code/qwen-code` or
  `npx`. (`UNVERIFIED` current package name for 2026.)
- **ToS / automation risk**: Low to medium. The 2,000/day OAuth quota is meant for the Qwen
  Code client. Driving it headlessly is the normal use. Mass account creation is not.
- **Gotchas**: OAuth quota is invisible in the Model Studio console quota page. A supervisor
  that reads console quota will think the account has zero free capacity when it actually has
  2,000 calls. Use the monitoring page instead.
- **Sources**: https://www.alibabacloud.com/help/en/model-studio/new-free-quota (OAuth
  section), https://github.com/QwenLM/qwen-code

## A8. OpenRouter "Anthropic Skin"

- **Name / URL / repo**: OpenRouter, https://openrouter.ai , base `https://openrouter.ai/api`
- **Kind**: proxy/router and model marketplace
- **Signup tier**: T1 for an account. Free models need no payment. Paid models need credit.
- **Free quota**: Free model variants (IDs ending in `:free`) are capped at **20 requests per
  minute**, and **50 requests per day** if lifetime credit purchased is under 10 USD, or
  **1,000 requests per day** at 10 USD or more. Checked 2026-12-12.
- **Free models**: Many open models carry `:free` variants. **No Claude model is free.**
- **Claude access**: Paid only. Claude Fable, Opus, Sonnet and Haiku families are listed with
  normal pricing. Note the 2026 naming: `anthropic/claude-fable-5.2`,
  `anthropic/claude-opus-5.5`, `anthropic/claude-sonnet-5[1m]`, `anthropic/claude-haiku-latest`.
- **Integration surface**: HTTP API, Anthropic-compatible. No local proxy needed.
- **Headless invocation**: Their documented env set is
  `ANTHROPIC_BASE_URL=https://openrouter.ai/api`, `ANTHROPIC_AUTH_TOKEN=$OPENROUTER_API_KEY`,
  `ANTHROPIC_API_KEY=""`, then `claude`. Optional
  `CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY=1` for the model picker.
- **Auth storage**: OpenRouter key, usually in shell profile or `apiKeyHelper`. Anthropic's
  cached OAuth login must be removed with `/logout` first, or you get auth conflicts.
- **Quota-exhausted signal**: `402` for credit limits (with `error.metadata.limit_source`),
  `403` for budget limits, `429` for rate limits with `X-RateLimit-*` headers and a
  `free_model_daily_requests` object on `GET /api/v1/key`. This is one of the cleanest
  machine-readable quota surfaces of any provider.
- **Platforms + install**: Any OS, HTTP only.
- **ToS / automation risk**: Low. OpenRouter explicitly documents Claude Code use. Their own
  docs say extra accounts and extra keys do not raise rate limits, because limits are global.
- **Gotchas**: Use `/api`, not `/api/v1`. Claude Code appends `/v1/messages`, so `/api/v1`
  becomes `/api/v1/v1/messages` and 404s. Free `:free` models are mostly not
  Anthropic-compatible in practice; OpenRouter warns that Claude Code is only guaranteed
  with the Anthropic first-party provider. A load balancer should treat OpenRouter free
  models as an OpenAI-path provider, not an Anthropic-path one.
- **Sources**: https://openrouter.ai/docs/guides/guides/claude-code-integration ,
  https://openrouter.ai/docs/api-reference/limits

## A9. Anthropic first-party API (baseline, no free tier)

- **Name / URL / repo**: Anthropic API, https://platform.claude.com
- **Kind**: free model API? No. Paid API.
- **Signup tier**: T2. Account plus prepaid credit. There is no free inference allowance.
- **Free quota**: None. Promotional credits appear occasionally for new accounts in some
  regions and are `UNVERIFIED`.
- **Free models**: None.
- **Claude access**: All of them, paid.
- **Integration surface**: HTTP API (native), plus the Claude Agent SDK.
- **Headless invocation**: `claude -p "..." --output-format stream-json` for the CLI. The
  Agent SDK is the programmatic route.
- **Auth storage**: `ANTHROPIC_API_KEY`, or the OAuth login from `/login`, stored on macOS in
  the Keychain item `Claude Code-credentials`, and elsewhere in `~/.claude/.credentials.json`.
- **Quota-exhausted signal**: `429` with `anthropic-ratelimit-*` headers, and `400` with
  `credit balance is too low` when out of credit. The credit string is well known but
  `UNVERIFIED` today.
- **Platforms + install**: macOS, Linux, Windows. `curl -fsSL https://claude.ai/install.sh | bash`,
  `irm https://claude.ai/install.ps1 | iex` on Windows, or `npm install -g @anthropic-ai/claude-code`.
- **ToS / automation risk**: The API itself is fine. Using a Claude Pro or Max **subscription**
  OAuth token as an API key is not. Anthropic's consumer terms forbid automated access, and
  the subscription is licensed to one person for use in the official clients.
- **Gotchas**: This is the only provider where "free" requires an outside subsidy, meaning
  cloud credits, a startup program, or a third-party bundle.
- **Sources**: https://code.claude.com/docs/en/llm-gateway-connect ,
  https://openrouter.ai/docs/guides/guides/claude-code-integration (for the keychain detail)

---

# Part B: Routers and proxies

Two very different kinds of tool live in this part. Read the risk note for each.

- **Type 1: legitimate multi-provider gateways.** They hold API keys you own and translate
  protocols. Risk is low.
- **Type 2: credential reuse proxies.** They take the OAuth token from a desktop product
  (Kiro, Copilot, Antigravity, Gemini CLI, Windsurf, Claude Code itself) and expose it as an
  API. Risk is high, and in most cases the risk is a ban of the account that issued the
  token.

A general rule for Type 2, stated once here and not repeated in full for each entry: the
service that issued the seat licenses it to one human, for use in that product's own client.
Running the token through a proxy does three things at once. It uses the service outside its
client. It usually defeats per-client telemetry and rate accounting. And it turns one seat
into unlimited API capacity for any number of downstream agents. Every major vendor's terms
cover at least one of those. Sanctions range from silent token revocation to permanent ban.
Where I found a specific vendor statement, I quote it in the entry.

## B1. Claude Code Router (CCR), musistudio

- **Name / URL / repo**: https://github.com/musistudio/claude-code-router , npm
  `@musistudio/claude-code-router` **3.1.6**, 38,578 stars, last push 2026-11-21
- **Kind**: proxy/router, plus desktop control plane
- **Signup tier**: T0. No account. It runs locally.
- **Free quota**: N/A. It is a gateway. Quota comes from whichever provider you attach.
- **Free models**: Whatever the attached providers give. Native support for OpenAI Chat and
  Responses, Anthropic Messages, Gemini, OpenRouter, DeepSeek, SiliconFlow, Moonshot,
  Kimi Code, Mistral, Z.AI, Bailian and custom compatible endpoints.
- **Claude access**: Indirect. It can route Claude Code to any provider, and it can route
  other agents to Claude if you hold a key.
- **Integration surface**: HTTP API on localhost. Claude Code points `ANTHROPIC_BASE_URL` at
  it. It also manages Codex, Grok CLI, Kimi CLI, Kilo Code, OpenCode, Pi, ZCode, WorkBuddy and
  Claude Design.
- **Headless invocation**: Start the router, then `claude -p "..."` with the base URL set to
  the local port.
- **Auth storage**: Provider keys in `~/.claude-code-router/config.json`. Credential pools and
  key rotation are supported.
- **Quota-exhausted signal**: CCR retries and falls through an ordered fallback list, so it
  absorbs the upstream signal. A supervisor should read CCR's own request log, resolved
  route, latency and account status rather than parse upstream errors.
- **Platforms + install**: macOS, Linux, Windows. npm, plus a desktop app release.
- **ToS / automation risk**: Low for Type 1 use. Note that CCR also supports "credential
  pools" and account rotation. If you point that at subscription seats, the risk becomes the
  Type 2 risk of the seat vendor.
- **Gotchas**: This is the most mature option and the best fit for a load balancer's control
  plane, because it already models "ordered fallback models", "credential pools" and "account
  status". Its 38K stars make it the de facto standard.
- **Sources**: https://github.com/musistudio/claude-code-router (README fetched raw), npm view

## B2. claude-code-proxy, 1rgs

- **Name / URL / repo**: https://github.com/1rgs/claude-code-proxy , 3,774 stars, last push
  2026-06-23
- **Kind**: proxy/router (Anthropic to OpenAI translation)
- **Signup tier**: T0.
- **Free quota**: N/A.
- **Free models**: Whatever OpenAI-compatible backend you attach.
- **Claude access**: No. It is the reverse direction: it lets Claude Code run on
  OpenAI-format models.
- **Integration surface**: HTTP API on localhost.
- **Headless invocation**: Run the proxy, set `ANTHROPIC_BASE_URL=http://localhost:8082`,
  then `claude -p`.
- **Auth storage**: `.env` file with `OPENAI_API_KEY` and optional `OPENAI_BASE_URL`.
- **Quota-exhausted signal**: Passes upstream `429` through. `UNVERIFIED` exact mapping.
- **Platforms + install**: Python, any OS. `uv` or pip.
- **ToS / automation risk**: Low. It only translates protocols between keys you own.
- **Gotchas**: It is the reference implementation of the idea, so many forks cite it. It has
  not been pushed since June 2026, so treat it as semi-maintained. Prefer CCR or LiteLLM for
  production.
- **Sources**: https://github.com/1rgs/claude-code-proxy , gh api repo metadata

## B3. anthropic-proxy, maxnowack

- **Name / URL / repo**: https://github.com/maxnowack/anthropic-proxy , 415 stars, last push
  2025-04-28
- **Kind**: proxy/router (Anthropic to OpenAI/OpenRouter)
- **Signup tier**: T0.
- **Free quota**: N/A.
- **Free models**: Any OpenRouter model, including the `:free` set.
- **Claude access**: No.
- **Integration surface**: HTTP API on localhost.
- **Headless invocation**: Run it, point `ANTHROPIC_BASE_URL` at it, then `claude`.
- **Auth storage**: `OPENROUTER_API_KEY` env var.
- **Quota-exhausted signal**: Passes through OpenRouter's `402` and `429`.
- **Platforms + install**: Node, any OS. `npm install -g anthropic-proxy`.
- **ToS / automation risk**: Low.
- **Gotchas**: Last push April 2025, so it predates most of this year's model naming. Expect
  to patch model IDs. Use it only if you need a 20-line reference, not for production.
- **Sources**: https://github.com/maxnowack/anthropic-proxy , gh api metadata

## B4. y-router, luohy15

- **Name / URL / repo**: https://github.com/luohy15/y-router , 382 stars, last push 2026-01-11
- **Kind**: proxy/router (Cloudflare Worker, Anthropic to OpenRouter)
- **Signup tier**: T0 to self-host. Hosted instance needs a Cloudflare account (T1).
- **Free quota**: N/A.
- **Free models**: Any OpenRouter model.
- **Claude access**: No.
- **Integration surface**: HTTP API, deployable as a Cloudflare Worker, so it can be a public
  HTTPS endpoint with no local process.
- **Headless invocation**: Point `ANTHROPIC_BASE_URL` at the worker URL, then `claude`.
- **Auth storage**: OpenRouter key passed as the bearer token.
- **Quota-exhausted signal**: Upstream OpenRouter errors pass through.
- **Platforms + install**: Any OS. Worker deploy with `wrangler`.
- **ToS / automation risk**: Low, but a public deployment is an open relay unless you add
  auth. Do not run it open.
- **Gotchas**: Edge-hosted, so it survives sleep and needs no local port. That makes it a nice
  failover target for a CLI supervisor. It is single-purpose (OpenRouter only) and has not
  been pushed since January 2026.
- **Sources**: https://github.com/luohy15/y-router , gh api metadata

## B5. LiteLLM Proxy

- **Name / URL / repo**: https://github.com/BerriAI/litellm , npm `litellm` **0.12.0** (the JS
  shim), Python package is the real one, 64,993 stars, last push 2026-12-12 (today)
- **Kind**: proxy/router, LLM gateway
- **Signup tier**: T0.
- **Free quota**: N/A. It is infrastructure.
- **Free models**: Over 100 providers, including every Anthropic-compatible endpoint in Part A.
- **Claude access**: Yes, a proxy can expose Claude models with routing, budgets and key
  management. It does not create free Claude. It only manages paid Claude well.
- **Integration surface**: HTTP API. Exposes Anthropic `/v1/messages` and OpenAI routes, plus
  cost tracking, guardrails, load balancing and logging.
- **Headless invocation**: `litellm --config config.yaml`, then point any client at the proxy.
- **Auth storage**: `config.yaml` with `model_list` entries holding keys, or env-var
  references. Virtual keys are issued by LiteLLM itself.
- **Quota-exhausted signal**: Per-model `429` and budget-exceeded errors, normalized into one
  shape. This normalization is its main value for a supervisor.
- **Platforms + install**: Any OS. Docker image, pip, or the Rust core.
- **ToS / automation risk**: Low. It is a standard enterprise gateway.
- **Gotchas**: Heavy for a 7GB laptop. The Rust core is fast, but the Python proxy pulls a
  large dependency set. It is the right choice if you want budgets, virtual keys and audit
  logs, and the wrong choice if you want a 5MB single binary.
- **Sources**: https://github.com/BerriAI/litellm , npm view

## B6. CLIProxyAPI, router-for-me

- **Name / URL / repo**: https://github.com/router-for-me/CLIProxyAPI , 60,525 stars, last
  push 2026-12-12 (today)
- **Kind**: credential-reuse proxy. **Type 2.**
- **Signup tier**: T0 to run. It needs at least one upstream account.
- **Free quota**: N/A directly. It inherits the quota of the wrapped account.
- **Free models**: Whatever the wrapped accounts expose. The README names Kimi (K3.1 Pro and
  K3 through OAuth or API), OpenAI GPT-6 (including Codex OAuth), Anthropic Claude (Fable 5.1,
  Opus 5.5, Sonnet 5.5, Haiku 5.5), Google Gemini (API, AI Studio, Vertex AI, Gemini CLI and
  Antigravity accounts), xAI Grok 4.7, Meta Muse through Muse Code login, and Devin models
  through `--devin-login`.
- **Claude access**: Yes, but only through an account you already have. The README states that
  Antigravity's Claude models are limited to paid Google AI Pro, Ultra and Enterprise, which
  matches Google's own docs. So for Claude, this proxy is an access-shape change, not a free
  source.
- **Integration surface**: HTTP API exposing OpenAI (including Responses), Gemini, Claude and
  Codex compatible routes. It also has a desktop client (EasyCLIProxyAPI).
- **Headless invocation**: Run the server, then point Claude Code or any SDK at its local
  port.
- **Auth storage**: OAuth tokens captured from each CLI's own login, stored in the proxy's
  config/auth directory. Multi-account pools are a first-class feature.
- **Quota-exhausted signal**: Upstream status codes are passed through per account, and the
  proxy rotates accounts. A supervisor should treat "all accounts exhausted" as a derived
  state, not a single error.
- **Platforms + install**: Go single binary, all OS, plus Docker.
- **ToS / automation risk**: **High.** This is the canonical Type 2 tool. It exists to turn
  subscription CLI logins into a shared API. That is account sharing and client substitution
  at the same time. Expect: silent OAuth revocation, then account suspension. Antigravity and
  Gemini seats are Google accounts, so a ban hits the whole Google account. The README itself
  carries sponsor links to grey-market relay services, which tells you the intended market.
- **Gotchas**: The 60K star count makes it look authoritative. It is popular, not sanctioned.
  If freecode supports it, put it behind an explicit opt-in and a warning, and never enable
  multi-account rotation by default.
- **Sources**: https://github.com/router-for-me/CLIProxyAPI (README raw), gh api metadata

## B7. copilot-api, ericc-ch

- **Name / URL / repo**: https://github.com/ericc-ch/copilot-api , npm **0.7.0**, 4,166 stars,
  last push 2025-11-10
- **Kind**: credential-reuse proxy. **Type 2.**
- **Signup tier**: T1 for the GitHub account. Copilot Free is enough to start; paid Copilot
  gives premium models.
- **Free quota**: Inherits Copilot's. Copilot Free has an AI-credit allowance and 2,000
  completions per month, and model choice is auto only.
- **Free models**: Whatever your Copilot plan exposes. The proxy presents them as
  OpenAI-compatible and Anthropic-compatible endpoints.
- **Claude access**: Only if your Copilot plan includes Claude models. Copilot Free does not
  let you select one.
- **Integration surface**: HTTP API, both OpenAI and Anthropic shapes. Explicitly "usable
  with Claude Code".
- **Headless invocation**: `npx copilot-api@latest start`, then point Claude Code at it.
- **Auth storage**: GitHub OAuth device flow. The token is stored in a local file
  (`~/.local/share/copilot-api` on Linux by default).
- **Quota-exhausted signal**: `429` with a premium-request message. Exact string `UNVERIFIED`.
- **Platforms + install**: Node 18+, any OS. `npx` or global npm.
- **ToS / automation risk**: **High.** GitHub's terms limit Copilot to the supported
  clients, and the Copilot subscription is per seat. Driving it from an API is outside the
  licence. GitHub has the telemetry to see it. Last push November 2025 means it may already
  be broken against current Copilot auth.
- **Gotchas**: Because Copilot Free cannot select a model, the free path has little value for
  a Claude-seeking supervisor. The paid path is the interesting one, and that is exactly the
  path with the ban risk.
- **Sources**: https://github.com/ericc-ch/copilot-api , npm view,
  https://docs.github.com/en/copilot/get-started/plans

## B8. Kiro Gateway, jwadow

- **Name / URL / repo**: https://github.com/jwadow/kiro-gateway , 2,369 stars, last push
  2026-05-18
- **Kind**: credential-reuse proxy. **Type 2.**
- **Signup tier**: T1 for a Kiro Builder ID. The proxy then reuses that login.
- **Free quota**: Inherits Kiro Free, which is 50 credits per month.
- **Free models**: The README's "free list" is **Claude Sonnet 4.5, Claude Haiku 4.5, Claude
  Sonnet 4**, plus GLM-5, DeepSeek-V3.2, MiniMax M2.5/M2.1 and Qwen3-Coder-Next. It states
  plainly that **Claude Opus 4.5 was removed from the free tier on 2026-01-17**. That is a
  clean, dated confirmation of how fast this changes.
- **Claude access**: Yes, real Claude Sonnet and Haiku, capped by Kiro credits.
- **Integration surface**: HTTP API with **native `/v1/messages`** plus OpenAI-compatible
  routes. Works with Claude Code, OpenCode, Cline, Roo, Kilo, Cursor, Continue, OpenAI SDK.
- **Headless invocation**: `python main.py --port 8000`, then point Claude Code at it.
- **Auth storage**: Kiro IDE credentials JSON, or Kiro CLI AWS SSO (Builder ID or corporate
  OIDC). Read from a configured path or `.env`.
- **Quota-exhausted signal**: Retries on 403, 429 and 5xx, then surfaces the error. Kiro
  itself returns `429` when credits run out. `UNVERIFIED` exact body.
- **Platforms + install**: Python 3.10+, Docker. AGPL v3.
- **ToS / automation risk**: **High.** AWS and Kiro terms cover this. The token belongs to a
  Builder ID that AWS can revoke. AGPL also matters if you bundle it: a CLI that ships it must
  respect the licence.
- **Gotchas**: It supports multi-account failover and SOCKS5 proxying, which is exactly the
  shape that gets accounts banned in a batch. It also normalises model names, so
  `claude-sonnet-4-5`, `claude-sonnet-4.5` and dated IDs all work. That is genuinely useful
  for a load balancer.
- **Sources**: https://github.com/jwadow/kiro-gateway (README raw), gh api metadata

## B9. kiro2cc-proxy and kirocc (Kiro for Claude Code)

- **Name / URL / repo**: https://github.com/TsinHzl/kiro2cc-proxy , 374 stars, last push
  2026-12-12. Also https://github.com/d-kuro/kirocc , 86 stars, last push 2026-12-06
- **Kind**: credential-reuse proxy. **Type 2.**
- **Signup tier**: T1 (Kiro account).
- **Free quota**: Inherits Kiro Free (50 credits per month).
- **Free models**: kiro2cc-proxy advertises "all models Kiro supports", naming Claude Fable
  5.2, Opus 5.5, Sonnet 5.5 and 5, Haiku 5.5, GPT-5.6, Kimi K3 and Grok 4.7. Treat that list
  as aspirational: Kiro's own pricing page grants only open-weight models plus Claude Sonnet
  4.5 on Free, so most of those names require a paid Kiro tier.
- **Claude access**: Yes, through Kiro, bounded by credits.
- **Integration surface**: HTTP API, Anthropic-compatible (kiro2cc-proxy also does Codex).
  kirocc relays Anthropic Messages requests to the Kiro backend using Kiro CLI credentials.
- **Headless invocation**: Run the local server, point `ANTHROPIC_BASE_URL` at it.
- **Auth storage**: Kiro CLI credentials on disk.
- **Quota-exhausted signal**: `429` from Kiro, surfaced by the proxy. `UNVERIFIED`.
- **Platforms + install**: Go or Python depending on the fork. All OS.
- **ToS / automation risk**: **High**, same class as B8.
- **Gotchas**: kiro2cc-proxy claims prefix caching support, which is rare in this class and
  materially changes cost per turn. It is also the youngest of the Kiro proxies, so expect
  churn.
- **Sources**: https://github.com/TsinHzl/kiro2cc-proxy , https://github.com/d-kuro/kirocc ,
  gh api search, https://kiro.dev/pricing/

## B10. antigravity-claude-proxy, badrisnarayanan

- **Name / URL / repo**: https://github.com/badrisnarayanan/antigravity-claude-proxy ,
  4,139 stars, last push 2026-12-07
- **Kind**: credential-reuse proxy. **Type 2.**
- **Signup tier**: T1 (Google account) and T2 in practice, because Claude on Antigravity needs
  paid Google AI Pro or Ultra, and paid Pro needs a card.
- **Free quota**: Inherits Antigravity. Free tier gets a weekly-refreshing Gemini 4 Hydrogen
  quota. Claude is not in it.
- **Free models**: Gemini 4 Hydrogen on free. Claude Sonnet 5.5 and Opus 5.5 only on paid
  Google AI Pro (non-trial), Ultra, or Enterprise.
- **Claude access**: Only on a paid Google plan, per both this repo and Google's own docs.
  So this is not a free-Claude path today, despite the name.
- **Integration surface**: HTTP API, Anthropic-compatible, also stated as usable from
  OpenClaw.
- **Headless invocation**: Run the proxy, point Claude Code at it.
- **Auth storage**: Antigravity OAuth token on disk.
- **Quota-exhausted signal**: Google returns quota errors from the Cloud Code backend. The
  proxy surfaces them. Exact strings `UNVERIFIED`.
- **Platforms + install**: Node, any OS.
- **ToS / automation risk**: **High.** Google's terms forbid using Antigravity credentials
  outside Antigravity, and the Antigravity docs explicitly limit Claude to paid plans. A
  proxy that serves Claude from a free account is either broken or is doing something the
  vendor did not intend.
- **Gotchas**: The repo description says it exposes "Antigravity provided claude / gemini
  models". A load balancer must not assume that means free Claude. It must check the actual
  plan entitlement.
- **Sources**: https://github.com/badrisnarayanan/antigravity-claude-proxy , gh api search,
  https://antigravity.google/docs/models

## B11. WindsurfAPI, dwgx

- **Name / URL / repo**: https://github.com/dwgx/WindsurfAPI , 3,159 stars, last push
  2026-12-12
- **Kind**: credential-reuse proxy. **Type 2.**
- **Signup tier**: T1 for a Windsurf or Devin account. T2 for the models that matter.
- **Free quota**: Inherits the Windsurf/Devin Free plan: "light quota to code with agents,
  limited model availability, unlimited inline edits and unlimited tab completions".
- **Free models**: The repo advertises 100+ models (Claude, GPT, Gemini, DeepSeek, Kimi, GLM,
  SWE). The plan page says premium models are Pro-only. So the free surface is SWE-class, not
  Claude.
- **Claude access**: Paid Pro and above. Note the branding change: `windsurf.com/pricing` now
  serves the Devin pricing page, because Cognition owns Windsurf. The agent app is "Devin
  Desktop".
- **Integration surface**: HTTP API in three shapes at once: OpenAI, Anthropic and Gemini.
  Explicitly for Claude Code, Cline and Cursor.
- **Headless invocation**: Self-host, then point the client at it. Zero-dependency, so a single
  binary or Node process.
- **Auth storage**: Windsurf/Devin session token.
- **Quota-exhausted signal**: Upstream quota errors. `UNVERIFIED`.
- **Platforms + install**: Any OS.
- **ToS / automation risk**: **High.** Same client-substitution problem as B6 to B10, and
  Cognition's terms are new and strict.
- **Gotchas**: The triple-protocol surface is the most useful part for freecode, because one
  proxy can serve Anthropic, OpenAI and Gemini clients. The free-model claim is where lists go
  wrong.
- **Sources**: https://github.com/dwgx/WindsurfAPI , https://windsurf.com/pricing (redirects to
  devin.ai), gh api search

## B12. AIClient2API, justlovemaki

- **Name / URL / repo**: https://github.com/justlovemaki/AIClient2API , 9,052 stars, last push
  2026-12-12
- **Kind**: credential-reuse proxy, multi-protocol. **Type 2.**
- **Signup tier**: T0 to run, plus whatever upstream accounts you attach.
- **Free quota**: Inherits upstream.
- **Free models**: Antigravity, Codex, Grok, Kiro, OpenAI, Claude and custom providers. Claims
  provider pools, smart routing and automatic failover.
- **Claude access**: Through Kiro, Antigravity (paid) or a Claude key.
- **Integration surface**: OpenAI-compatible, Claude API, and Gemini protocol conversion.
- **Headless invocation**: Self-host as a service, then point any client at it.
- **Auth storage**: Per-provider credential files plus a web admin panel.
- **Quota-exhausted signal**: Automatic failover across the pool, so the supervisor sees a
  derived state.
- **Platforms + install**: Node or Docker, any OS. Web dashboard.
- **ToS / automation risk**: **High** for the OAuth-backed providers, low for the pure API-key
  providers.
- **Gotchas**: This is the broadest "many free sources in one proxy" project, with a UI. For
  freecode the interesting part is the provider abstraction, not the credential reuse.
- **Sources**: https://github.com/justlovemaki/AIClient2API , gh api search

## B13. Quotio (quota tracking and auto-failover)

- **Name / URL / repo**: https://github.com/nguyenphutrong/quotio , 4,926 stars, last push
  2026-12-10
- **Kind**: other (macOS menu bar app), quota tracker and failover manager
- **Signup tier**: T0 to install. It then manages your existing accounts.
- **Free quota**: N/A. It reads the quota of Claude, Gemini, OpenAI, Qwen and Antigravity
  subscriptions.
- **Free models**: N/A.
- **Claude access**: It can switch Claude Code between accounts and report Claude quota in
  real time.
- **Integration surface**: No ACP. It rewires configs for Claude Code, OpenCode and Droid, so
  it is a config manager plus a watcher, not a data-plane proxy.
- **Headless invocation**: None. GUI only. macOS only.
- **Auth storage**: It reads each tool's existing credential store.
- **Quota-exhausted signal**: Its whole purpose. It tracks real-time quota and triggers
  failover. Useful as a reference for what a supervisor must read per provider.
- **Platforms + install**: macOS native app.
- **ToS / automation risk**: Medium. Reading quota is fine. Automatic multi-account switching
  is where subscription terms get strained.
- **Gotchas**: macOS only, so it cannot be the cross-platform core. It is a design reference:
  freecode should copy its per-provider quota model, especially the "five hour" and "weekly"
  dual buckets that Claude, Z.ai, Antigravity and Kiro all now use.
- **Sources**: https://github.com/nguyenphutrong/quotio , gh api search

## B14. Meridian, rynfar

- **Name / URL / repo**: https://github.com/rynfar/meridian , 2,233 stars, last push 2026-12-09
- **Kind**: proxy/router plus usage dashboard, with a Mac app
- **Signup tier**: T0.
- **Free quota**: N/A.
- **Free models**: Claude and Antigravity models. Antigravity support landed in 1.74.0.
- **Claude access**: Yes, via Claude accounts. Requires Antigravity preview for the Antigravity
  path.
- **Integration surface**: Local API bridge for Pi, OpenCode and other clients.
- **Headless invocation**: Run the bridge, point the client at it.
- **Auth storage**: Local credentials per provider.
- **Quota-exhausted signal**: Usage dashboard, so it derives state rather than passing errors.
- **Platforms + install**: macOS plus a local server. `UNVERIFIED` Linux support.
- **ToS / automation risk**: Medium to high, since the Antigravity path is credential reuse.
- **Gotchas**: Advertises "Muse" frontier models in 2026. Treat the model list as moving.
- **Sources**: https://github.com/rynfar/meridian , gh api search

## B15. opencodex, lidge-jun

- **Name / URL / repo**: https://github.com/lidge-jun/opencodex , 19,018 stars, last push
  2026-12-12
- **Kind**: proxy/router, universal provider proxy
- **Signup tier**: T0.
- **Free quota**: N/A.
- **Free models**: Any LLM, naming Claude, Gemini, Grok, DeepSeek and Ollama. It serves both
  Codex CLI and Claude Code clients.
- **Claude access**: Yes, if you supply a key.
- **Integration surface**: HTTP API, both OpenAI Codex and Anthropic shapes.
- **Headless invocation**: Run the proxy, point `ANTHROPIC_BASE_URL` at it.
- **Auth storage**: Provider keys in a local config.
- **Quota-exhausted signal**: Upstream pass-through.
- **Platforms + install**: All OS.
- **ToS / automation risk**: Low for key-based use.
- **Gotchas**: 19K stars in under a year makes it the second most popular general proxy after
  CCR. It is worth a look purely for how it handles the Codex and Claude Code protocol split.
- **Sources**: https://github.com/lidge-jun/opencodex , gh api search

## B16. CC Switch (config switcher, not a proxy)

- **Name / URL / repo**: https://github.com/farion1231/cc-switch . Referenced by both MiniMax
  and Alibaba docs as the recommended way to switch Claude Code providers.
- **Kind**: other (desktop config manager with an optional local gateway)
- **Signup tier**: T0.
- **Free quota**: N/A.
- **Free models**: N/A.
- **Claude access**: It switches Claude Code between providers, including a "Claude Desktop"
  panel with local routing on `127.0.0.1:15721`.
- **Integration surface**: GUI plus a local routing gateway. It rewrites
  `~/.claude/settings.json`.
- **Headless invocation**: None useful. For headless use, write settings directly.
- **Auth storage**: It stores provider profiles locally.
- **Quota-exhausted signal**: N/A.
- **Platforms + install**: macOS via Homebrew cask (`brew tap farion1231/ccswitch`), Windows
  via GitHub releases. `UNVERIFIED` Linux support.
- **ToS / automation risk**: Low.
- **Gotchas**: Both MiniMax and Alibaba officially document CC Switch, which tells you the
  vendors treat provider switching as normal. It also flags a real trap: its connectivity
  check probes `/v1/models`, which Anthropic-compatible hosts do not serve, so it reports "No
  available model list endpoint found". Ignore that warning.
- **Sources**: https://platform.minimax.io/docs/m-plan/claude-code ,
  https://www.alibabacloud.com/help/en/model-studio/claude-code

## B17. ACP-Ant (Antigravity CLI over ACP)

- **Name / URL / repo**: https://github.com/czg86389-hub/ACP-Ant , 128 stars, last push
  2026-11-27
- **Kind**: proxy/router that wraps an official CLI over ACP
- **Signup tier**: T0 to run. Needs a Google account for the underlying Antigravity CLI.
- **Free quota**: Inherits Antigravity free tier (Gemini 4 Hydrogen, weekly refresh).
- **Free models**: Gemini via Antigravity. Google AI Studio can be added as a second source.
- **Claude access**: No, on the free tier.
- **Integration surface**: OpenAI and Anthropic compatible API in front of the official
  Antigravity CLI, with multi-account support.
- **Headless invocation**: The wrapper drives `agy`, which itself supports
  `agy -p "..." --output-format stream-json` and `agy acp`.
- **Auth storage**: Antigravity CLI login.
- **Quota-exhausted signal**: `agy usage --json`, or the CLI's own quota errors.
- **Platforms + install**: All OS, self-hosted.
- **ToS / automation risk**: Medium. It drives the **official** CLI, which is less bad than
  replaying raw credentials. It still converts a seat into an API, and multi-account support
  pushes it toward the Type 2 risk.
- **Gotchas**: This is the pattern freecode should prefer where it exists: wrap the official
  binary over ACP instead of extracting its token. Google ships `agy acp`, so an ACP-native
  path needs no proxy at all.
- **Sources**: https://github.com/czg86389-hub/ACP-Ant , gh api search,
  https://antigravity.google/docs/cli/reference

---

# Part C: Places that give free Claude usage

This is the part that answers "where can I get Claude for nothing, legally". Ranked by how
much real Claude you get per unit of effort.

## C1. Kiro Free (the best legal free Claude today)

- **Name / URL / repo**: https://kiro.dev , pricing https://kiro.dev/pricing/ , CLI
  https://kiro.dev/docs/cli/
- **Kind**: IDE agent plus CLI agent plus web plus mobile. AWS product.
- **Signup tier**: T1. AWS Builder ID (email) or GitHub or Google. No card for Free.
- **Free quota**: **50 credits per month, reset monthly.** Claude Sonnet 4.5 and the
  open-weight models are on the Free plan. Kiro's own docs state that the Auto model router
  gives "Claude Sonnet-class quality or better" on the free tier, and Opus-class on paid.
  Credit multipliers exist per model (for example Opus 5.5 at 2.0x, Fable 5.1 at 6x), so 50
  credits is not 50 premium requests. Checked 2026-12-12.
- **Free models**: Claude Sonnet 4.5, Claude Haiku 4.5, Claude Sonnet 4, GLM-5,
  DeepSeek-V3.2, MiniMax M2.5 and M2.1, Qwen3-Coder-Next, plus Auto. **Claude Opus 4.5 was
  removed from the free tier on 2026-01-17** (stated in the kiro-gateway README).
- **Claude access**: Yes. This is the single best $0 Claude path I found. About 50 credits per
  month of Sonnet-class work.
- **Integration surface**: **ACP native.** Kiro documents an ACP page for JetBrains, Zed and
  other ACP clients. Headless mode is also first class.
- **Headless invocation**:
  `kiro-cli chat --no-interactive --trust-all-tools "prompt"`.
  Add `--v3` or `--v2` to pin the harness, because the default varies by entry point. Pipe
  stdin for long prompts: `printf '%s\n' "prompt" | kiro-cli chat --no-interactive`.
- **Auth storage**: A stored login (device flow) by default, or `KIRO_API_KEY`. The stored
  login takes precedence over the API key, and the CLI reports which one it used at startup.
  **API keys are only available on Pro and above**, so the free tier must use the stored
  login.
- **Quota-exhausted signal**: Documented exit codes are `0` success, `1` general failure
  (including auth), `3` MCP startup failure, `4` requested agent or mode not found. Quota
  exhaustion arrives as a `429` from the service and lands as exit `1` with an error on
  stderr. The exact quota string is `UNVERIFIED`. Also watch stderr for
  `[denied] tool permission approval is not supported in non-interactive mode. Use
  --trust-all-tools to auto-approve.` which looks like a quota problem but is a permission
  problem.
- **Platforms + install**: macOS, Linux, Windows.
  `curl -fsSL https://cli.kiro.dev/install | bash`. Single standalone `kiro-cli` binary in
  3.0.0 and later. The desktop CLI app is retired.
- **ToS / automation risk**: **Low for the official CLI.** Kiro documents headless mode for
  CI/CD, so automation is sanctioned. The risk is the seat: one account, one person. Do not
  pool accounts. Also note Kiro is an AWS service, so a ban is an AWS identity problem.
- **Gotchas**: The free tier cannot use `KIRO_API_KEY`, which means a supervisor must reuse
  the stored login and cannot easily isolate credentials per job. Credits are not requests:
  the per-model multiplier changes how many turns you get. `Auto` is the cheapest way to
  spend them.
- **Sources**: https://kiro.dev/pricing/ , https://kiro.dev/docs/cli/ ,
  https://kiro.dev/docs/cli/headless.md , https://kiro.dev/docs/reference/exit-codes.md ,
  https://kiro.dev/docs/models/available-models.md

## C2. GitHub Copilot Free

- **Name / URL / repo**: https://github.com/features/copilot , plans
  https://docs.github.com/en/copilot/get-started/plans
- **Kind**: IDE agent plus CLI agent plus cloud agent
- **Signup tier**: T1. A GitHub account. No card.
- **Free quota**: **2,000 inline completions per month**, plus "an allowance of GitHub AI
  Credits" whose size GitHub does not publish on that page. Copilot CLI and the Copilot app
  are included on all plans, including Free. Checked 2026-12-12.
- **Free models**: **Auto model selection only.** The plan table says "Auto model selection
  only" for both Copilot Free and Copilot Student. You cannot pin Claude.
- **Claude access**: Not selectable. Auto may route to Claude Haiku 4.5, since that model is
  in the Copilot catalogue, but there is no documented guarantee and no way to request it.
  Treat as "maybe, unverified".
- **Integration surface**: Copilot CLI has a headless mode, and there is a Copilot app. The
  CLI is the automation surface. `UNVERIFIED` exact headless flags today.
- **Headless invocation**: `UNVERIFIED`. The CLI exists on all plans.
- **Auth storage**: GitHub OAuth through `gh auth` or the CLI's device flow. Tokens land in
  the OS credential store or `~/.config/gh/hosts.yml`.
- **Quota-exhausted signal**: `429` with a premium-request or credit message. The string
  `You have exceeded your premium request allowance` was the 2025 wording and is
  `UNVERIFIED` for 2026.
- **Platforms + install**: All OS. `npm install -g @github/copilot` (`UNVERIFIED` current
  package name), or the bundled CLI.
- **ToS / automation risk**: Medium. Headless CLI use is fine. Using the Copilot API from a
  non-Copilot client is not, which is what B7 does.
- **Gotchas**: Because Free is auto-only, Copilot Free is a poor Claude source and a good
  general coding source. Verified Teachers and popular open-source maintainers can get
  Copilot Pro free, which does allow model choice. That route is documented on the same page.
- **Sources**: https://docs.github.com/en/copilot/get-started/plans

## C3. Google Antigravity Free

- **Name / URL / repo**: https://antigravity.google , plans
  https://antigravity.google/docs/plans , models https://antigravity.google/docs/models
- **Kind**: IDE agent plus CLI agent plus web app plus SDK
- **Signup tier**: T1. A personal Google account. No card for Free.
- **Free quota**: "A meaningful quota, refreshed weekly" plus a weekly rate limit. No number
  published. Usage is correlated with agent work, not prompts. Checked 2026-12-12.
- **Free models**: **Gemini 4 Hydrogen only**, on Free and Google AI Plus. Claude Sonnet 5.5
  (thinking) and Claude Opus 5.5 (thinking) are marked paid-only and are explicitly "not
  available" to Free and Plus. Claude requires paid Google AI Pro (non-trial), Ultra, or
  Enterprise.
- **Claude access**: **No, not free.** This is the biggest correction to 2025-era lists. In
  late 2025 Antigravity shipped Claude Sonnet 4.5 to free users. Today it does not.
- **Integration surface**: **ACP native.** The docs have an ACP page, and the CLI ships
  `agy acp`, which starts an ACP stdio server. Headless JSON is also native.
- **Headless invocation**: `agy -p "prompt" --output-format stream-json`. Also `agy acp`,
  `agy models`, `agy usage --json` (v1.5.22+), `agy agents`, `agy mcp`. Flags include
  `--model`, `--effort`, `--mode`, `--sandbox`, `--dangerously-skip-permissions`.
- **Auth storage**: Google sign-in, tokens in the OS keyring. `/logout` purges them. Config
  lives in `~/.gemini/antigravity-cli/settings.json`.
- **Quota-exhausted signal**: **Best-in-class.** `agy usage --json` gives machine-readable
  quota without starting the TUI, and `/usage` (alias `/quota`) shows it in the TUI. The
  status line can show the active model's remaining quota and reset time via
  `usageIndicators: ["quota","reset"]`. Use that instead of parsing errors.
- **Platforms + install**: macOS, Linux, Windows. Separate App, CLI and IDE extension
  installers from `antigravity.google/download`.
- **ToS / automation risk**: Low for the official CLI with `-p`. `--dangerously-skip-permissions`
  and `--mode auto` exist but Google notes `auto` mode is unavailable for business and
  enterprise accounts.
- **Gotchas**: Antigravity also supports BYOK with a personal Gemini API key, but that
  **disables third-party models** in local conversations, so it removes any Claude access
  entirely. It also has no automatic fallback: if the key fails, requests fail. For a load
  balancer, the `agy acp` path is the cleanest ACP integration in this whole lane.
- **Sources**: https://antigravity.google/docs/plans , https://antigravity.google/docs/models ,
  https://antigravity.google/docs/cli/reference

## C4. Trae (ByteDance)

- **Name / URL / repo**: https://www.trae.ai , pricing https://www.trae.ai/pricing
- **Kind**: IDE agent
- **Signup tier**: T1 (email or Google/GitHub). The international product is T1. The China
  product may need a phone number, which would be T2.
- **Free quota**: Free plan is **Auto mode only**, with `advanced_model_request_limit: 1000`
  (that bucket is Gemini-2.5-Flash class), `auto_completion_limit: 5000`, and for premium
  models **10 fast requests and 50 slow requests**. The free usage allowance is one-time and
  "does not reset monthly", per their own FAQ. Checked 2026-12-12.
- **Free models**: The premium bucket currently lists Gemini-2.5-Pro, GPT-4.1, GPT-4o,
  DeepSeek-V3, DeepSeek-Reasoner. **No Claude is listed.** The advanced bucket is
  Gemini-2.5-Flash.
- **Claude access**: None today. Older Trae builds offered Claude 3.7 Sonnet to free users.
  That is gone from the current pricing metadata.
- **Integration surface**: IDE only. No documented CLI or ACP. It has "cloud tasks" (TraeWork)
  but no programmatic agent surface.
- **Headless invocation**: None.
- **Auth storage**: Account login in the IDE.
- **Quota-exhausted signal**: In-IDE queue demotion and an upgrade prompt. Not machine
  readable.
- **Platforms + install**: macOS, Windows. Linux `UNVERIFIED`.
- **ToS / automation risk**: Medium. No automation surface, so automation means UI driving,
  which their terms can treat as abuse.
- **Gotchas**: The free allowance does not reset, so Trae Free is a one-shot, not a monthly
  source. That makes it useless as a long-lived lane in a load balancer.
- **Sources**: https://www.trae.ai/pricing (page JSON metadata)

## C5. Amp (Sourcegraph)

- **Name / URL / repo**: https://ampcode.com
- **Kind**: CLI agent plus IDE extension
- **Signup tier**: T1 (`UNVERIFIED` whether Amp Free still requires an account).
- **Free quota**: `UNVERIFIED`. Amp has run an ad-supported free tier ("Amp Free") and the
  pricing page is a client-rendered SvelteKit app that I could not read without a browser.
  Do not trust any number here without a live check.
- **Free models**: `UNVERIFIED`. Historically Amp Free served Claude Sonnet class models.
- **Claude access**: `UNVERIFIED`. Treat as "probably, in some ad-supported form" until
  checked in a browser.
- **Integration surface**: CLI agent. Amp has historically had a headless/exec mode and an
  "Amp orb" remote agent. `UNVERIFIED` for ACP.
- **Headless invocation**: `UNVERIFIED`.
- **Auth storage**: `UNVERIFIED`.
- **Quota-exhausted signal**: `UNVERIFIED`.
- **Platforms + install**: macOS, Linux, Windows via npm. `UNVERIFIED` current command.
- **ToS / automation risk**: `UNVERIFIED`. Ad-supported free tiers usually forbid ad blocking
  and automated use.
- **Gotchas**: Flag this for a browser-based verification pass. It is one of the few plausible
  free-Claude CLIs left, so it deserves a real check rather than a guess.
- **Sources**: https://ampcode.com/pricing (attempted, client-rendered)

## C6. Warp

- **Name / URL / repo**: https://www.warp.dev
- **Kind**: terminal with a built-in agent, CLI-adjacent
- **Signup tier**: T1.
- **Free quota**: `UNVERIFIED`. Warp's free plan has historically been a few hundred AI
  requests per month. The pricing page is client-rendered and I could not read it.
- **Free models**: `UNVERIFIED`.
- **Claude access**: `UNVERIFIED`. Warp has offered Claude models on paid tiers.
- **Integration surface**: Terminal UI. Warp has no documented headless agent mode, so
  automation would mean PTY driving.
- **Headless invocation**: None documented.
- **Auth storage**: Account login.
- **Quota-exhausted signal**: `UNVERIFIED`. In-TUI only.
- **Platforms + install**: macOS, Linux, Windows.
- **ToS / automation risk**: Medium to high. Warp's terms restrict automated use, and PTY
  driving is detectable.
- **Gotchas**: Low priority for freecode. No ACP, no headless, no JSON stream.
- **Sources**: https://www.warp.dev/pricing (attempted, client-rendered)

## C7. Rovo Dev (Atlassian)

- **Name / URL / repo**: https://www.atlassian.com/software/rovo-dev
- **Kind**: CLI agent plus IDE integration
- **Signup tier**: T1 for an Atlassian account. `UNVERIFIED` whether a Jira or Confluence
  product is required, which would push it to T2.
- **Free quota**: `UNVERIFIED`. Rovo Dev has run a free daily credit allowance. The pricing
  page is served by a JavaScript app and returned no readable content.
- **Free models**: `UNVERIFIED`. Rovo Dev is Claude-backed by reputation.
- **Claude access**: `UNVERIFIED`. This is the most promising unverified item in Part C,
  because Atlassian has historically given free daily Claude-backed agent credits.
- **Integration surface**: CLI agent, `acli rovodev` style commands. `UNVERIFIED` for headless
  JSON.
- **Headless invocation**: `UNVERIFIED`.
- **Auth storage**: Atlassian API token or OAuth.
- **Quota-exhausted signal**: `UNVERIFIED`.
- **Platforms + install**: macOS, Linux, Windows via Atlassian CLI.
- **ToS / automation risk**: `UNVERIFIED`.
- **Gotchas**: Needs a browser check. If the free daily allowance still exists, it is one of
  the few recurring free Claude sources and should rank high.
- **Sources**: https://www.atlassian.com/software/rovo-dev/pricing (attempted, no readable
  content)

## C8. Devin Desktop (formerly Windsurf) Free

- **Name / URL / repo**: https://devin.ai , pricing https://devin.ai/pricing (windsurf.com/pricing
  now serves this page)
- **Kind**: IDE agent plus desktop app
- **Signup tier**: T1.
- **Free quota**: Free plan gives "light quota to code with agents", **limited model
  availability**, unlimited inline edits and unlimited tab completions, plus 2 concurrent
  sessions in Free mode. Checked 2026-12-12.
- **Free models**: "Premium models: –" on Free. Pro adds "frontier models from OpenAI, Claude,
  Gemini and SpaceXAI" and a free SWE model. So Free has no Claude.
- **Claude access**: No on Free.
- **Integration surface**: Desktop app plus a Devin API on higher tiers. `UNVERIFIED` for
  headless CLI.
- **Headless invocation**: `UNVERIFIED`.
- **Auth storage**: Account login.
- **Quota-exhausted signal**: `UNVERIFIED`.
- **Platforms + install**: macOS, Windows, Linux. `UNVERIFIED`.
- **ToS / automation risk**: Medium.
- **Gotchas**: The brand changed. Any 2025 guide that says "Windsurf free has Claude Sonnet"
  is now wrong twice over: the product is Devin Desktop, and Free has no premium models.
- **Sources**: https://devin.ai/pricing (served at windsurf.com/pricing)

## C9. Cursor Hobby

- **Name / URL / repo**: https://cursor.com
- **Kind**: IDE agent
- **Signup tier**: T1.
- **Free quota**: `UNVERIFIED`. The Hobby plan has historically been a small number of agent
  requests plus unlimited-ish tab completion.
- **Free models**: `UNVERIFIED`. Cursor Free has generally excluded frontier Claude and
  routed to a small model.
- **Claude access**: `UNVERIFIED`, likely no.
- **Integration surface**: IDE plus `cursor-agent` CLI. The CLI has a headless/print mode.
- **Headless invocation**: `cursor-agent -p "..."` (`UNVERIFIED` current flags).
- **Auth storage**: Account login in the IDE or CLI.
- **Quota-exhausted signal**: `UNVERIFIED`.
- **Platforms + install**: macOS, Linux, Windows.
- **ToS / automation risk**: Medium. Cursor's terms restrict resale and automated account
  use.
- **Gotchas**: `cursor-agent` is a real headless surface and is often overlooked. Worth a
  check even if the free Claude quota is zero, because other free lanes may use it.
- **Sources**: https://cursor.com (not fetched in detail, `UNVERIFIED`)

## C10. Poe (free daily points)

- **Name / URL / repo**: https://poe.com
- **Kind**: web chat plus API
- **Signup tier**: T1.
- **Free quota**: `UNVERIFIED`. Poe gives a daily compute-point allowance that refreshes.
- **Free models**: Claude models are available but expensive in points. `UNVERIFIED` which
  Claude versions are in the free allowance today.
- **Claude access**: Yes in principle, at point cost. Not usable for coding agents.
- **Integration surface**: **HTTP API only**, and the API is paid. The free allowance is for
  the web chat.
- **Headless invocation**: None for free. The Poe API needs a paid subscription.
- **Auth storage**: Web session cookie for the chat.
- **Quota-exhausted signal**: UI only.
- **Platforms + install**: Web, plus desktop and mobile apps.
- **ToS / automation risk**: **High.** Automating poe.com with a session cookie breaks the
  terms, and Poe has shipped anti-bot measures against exactly this.
- **Gotchas**: Good for a human, useless and risky for a load balancer. List it only so the
  lane is complete.
- **Sources**: general knowledge, `UNVERIFIED` this cycle

## C11. Perplexity

- **Name / URL / repo**: https://perplexity.ai
- **Kind**: web chat plus API
- **Signup tier**: T1 for free. T2 for Pro.
- **Free quota**: Free tier does not include Claude model selection. Pro does.
- **Free models**: Perplexity's own routing. Pro exposes model choice including Claude.
- **Claude access**: Pro only, and only inside the chat product.
- **Integration surface**: HTTP API, paid, and it does not expose Claude as a raw model.
- **Headless invocation**: None useful.
- **Auth storage**: Web session.
- **Quota-exhausted signal**: UI only.
- **Platforms + install**: Web and apps.
- **ToS / automation risk**: High for session automation.
- **Gotchas**: Out of scope for a coding load balancer. Included to close the "Poe and
  Perplexity" question in the brief.
- **Sources**: general knowledge, `UNVERIFIED` this cycle

## C12. Claude.ai free web

- **Name / URL / repo**: https://claude.ai
- **Kind**: web chat
- **Signup tier**: T1 (email or Google).
- **Free quota**: A small daily message allowance on the free plan, model is the current
  default Claude. Numbers change monthly and are `UNVERIFIED` today.
- **Free models**: The free default model only. No model picker.
- **Claude access**: Yes, real Claude, but chat only, no tools, no filesystem, no coding
  agent.
- **Integration surface**: Web only. There is no free API.
- **Headless invocation**: None. Browser automation is prohibited.
- **Auth storage**: Web session cookie.
- **Quota-exhausted signal**: In-page limit banner.
- **Platforms + install**: Web and apps.
- **ToS / automation risk**: **Very high.** Anthropic's consumer terms forbid automated
  access, scraping and credential sharing. Browser-driving claude.ai is the clearest ban
  path in this entire lane, and it also puts a real Anthropic account at risk.
- **Gotchas**: Do not put this in a product. It is listed for completeness only.
- **Sources**: general knowledge, `UNVERIFIED` this cycle

## C13. AWS Bedrock, with new-account credits

- **Name / URL / repo**: https://aws.amazon.com/bedrock/
- **Kind**: free model API through a cloud marketplace
- **Signup tier**: **T2.** AWS account plus a card on file.
- **Free quota**: Anthropic models on Bedrock are billed per token. AWS runs credit programs
  for new accounts and for startups, and Bedrock is usually eligible. The exact credit amount
  is `UNVERIFIED` for December 2026 and changes often.
- **Free models**: Whichever Claude versions Bedrock lists in your region. Bedrock Lag
  behind the first-party API.
- **Claude access**: Yes, real Claude, paid by credits or card.
- **Integration surface**: HTTP API. Bedrock has its own signing (SigV4), so Claude Code
  needs the Bedrock mode (`CLAUDE_CODE_USE_BEDROCK=1`) rather than an Anthropic base URL.
- **Headless invocation**: `CLAUDE_CODE_USE_BEDROCK=1 AWS_REGION=us-east-1 claude -p "..."`.
- **Auth storage**: AWS credentials (`~/.aws/credentials` or SSO), IAM role.
- **Quota-exhausted signal**: Bedrock `ThrottlingException` and `AccessDeniedException`, plus
  AWS Budgets alerts. `UNVERIFIED` exact Claude-Code-facing text.
- **Platforms + install**: Any OS.
- **ToS / automation risk**: Low. It is a paid cloud service.
- **Gotchas**: Model access must be requested per model in the Bedrock console, and approval
  is not instant for every model. A load balancer must treat "model not enabled" as a
  distinct state from "throttled".
- **Sources**: `UNVERIFIED` this cycle; AWS free-tier and Activate pages are client-rendered

## C14. Google Vertex AI, with new-account credits

- **Name / URL / repo**: https://cloud.google.com/vertex-ai
- **Kind**: free model API through a cloud marketplace
- **Signup tier**: **T2.** Google Cloud account plus a card.
- **Free quota**: Google Cloud gives new accounts a credit grant (300 USD historically) whose
  size and terms change. Vertex serves Claude as a partner model. Exact current amount
  `UNVERIFIED`.
- **Free models**: The Claude versions Vertex lists in your region.
- **Claude access**: Yes, paid by credits.
- **Integration surface**: HTTP API with Google auth. Claude Code supports it through
  `CLAUDE_CODE_USE_VERTEX=1`.
- **Headless invocation**:
  `CLAUDE_CODE_USE_VERTEX=1 CLOUD_ML_REGION=us-east5 ANTHROPIC_VERTEX_PROJECT_ID=... claude -p "..."`.
- **Auth storage**: `gcloud auth application-default login`, or a service account.
- **Quota-exhausted signal**: `RESOURCE_EXHAUSTED` (gRPC code 8, HTTP 429), plus `PERMISSION_DENIED`.
- **Platforms + install**: Any OS.
- **ToS / automation risk**: Low.
- **Gotchas**: Region matters. Claude on Vertex is not in every region, and a wrong region
  gives a misleading "model not found".
- **Sources**: `UNVERIFIED` this cycle

## C15. Anthropic programs (startups, education, open source)

- **Name / URL / repo**: https://www.anthropic.com/startups , https://www.anthropic.com/education
- **Kind**: other (credit grant programs)
- **Signup tier**: **T3.** Application, review and usually a company or institution.
- **Free quota**: `UNVERIFIED`. Claude for Startups historically granted API credits through
  Anthropic or through partner accelerators. Claude for Education grants campus-wide access to
  students and staff at participating institutions.
- **Free models**: Usually the full current model set for the grant period.
- **Claude access**: Yes, real Claude, granted rather than free-tier.
- **Integration surface**: Normal API once granted.
- **Headless invocation**: Normal Claude Code once granted.
- **Auth storage**: Normal.
- **Quota-exhausted signal**: Normal.
- **Platforms + install**: N/A.
- **ToS / automation risk**: Low, but grants are per-entity and non-transferable.
- **Gotchas**: Not a lane for an individual user. Relevant only if freecode's operator has an
  entity that can apply. Check current terms before citing dollar figures.
- **Sources**: `UNVERIFIED` this cycle

## C16. GitHub Student Developer Pack and Copilot Student

- **Name / URL / repo**: https://education.github.com/pack , Copilot Student via
  https://docs.github.com/en/copilot/how-tos/copilot-on-github/set-up-copilot/enable-copilot/set-up-for-students
- **Kind**: other (free upgrade of a product above)
- **Signup tier**: **T2.** Verified student status via a school email or a document upload.
- **Free quota**: Copilot Student is free and includes "an allowance of GitHub AI Credits"
  plus agents, but the plan table says **auto model selection only**, same as Free.
- **Free models**: Auto only, per the plan table.
- **Claude access**: Not selectable.
- **Integration surface**: Same as Copilot.
- **Headless invocation**: Same as Copilot.
- **Auth storage**: Same as Copilot.
- **Quota-exhausted signal**: Same as Copilot.
- **Platforms + install**: Same as Copilot.
- **ToS / automation risk**: Low, but a student verification is per person and cannot be
  pooled.
- **Gotchas**: Important correction: Copilot Student does **not** unlock model choice. Only
  Copilot Pro does. Verified students and popular OSS maintainers can be granted Pro, and
  that is the path that unlocks Claude models.
- **Sources**: https://docs.github.com/en/copilot/get-started/plans

## C17. GitHub Models (RETIRED, do not use)

- **Name / URL / repo**: https://docs.github.com/en/github-models
- **Kind**: free model API (**retired**)
- **Signup tier**: N/A.
- **Free quota**: **None. "As of July 30, 2026, GitHub Models has been fully retired. The
  playground, model catalog, inference API, and bring your own key (BYOK) are no longer
  available to any customer."** Checked 2026-12-12.
- **Free models**: None.
- **Claude access**: Never had first-party Claude; it had OpenAI, Llama, Phi and Mistral
  classes.
- **Integration surface**: None.
- **Headless invocation**: None.
- **Auth storage**: N/A.
- **Quota-exhausted signal**: N/A.
- **Platforms + install**: N/A.
- **ToS / automation risk**: N/A.
- **Gotchas**: Listed only as a warning. Many 2025 free-model lists still recommend it. The
  retirement is total, including BYOK.
- **Sources**: https://docs.github.com/en/github-models

## C18. Azure AI Foundry, with new-account credits

- **Name / URL / repo**: https://ai.azure.com
- **Kind**: free model API through a cloud marketplace
- **Signup tier**: **T2.** Azure account plus a card.
- **Free quota**: Azure gives new accounts a credit grant and some models have a free monthly
  token allotment. Claude is available as a partner model in Foundry. Exact amounts
  `UNVERIFIED`.
- **Free models**: Whichever Claude deployments you create.
- **Claude access**: Yes, paid by credits.
- **Integration surface**: HTTP API. Claude Code can use it through an Azure-compatible
  gateway, not a native mode.
- **Headless invocation**: Indirect, through a gateway.
- **Auth storage**: Azure AD or API key.
- **Quota-exhausted signal**: `429` with `Retry-After`, plus `403` for quota and policy.
- **Platforms + install**: Any OS.
- **ToS / automation risk**: Low.
- **Gotchas**: Foundry is what GitHub's own retirement notice points people to. Expect the
  free allotments to be region- and model-specific.
- **Sources**: https://docs.github.com/en/github-models (pointer only), `UNVERIFIED` amounts

---

# Cross-cutting notes for the load balancer

1. **Every serious provider now uses two quota buckets, a short window and a weekly one.**
   Z.ai uses 5-hour and weekly credits. Antigravity uses five-hour and weekly limits per model
   family. Quotio tracks both. A supervisor that only reads a daily counter will overshoot.
2. **Quota state is increasingly queryable, so do not parse errors first.** Antigravity has
   `agy usage --json`. OpenRouter has `GET /api/v1/key` with `free_model_daily_requests`.
   Alibaba has a console quota page. Use the query where it exists, and fall back to error
   parsing.
3. **Treat "Free Quota Only" switches as mandatory configuration, not optional.** Alibaba's
   `AllocationQuota.FreeTierOnly` returns 403 instead of silently billing. Every paid API in
   Part A will silently charge you once the free part is gone. A load balancer must set spend
   caps at the provider, not just in its own code.
4. **The cleanest ACP paths in this lane are `agy acp` (Antigravity), Kiro's documented ACP
   page, and `kiro-cli chat --no-interactive`.** Neither needs a proxy and neither breaks
   terms. Build on those first.
5. **Claude-specific free capacity is now: Kiro Free, roughly 50 credits/month of
   Sonnet-class work, plus any cloud credits the operator holds.** Everything else that looks
   like free Claude is either a paid plan, a gray-market relay, or a banned path.

---

# Summary table

| Name | Tier | Free quota | Claude? | Surface |
|---|---|---|---|---|
| Kiro Free | T1 | 50 credits/month, Claude Sonnet 4.5 + open weights | **Yes**, ~50 credits/mo | ACP native + headless `kiro-cli chat --no-interactive` |
| GitHub Copilot Free | T1 | 2,000 completions/mo + AI credits, auto model only | No model pick | Copilot CLI headless (flags UNVERIFIED) |
| Google Antigravity Free | T1 | Weekly-refreshing quota, Gemini 4 Hydrogen only | **No** (paid plans only) | ACP native (`agy acp`) + `-p --output-format stream-json` |
| Trae Free | T1 | Auto only, 1,000 advanced + 10 fast / 50 slow premium, one-time | No | IDE only |
| Devin Desktop (Windsurf) Free | T1 | Light agent quota, no premium models | No | Desktop app |
| Amp | T1 | UNVERIFIED (ad-supported) | UNVERIFIED | CLI (UNVERIFIED) |
| Warp | T1 | UNVERIFIED | UNVERIFIED | TUI only |
| Rovo Dev | T1/T2 | UNVERIFIED daily credits | UNVERIFIED likely | CLI (UNVERIFIED) |
| Cursor Hobby | T1 | UNVERIFIED | No (likely) | `cursor-agent` print mode |
| Poe free | T1 | Daily points, chat only | Paid API only | Web only |
| Perplexity | T1 | None for Claude | Pro chat only | Web/API (no raw model) |
| Claude.ai free web | T1 | Small daily chat allowance | Chat only, no API | Web only, automation banned |
| AWS Bedrock + credits | T2 | Credit grant, UNVERIFIED amount | Yes, paid | `CLAUDE_CODE_USE_BEDROCK=1` |
| Google Vertex + credits | T2 | Credit grant, UNVERIFIED amount | Yes, paid | `CLAUDE_CODE_USE_VERTEX=1` |
| Azure AI Foundry | T2 | Credit grant, UNVERIFIED | Yes, paid | Gateway only |
| Anthropic startup/edu | T3 | Grant, UNVERIFIED | Yes, granted | Normal API |
| GitHub Copilot Student | T2 | Free, auto model only | No model pick | Same as Copilot |
| GitHub Models | dead | Retired 2026-07-30 | No | None |
| Z.ai GLM Coding Plan | T2 | None (from $18/mo, 2,000/5h + 10,000/wk) | No, substitutes GLM | Anthropic host `/api/anthropic` |
| Z.ai free GLM-Flash | T1 | Free per-token: GLM-4.7-Flash, 4.5-Flash, 4.6V-Flash | No | Anthropic/OpenAI hosts |
| Moonshot Kimi | T1/T2 | None found | No | Anthropic host `/anthropic` |
| DeepSeek | T1/T2 | None | No (maps claude-* names) | Anthropic host `/anthropic` |
| MiniMax | T1/T2 | None (M Plan or PAYG) | No | Anthropic host `/anthropic` |
| Alibaba Model Studio | T2 | 1M tokens/model, 90 days, SG only + 2,000 OAuth calls/day | No | 3 Anthropic hosts, 403 `AllocationQuota.FreeTierOnly` |
| Qwen Code OAuth | T1 | 2,000 calls/day | No | CLI `qwen -p` |
| OpenRouter | T1 | `:free` models: 20 rpm, 50/day or 1,000/day at $10 | Paid only | Anthropic host `openrouter.ai/api` |
| Anthropic API | T2 | None | Yes, paid | Native |
| Claude Code Router 3.1.6 | T0 | N/A | Indirect | Local Anthropic proxy |
| claude-code-proxy (1rgs) | T0 | N/A | No | Local proxy |
| anthropic-proxy | T0 | N/A | No | Local proxy |
| y-router | T0 | N/A | No | Worker proxy |
| LiteLLM Proxy | T0 | N/A | Manages paid | Local gateway |
| CLIProxyAPI | T0 | Inherits wrapped accounts | Only via paid plans | Multi-protocol proxy, **high ToS risk** |
| copilot-api | T0 | Inherits Copilot | Only via paid plans | OpenAI+Anthropic proxy, **high risk** |
| Kiro Gateway | T0 | Inherits Kiro 50 credits | **Yes** Sonnet/Haiku 4.5 | `/v1/messages` proxy, **high risk** |
| kiro2cc-proxy / kirocc | T0 | Inherits Kiro | Yes | Anthropic proxy, **high risk** |
| antigravity-claude-proxy | T0 | Inherits Antigravity | Paid plans only | Anthropic proxy, **high risk** |
| WindsurfAPI | T0 | Inherits Devin Free | Paid only | OpenAI+Anthropic+Gemini proxy, **high risk** |
| AIClient2API | T0 | Inherits pools | Via Kiro/paid | Multi-protocol proxy, **high risk** |
| Quotio | T0 | N/A (tracks quota) | Tracks only | macOS app, no proxy |
| Meridian | T0 | N/A | Yes, via accounts | Local bridge |
| opencodex | T0 | N/A | Yes, with key | Dual-protocol proxy |
| CC Switch | T0 | N/A | Switches configs | GUI + local gateway |
| ACP-Ant | T0 | Inherits Antigravity | No (free) | API over official ACP CLI |

---

# Leads not chased

- **Amp Free.** Client-rendered pricing page. Needs a real browser check. Highest-value open
  item in Part C.
- **Rovo Dev free credits.** Same problem. Atlassian's page returned no readable body. If the
  free daily allowance still exists, it changes the ranking.
- **Warp free request count and whether Claude is included.**
- **Cursor Hobby agent request count, and whether `cursor-agent` gives any free Claude.**
- **Free trial credits for Kimi, DeepSeek and MiniMax.** All three have run promotional free
  periods. I found no current one on the docs I fetched, but promo pages are often separate
  from docs.
- **Zhipu BigModel (China) free tier.** `open.bigmodel.cn` has historically given free
  GLM-Flash quota, and it may need only a phone number. Not fetched.
- **Grey-market relay services.** CLIProxyAPI's README is full of them (PackyCode,
  AICodeMirror, APIKEY.FUN, Fenno.ai, Cubence, PatewayAI, kedaya.ai, OriginCoder,
  VisionCoder, Qiniu Cloud, DeepSider). They resell Claude at 2 to 40 percent of list price.
  They are out of scope for "free", and they are also the most likely place for a user to
  lose an account or leak code. Worth a separate lane if the user wants cheap paid capacity.
- **`caveman` (126K stars).** A local proxy that compresses prompts and tool output to cut
  token use. Not a free-access tool, but a cost multiplier that would extend any free quota.
  Interesting for later.
- **`cost-xray` and `claude-tap`.** Traffic inspection for Claude Code and Codex. Useful for
  building the quota detector, not for access.
- **`cc-proxy-detector`.** Detects whether a relay is actually backed by Anthropic, Bedrock
  or Vertex. Relevant to the grey-market lead.
- **`claudex` (StringKe).** Multi-instance Claude Code manager with a translation proxy. Not
  fetched.
- **OpenCode Zen Claude access.** Zen lists paid Claude models. Out of lane, but the free
  DeepSeek tier was already observed exhausting in minutes (see `00-observed-signals.md`).
- **Anthropic Claude for Open Source maintainers.** A program that has granted free Max to
  maintainers. Not verified this cycle.
- **Kiro's exact credit multiplier table for free-tier models.** The pricing page links to
  `/docs/billing/` but I did not fetch the per-model multiplier numbers, so 50 credits cannot
  yet be converted into "N Sonnet turns".
- **Antigravity's free weekly quota number.** Google publishes "meaningful quota" without a
  figure, and the real number is capacity-dependent. Only `agy usage --json` at runtime tells
  the truth.

