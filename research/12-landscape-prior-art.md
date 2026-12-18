# 12. Landscape and prior art: who already routes, balances and fails over

Researched 2026-12-12. All stars, licenses, release tags and push dates come from the GitHub API
(`gh api repos/OWNER/REPO` and `repos/OWNER/REPO/releases?per_page=1`) on that date. Docs and README
claims come from pages fetched on that date. Anything I could not check live is marked `UNVERIFIED`.

This lane answers one question: **what already exists that does part of freecode's job, and what does
that teach us?** freecode is a CLI that spawns coding-agent tools as subprocesses, detects exhausted
free quotas, and fails over across tool plus model.

The short answer: the *model API* layer is crowded and mature. The *tool subprocess* layer is almost
empty. Only one small project (`willynikes2/agent-orchestrator`) does quota-aware failover across
coding-agent CLIs, and it does it crudely. That gap is the product.

---

## How to read this

I group the prior art by the layer it operates at, because the layer decides what freecode can reuse.

| Group | Layer | What it moves | Can freecode reuse it? |
| --- | --- | --- | --- |
| A | Local subscription proxies | OAuth/plan quota converted into an HTTP endpoint | Yes, as a backend. Adapter, not competitor. |
| B | Programmable gateways | HTTP requests across providers and keys | Yes, as an optional backend. Heavy dependency. |
| C | Quality/cost model routers | One request to the "best" model | Concepts only. They route requests, not tools. |
| D | In-harness role routing | Different model per task role inside one agent | Concepts only. |
| E | Agent orchestrators | Processes, worktrees, sessions | Yes, as prior art for supervision and UX. |
| F | Free-tier pools and catalogs | Accounts, keys, free models | Yes, as a data source and as a warning. |

A recurring pattern: every serious router converges on the same three primitives. An ordered or
scored target list, a circuit breaker with per-target cooldown, and a "do not switch after the stream
started" rule. freecode needs these, but at process granularity instead of HTTP granularity.

---

# A. Local subscription proxies

These tools turn a plan login (Claude Code, Copilot, Kiro, Windsurf, Gemini, Antigravity) into an
OpenAI, Anthropic or Gemini compatible endpoint. They are the closest prior art to freecode's
"access" problem, and the furthest from its "orchestration" problem.

## A1. Claude Code Router (CCR)

- **Name / URL / repo**: Claude Code Router, https://github.com/musistudio/claude-code-router
- **What it is**: A local control plane and model gateway. It fronts Claude Code, Codex, Grok CLI,
  Kimi CLI, Kilo Code, OpenCode, Pi, ZCode, WorkBuddy and generic API clients with one endpoint on
  `127.0.0.1:3456`. It ships a desktop app (Electron), an npm CLI (`@musistudio/claude-code-router`,
  `ccr ui`) and Docker.
- **Routing logic**: Rules first, then fallback. Rules match on header or body fields with operators
  (`==`, `startsWith`, `contains`, `contains deep`), and rewrite `request.body.model`. Rules run in
  list order and the first match wins. It also supports full Node.js script rules in a worker, with
  `input` (body, headers, token count, session id, last user text, tool names, image flag), `api.fetch`,
  `api.fs`, `api.env` and `api.hash`. A script can return a model, up to 32 rewrites, and a fallback.
  Built-in routes exist for Claude Code and Codex. Claude Code subagents get model choice by injecting
  a `<CCR-SUBAGENT-MODEL>provider/model</CCR-SUBAGENT-MODEL>` tag into `Agent`/`Task` prompts, which CCR
  strips and routes on.
- **Failure detection**: Fallback modes are `off`, `retry` (up to N retries) and `model-chain`.
  Retry triggers on `408`, `409`, `429` and `5xx`. Model-chain triggers on any `4xx` or `5xx`. It
  honors `Retry-After`, otherwise it uses exponential backoff from 1 s capped at 30 s per attempt.
  Response headers expose `x-ccr-fallback-attempts`, `x-ccr-fallback-failures`,
  `x-ccr-fallback-delays-ms` and the final `x-ccr-fallback-model`.
- **Integration surface**: HTTP only. Anthropic Messages, OpenAI Chat/Responses, Gemini. The agent
  side is wired by editing each tool's config or using its "Agent Config" profiles. No ACP. No
  subprocess supervision.
- **License**: MIT.
- **Activity**: 38,578 stars, 3,259 forks, pushed 2026-11-21. Latest release `v3.1.6`, 2026-11-21.
  npm `@musistudio/claude-code-router` is at 3.1.6.
- **Lessons for freecode**:
  - **Copy**: the fallback header convention. A supervisor that reports attempts, failures, delays and
    the final target in a stable header or JSON field makes debugging and user trust much easier.
  - **Copy**: `model-chain` that triggers on `4xx`, not only `429`. A model-not-found or auth failure
    on one provider is often a reason to move to a different target, not to retry.
  - **Copy**: script rules with a bounded worker and a circuit breaker after three failures in 60 s.
    That is a good pattern for user-supplied routing policy without letting it wedge the router.
  - **Avoid**: routing on `contains deep "image"` and similar string heuristics. It is brittle. A
    capability check on the actual request is better.
  - **Avoid**: treating fallback as a per-request concern only. CCR has credential pools and quota
    dashboards, but it does not *schedule* around a plan window. It reacts after the failure.
- **Sources**: https://github.com/musistudio/claude-code-router,
  https://ccrdesk.top/en/routing/, https://ccrdesk.top/en/configuration/overview/

## A2. CLIProxyAPI

- **Name / URL / repo**: CLIProxyAPI, https://github.com/router-for-me/CLIProxyAPI
- **What it is**: A Go proxy that wraps OAuth logins for Gemini, ChatGPT/Codex, Claude Code, Grok
  Build, Antigravity, Kiro, Cursor, Trae, Kimi, Meta Muse, Devin and others, and exposes them as
  OpenAI, Gemini, Claude or Codex compatible endpoints. It is the backbone of a large ecosystem of
  quota dashboards and menu-bar apps.
- **Routing logic**: Multi-account round-robin per provider. The README lists "Multiple accounts with
  round-robin load balancing (Gemini, OpenAI, Claude, Grok)" and separate multi-account pools for AI
  Studio, Claude Code, Codex and Grok. Routing is by provider and account, not by task or quality.
  Third-party forks add other strategies. A Rust port advertises an opt-in `soonest-reset` strategy
  that spends the account whose weekly window resets first.
- **Failure detection**: Account-level failover. It refreshes OAuth tokens automatically. The
  Management API exposes account health and quota windows. Ecosystem tools read 5-hour and weekly
  windows through that API. I did not verify the exact status-code mapping in source.
- **Integration surface**: HTTP. OpenAI/Gemini/Claude/Codex compatible. It also ships a Go SDK and a
  management API. No ACP, no subprocess control.
- **License**: MIT.
- **Activity**: 60,525 stars, 9,262 forks, pushed 2026-12-12. Latest release `v8.1.23`, 2026-12-12.
- **Lessons for freecode**:
  - **Copy**: account pools as a first-class object, with per-account quota windows. This is exactly
    the data model freecode needs, but for CLI tools and their plan entitlements.
  - **Copy**: token refresh before expiry, plus a re-auth replay on `401`. Free tools expire sessions
    often. A supervisor must refresh, not just fail.
  - **Copy**: a read-only management API. Freecode should expose its ledger and health so other tools
    and the user can see it.
  - **Avoid**: round-robin as the default. It spreads load evenly, which is wrong for quotas with
    different reset times and different model quality. Round-robin burns a good account at the same
    rate as a bad one.
  - **Avoid**: the proxy-only shape. It makes every client look like an API consumer. Many free tools
    have no API, only a CLI. A proxy cannot drive those.
- **Sources**: https://github.com/router-for-me/CLIProxyAPI

## A3. 9router

- **Name / URL / repo**: 9Router, https://github.com/decolua/9router
- **What it is**: A "free AI router and token saver". One endpoint on `localhost:20128/v1` in front of
  40+ providers, with format translation across OpenAI, Claude, Gemini, Cursor, Kiro, Vertex,
  Antigravity and Ollama. It works with Claude Code, Codex, Cursor, Cline, OpenCode, Copilot,
  Antigravity and OpenClaw.
- **Routing logic**: Three-tier cascade, documented as "Subscription, then Cheap, then Free". Users
  build named "combos" with an ordered list of targets. The README examples show
  `cc/claude-opus-4-6`, then `glm/glm-4.7`, then `kr/MiniMax-M2.5`. It also supports multi-account
  round-robin or priority routing per provider, and "fallback to next account when one hits quota".
  It tracks quota with reset countdowns for 5-hour, daily and weekly windows.
- **Failure detection**: The README says it switches "when quota runs out or errors occur". It tracks
  token consumption per provider and shows reset countdowns. I did not verify the exact status-code
  list in source. It auto-refreshes OAuth tokens.
- **Integration surface**: HTTP, OpenAI compatible, plus a dashboard and a Docker image. No ACP. No
  subprocess spawning.
- **License**: MIT.
- **Activity**: 33,387 stars, 6,537 forks, pushed 2026-12-11. Latest GitHub release `v0.5.35`
  (2026-07-16), but npm `9router` is at 0.6.1 (modified 2026-12-11). The npm package is the real
  release channel.
- **Lessons for freecode**:
  - **Copy**: the cascade vocabulary. "Subscription, cheap, free" is intuitive and maps directly to
    freecode's tiers. Also copy the visible reset countdown.
  - **Copy**: combos as user-editable ordered targets with per-target model. This is the minimum
    viable policy language. Do not start with a DSL.
  - **Copy**: token compression as a quota extender. RTK and Caveman claim large savings. Even if the
    numbers are inflated, shrinking tool output is the cheapest way to make a free quota last.
  - **Avoid**: claiming "unlimited". The README's own notes admit tiers ended ("iFlow, Qwen Code and
    Gemini CLI free tiers were discontinued in 2026", `UNVERIFIED` independently). Overpromising is
    the fastest way to lose trust when a provider changes.
  - **Avoid**: the proxy-only assumption. 9router's Claude Code story is "point the base URL here".
    That cannot cover tools with no custom endpoint.
- **Sources**: https://github.com/decolua/9router, https://www.npmjs.com/package/9router

## A4. OmniRoute

- **Name / URL / repo**: OmniRoute, https://github.com/cheaper-inference/OmniRoute
- **What it is**: The largest free-tier gateway by stars. It claims 477 providers, 140+ with a free
  offer, 296 free models, and about 11.8B free tokens per month when every catalog row is summed. One
  OpenAI/Claude/Gemini/Responses compatible endpoint on `localhost:20128/v1`.
- **Routing logic**: The most developed quota-aware router I found. It has 22 combo strategies,
  including `fill-first`, `round-robin`, `weighted`, `cost`, `latency`, `expiry-first`,
  `quota-weighted`, `reset-aware`, `reset-window`, `fusion`, `pipeline` and `jev` (a paid classifier).
  `reset-aware` scores remaining quota and time to reset across session and weekly windows.
  `reset-window` tries the account whose window resets soonest. A 16-factor scorer weighs quota,
  health, cost, latency, task fit, stability, tier priority, tier affinity, specificity, context
  affinity, cache affinity, session availability, reset-window affinity, connection density, quality
  and reliability. It also has zero-config virtual models: `auto/fast`, `auto/subscription`,
  `auto/thrifty` and `auto/offline`. `auto/subscription` uses only live-verified plan quota and
  returns HTTP 503 when none is available, instead of billing.
- **Failure detection**: Three independent layers, documented precisely.
  1. Provider circuit breaker: opens after 8 failures for OAuth providers or 12 for API-key providers,
     only on `408`, `500`, `502`, `503`, `504`. Resets after 60 s (or 30 s for a half-open probe).
  2. Connection cooldown: one key or account, base 5 s for OAuth or 3 s for API key, exponential
     backoff with an anti-thundering-herd guard. Sibling keys keep serving.
  3. Model lockout: a per-model `429`, `404` or access denial locks only that model on that
     connection.
  Banned, expired and out-of-credit connections are terminal states, not cooldowns. It tracks quota
  from provider telemetry where available, including 5-hour and weekly subscription windows, and it
  publishes a live `/dashboard/free-tiers` page.
- **Integration surface**: HTTP plus a large CLI (91 commands and groups), an MCP server with 110
  tools, A2A skills (`smart-routing`, `quota-management`, `provider-discovery`, `cost-analysis`,
  `health-report`, `list-capabilities`), an OpenCode v2 plugin, a VS Code extension and desktop apps.
  No ACP. No subprocess supervision of coding-agent CLIs.
- **License**: MIT.
- **Activity**: 93,645 stars, 14,822 forks, pushed 2026-12-12. Latest release `v3.8.55`, 2026-12-06.
  npm `omniroute` exists.
- **Lessons for freecode**:
  - **Copy**: the three-layer resilience split. Whole provider, one credential, one model. freecode
    needs the same, plus a fourth layer for one *tool* (a broken CLI version must not poison the
    provider).
  - **Copy**: the distinction between a cooldown and a terminal state. An expired login is not a 60 s
    cooldown. It needs the user.
  - **Copy**: reset-aware scoring. The best target is not the one with the most quota. It is the one
    whose quota expires soonest without waste.
  - **Copy**: the `tos: avoid` flag in the provider catalog, and the exclusion of those providers from
    `auto` by default. This is a responsible pattern freecode should adopt for multi-account abuse
    risk.
  - **Avoid**: scope creep. 477 providers, 22 strategies, MCP, A2A, memory, guardrails, evals and 67
    locales is a lot of surface. freecode should win on *depth per tool*, not breadth per provider.
  - **Avoid**: proxy-only thinking. OmniRoute can only reach tools that accept a custom base URL. The
    tools that matter most for free coding (Cursor, Copilot CLI, Kiro, Windsurf, Antigravity) often
    do not.
- **Sources**: https://github.com/cheaper-inference/OmniRoute

## A5. Free Claude Code (FCC)

- **Name / URL / repo**: Free Claude Code, https://github.com/Alishahryar1/free-claude-code
- **What it is**: The closest product analogue to freecode. It is a Python server plus launcher
  scripts (`fcc-claude`, `fcc-codex`, `fcc-pi`, `fcc-opencode`, and more) that route 12 harnesses to
  61 providers, with "1.3B+ free tokens per month". It is explicitly independent and not affiliated
  with Anthropic.
- **Routing logic**: Per-harness model mapping plus an ordered fallback list. The `MODEL` setting is
  the default. `MODEL_FABLE`, `MODEL_OPUS`, `MODEL_SONNET` and `MODEL_HAIKU` override individual Claude
  Code tiers, so Claude Code's internal model names map to free providers. Users add an ordered
  "Fallback Models" list, and each fallback carries its own reasoning effort (Inherit, Off, From
  client, Low, Medium, High, X-High, Max). Each fallback can also name a specific API key number
  ("Key 1", "Key 2"), which gives multi-key fallback.
- **Failure detection**: "Automatic model/provider fallback", "automatic multi-API key fallback",
  automatic retries, configurable rate limits and configurable concurrency. The exact trigger list is
  not in the README, so the status-code mapping is `UNVERIFIED`.
- **Integration surface**: HTTP proxy plus *launcher commands per harness*. This is the important
  part. It does not only give you a base URL. It starts the agent for you. That is one step toward
  freecode's model. It has admin UI, desktop tray, Discord/Telegram access and voice notes. No ACP.
- **License**: AGPL-3.0 (badge and repo metadata say NOASSERTION, README says AGPL v3).
- **Activity**: 78,939 stars, 12,275 forks, pushed 2026-12-12. Latest release `v6.19.73`, 2026-12-11.
- **Lessons for freecode**:
  - **Copy**: Claude-tier mapping. "Opus means this free model, Sonnet means that one" is the single
    most useful abstraction for making Claude Code work on free models. freecode should adopt a
    portable version of it.
  - **Copy**: fallbacks carry their own effort level and key. A fallback is not just a model name. It
    is a full request profile.
  - **Copy**: the launcher-per-harness pattern. It hides the proxy wiring from the user.
  - **Copy**: a stated ToS policy ("follows provider TOS and removes integrations if they stop being
    allowed"). freecode needs the same and a way to enforce it in code.
  - **Avoid**: AGPL if freecode wants permissive embedding or a hosted service. Check the license
    boundary before copying code.
  - **Avoid**: proxy-only fallback. FCC switches models inside one harness. It does not switch from
    Claude Code to Gemini CLI when the whole harness is unusable.
- **Sources**: https://github.com/Alishahryar1/free-claude-code

## A6. copilot-api

- **Name / URL / repo**: copilot-api, https://github.com/ericc-ch/copilot-api
- **What it is**: A reverse-engineered proxy that turns GitHub Copilot into OpenAI and Anthropic
  compatible endpoints, "usable with Claude Code". It has a usage dashboard, a `check-usage` command,
  a `/usage` endpoint, rate limiting and a manual approval mode.
- **Routing logic**: None. One account, one upstream. It is a bridge, not a router. It offers
  `--rate-limit N` (minimum seconds between requests) and `--wait` (queue instead of error).
- **Failure detection**: It surfaces Copilot quotas through `/usage` and `check-usage`. It relies on
  the upstream status codes. It also warns loudly about abuse detection.
- **Integration surface**: HTTP, plus `--claude-code` to print a Claude Code launch command.
- **License**: MIT.
- **Activity**: 4,166 stars, 671 forks, pushed 2025-11-10. Latest release `v0.7.0`, 2025-10-05.
  Effectively stale.
- **Lessons for freecode**:
  - **Copy**: a quota readout endpoint. freecode should have one shape for "how much is left" across
    every tool.
  - **Avoid**: reverse-engineered endpoints without a clear risk model. The README itself warns that
    "excessive automated or scripted use ... may trigger GitHub's abuse-detection systems" and that
    anomalous activity "could result in temporary suspension". freecode must treat this as a
    first-class risk, not a footnote.
  - **Note**: OpenCode now supports Copilot natively, so this proxy is mostly obsolete for OpenCode
    users. A dedicated proxy can be outlived by a first-party integration overnight.
- **Sources**: https://github.com/ericc-ch/copilot-api

## A7. kiro-gateway

- **Name / URL / repo**: kiro-gateway, https://github.com/jwadow/kiro-gateway
- **What it is**: A proxy for Kiro IDE and CLI (Amazon Q Developer / CodeWhisperer) that exposes free
  Claude models to any OpenAI or Anthropic client. It supports Kiro IDE credentials, AWS SSO, and a
  multi-account credentials file.
- **Routing logic**: Multi-account failover. "When one account returns an error (429 rate limit, 402
  quota exceeded), the gateway automatically tries the next account from the list. If an account
  fails several times in a row, the gateway temporarily stops using it and periodically checks if it
  has recovered." Single-account mode has no failover.
- **Failure detection**: Explicit `429` and `402` handling, plus retries on `403`, `429` and `5xx`.
  Automatic token refresh before expiry. It scans credential files and folders and adds each as a
  separate account.
- **Integration surface**: HTTP, OpenAI and Anthropic compatible, Docker image, `/health`.
- **License**: AGPL-3.0.
- **Activity**: 2,369 stars, 558 forks, pushed 2026-05-18. Latest release `v2.3`, 2026-02-03.
- **Lessons for freecode**:
  - **Copy**: `402` as a quota signal, distinct from `429`. Many providers use `402` for "credits
    exhausted". A supervisor that only watches for `429` will miss it.
  - **Copy**: "fails several times in a row" before benching an account. One failure is often noise.
  - **Avoid**: multi-account rotation as a default. The README markets using "free Claude models" with
    any client. That is exactly the pattern providers police. freecode should make account pooling opt
    in and warn about the risk.
- **Sources**: https://github.com/jwadow/kiro-gateway

## A8. WindsurfAPI / DevinAPI

- **Name / URL / repo**: WindsurfAPI, https://github.com/dwgx/WindsurfAPI
- **What it is**: A self-hosted gateway that exposes 100+ Windsurf/Devin models through OpenAI Chat,
  OpenAI Responses, Anthropic Messages and Gemini APIs. It lists Claude 4.5/4.6/Opus 4.7/5, GPT-5.x,
  Gemini 2.5/3.x, Grok, Qwen, Kimi, GLM, MiniMax and SWE models.
- **Routing logic**: Not a router in the quality sense. It is a protocol-compatible bridge over one
  upstream account. It has environment switches. The README positions it as BYO-account and forbids
  resale or public relay.
- **Failure detection**: Upstream errors are passed through. Token handling is internal. I did not
  verify a failover policy in the README.
- **Integration surface**: HTTP, four protocols. No ACP, no subprocess control.
- **License**: MIT (with an unusual README request that commercial use requires a star and follow,
  which is not a license term).
- **Activity**: 3,159 stars, 624 forks, pushed 2026-12-12. Latest release `v4.0.2`, 2026-11-25.
- **Lessons for freecode**:
  - **Copy**: protocol breadth. Supporting Chat, Responses, Anthropic and Gemini in one bridge makes
    the backend usable by almost any harness.
  - **Avoid**: the "star and follow or no commercial use" ask. It creates legal ambiguity. freecode
    should use a clean OSI license.
  - **Note**: the Windsurf/Devin rebrand and the volume of model names show how fast the catalog
    churns. freecode needs a remote catalog with dated verification, not a hardcoded list.
- **Sources**: https://github.com/dwgx/WindsurfAPI

## A9. y-router

- **Name / URL / repo**: y-router, https://github.com/luohy15/y-router
- **What it is**: A small Cloudflare Worker that lets Claude Code talk to OpenRouter by translating
  Anthropic requests to OpenRouter.
- **Routing logic**: None. Fixed translation and forward.
- **Failure detection**: Pass-through.
- **Integration surface**: HTTP.
- **License**: MIT.
- **Activity**: 382 stars, 63 forks, pushed 2026-01-11. **Archived**. Latest release unknown (none
  listed).
- **Lessons for freecode**:
  - **Avoid**: building on a single upstream. y-router is archived because its premise (one bridge to
    one aggregator) is fragile.
  - **Copy**: nothing technical. It is useful only as a historical data point: simple bridges die.
- **Sources**: https://github.com/luohy15/y-router

## A10. claude-code-proxy

- **Name / URL / repo**: claude-code-proxy, https://github.com/1rgs/claude-code-proxy
- **What it is**: The original "run Claude Code on OpenAI models" proxy. It maps Anthropic requests
  to an OpenAI-compatible backend.
- **Routing logic**: None. One backend.
- **Failure detection**: Pass-through. No failover.
- **Integration surface**: HTTP.
- **License**: none declared (repo metadata says no license).
- **Activity**: 3,774 stars, 485 forks, pushed 2026-06-23. No release.
- **Lessons for freecode**:
  - **Avoid**: no license. Do not copy code from unlicensed repos.
  - **Note**: demand for this pattern is large (3.7k stars for a thin translator). The value is in the
    mapping, not the code. freecode should ship the mapping as configuration, not as a fork.
- **Sources**: https://github.com/1rgs/claude-code-proxy

---

# B. Programmable gateways

These are general-purpose LLM gateways. They solve multi-provider routing for HTTP traffic. They are
the best source of resilience patterns, and the clearest evidence that freecode cannot win by being
"another gateway".

## B1. LiteLLM

- **Name / URL / repo**: LiteLLM, https://github.com/BerriAI/litellm
- **What it is**: The reference open-source AI gateway and Python SDK. 100+ providers, OpenAI-native
  format, cost tracking, virtual keys, budgets.
- **Routing logic**: Model groups with multiple deployments. Strategies: `simple-shuffle`
  (weighted pick by rpm/tpm, the recommended default), `usage-based-routing-v2` (rate-limit aware),
  `latency-based-routing`, `least-busy`, `cost-based-routing` and custom strategies. Deployments can
  set `rpm`, `tpm`, `rpd` (requests per UTC day), `tpd` (tokens per UTC day) and `daily_reset_time`.
  `weight` biases the pick. `order` gives priority tiers. `enable_weighted_failover` retries inside a
  group before crossing groups. Routing groups let different models use different strategies, and a
  group is callable as a virtual model. Session affinity pins a conversation to one deployment.
- **Failure detection**: Cooldowns per deployment. Default behavior: immediate cooldown on `429`, a
  cooldown when more than 50% of calls fail in a minute, and on `401`/`404`/`408`. Default cooldown is
  5 s. `allowed_fails` and `allowed_fails_policy` tune this per error type. `RetryPolicy` sets retries
  per error class. `fallbacks`, `context_window_fallbacks` and `content_policy_fallbacks` are separate
  chains. `max_parallel_requests` rejects with a `429` that names the deployment and its cap. A
  model group that is fully cooled returns "No deployments available for selected model, Try again in
  60 seconds".
- **Integration surface**: HTTP proxy (OpenAI format), Python SDK, management CLI, Prometheus, Redis
  for shared state. OpenCode, Claude Code and Codex can point at it.
- **License**: MIT core plus a commercial enterprise directory (metadata says NOASSERTION).
- **Activity**: 64,993 stars, 14,014 forks, pushed 2026-12-12. Latest release `v1.113.3`, 2026-12-12.
- **Lessons for freecode**:
  - **Copy**: `rpd`/`tpd` plus `daily_reset_time`. Daily quotas need a reset instant, not just a
    counter. UTC midnight is wrong for many providers.
  - **Copy**: separate fallback chains per failure class. A context-window overflow should go to a
    long-context model. A content refusal should not retry the same family. freecode needs
    "quota fallback", "capability fallback" and "error fallback" as different chains.
  - **Copy**: the exact cooldown error string. It tells the caller what to do next. freecode should
    emit the same quality of terminal message.
  - **Avoid**: 5 s default cooldown for quota exhaustion. A free plan window is hours or days. A
    supervisor that retries every 5 s burns requests and can trip abuse detection.
  - **Avoid**: treating all deployments of a model as interchangeable. In freecode they differ by
    tool, quality, context and ToS risk.
- **Sources**: https://docs.litellm.ai/docs/routing, https://github.com/BerriAI/litellm

## B2. Portkey

- **Name / URL / repo**: Portkey Gateway, https://github.com/Portkey-AI/gateway
- **What it is**: A fast AI gateway with guardrails, 1,600+ models and 50+ guardrails. It is now
  branded "PRISMA AIRS AI Gateway" after the Palo Alto acquisition.
- **Routing logic**: Composable strategies. `fallback` takes an ordered target list and an optional
  `on_status_codes` filter. `loadbalance` takes weighted targets, normalized to 100%, with optional
  sticky sessions keyed on fields such as `metadata.user_id` and a TTL. `conditional` routes on
  request context. Any strategy can nest inside any other, so a fallback can wrap a load-balanced
  cluster.
- **Failure detection**: Fallback triggers on any non-2xx by default, or on a custom list such as
  `[429, 503]`. Sticky sessions use a two-tier memory plus Redis cache.
- **Integration surface**: HTTP, OpenAI and Anthropic compatible, SDKs, configs referenced by ID.
- **License**: MIT.
- **Activity**: 13,509 stars, 1,440 forks, pushed 2026-11-20. Latest release `v1.15.2`, 2026-01-12.
- **Lessons for freecode**:
  - **Copy**: composition. A policy should be a tree, not a flat list. "Try the free cluster, and if
    the whole cluster is down, go to the paid backup" is a real need.
  - **Copy**: `on_status_codes` as an explicit knob. Sometimes you want fallback only on `429`, not on
    a content error.
  - **Copy**: sticky sessions with a TTL. Agent work is stateful. Switching target mid-conversation
    should be deliberate.
  - **Avoid**: provider-only identity. freecode's unit is a tool plus a model plus an account, not a
    provider slug.
- **Sources**: https://portkey.ai/docs/product/ai-gateway/fallbacks,
  https://portkey.ai/docs/product/ai-gateway/load-balancing

## B3. Bifrost

- **Name / URL / repo**: Bifrost, https://github.com/maximhq/bifrost
- **What it is**: A high-performance Go AI gateway. It unifies 23+ providers behind one OpenAI
  compatible API, with MCP gateway and agent gateway features.
- **Routing logic**: Automatic fallbacks between providers and models, plus load balancing across
  multiple API keys. It advertises fast key selection (about 10 ns for a weighted pick). Adaptive load
  balancing is an enterprise feature.
- **Failure detection**: Retries and fallbacks. Governance adds rate limits and budget hard stops.
  Exact status handling is `UNVERIFIED`.
- **Integration surface**: HTTP, OpenAI compatible, embedded Go SDK, Docker, Kubernetes.
- **License**: Apache-2.0.
- **Activity**: 10,377 stars, 1,747 forks, pushed 2026-12-12. Latest release `transports/v2.9.1`,
  2026-12-11.
- **Lessons for freecode**:
  - **Copy**: keep the hot path cheap. A router that adds tens of milliseconds to every turn is a
    tax on the agent loop. Weighted selection should be O(1).
  - **Copy**: budget hard stops as a safety rail. A free tool with a surprise paid overage is worse
    than a failure.
  - **Avoid**: enterprise-gating the adaptive logic. freecode should make the adaptive part open.
- **Sources**: https://github.com/maximhq/bifrost

## B4. Cloudflare AI Gateway

- **Name / URL / repo**: Cloudflare AI Gateway, https://developers.cloudflare.com/ai-gateway/
- **What it is**: A hosted gateway for analytics, caching, rate limiting and routing, available on all
  plans.
- **Routing logic**: Model aliases with fallbacks, plus "dynamic routes" for conditional flows. The
  docs describe routing as "choose models and fallbacks with model aliases, or build conditional
  flows with dynamic routes".
- **Failure detection**: Request retries and model fallback are listed features. Exact trigger rules
  are `UNVERIFIED`.
- **Integration surface**: One-line base URL change for supported providers, plus Workers bindings.
- **License**: Closed hosted service.
- **Activity**: N/A (not a repo). Docs page modified 2026-11-04.
- **Lessons for freecode**:
  - **Copy**: aliases as the user-facing contract. Users should name a policy ("fast-free"), not a
    model ID that dies next month.
  - **Avoid**: hosted-only. freecode must work offline and on a laptop with no account.
- **Sources**: https://developers.cloudflare.com/ai-gateway/,
  https://developers.cloudflare.com/ai-gateway/features/routing/

## B5. Vercel AI Gateway

- **Name / URL / repo**: Vercel AI Gateway, https://vercel.com/docs/ai-gateway
- **What it is**: A hosted gateway for any cloud or language. It centralizes credentials, logs,
  budgets and prompt caching, and routes across providers.
- **Routing logic**: Provider failover plus ordered provider and model fallbacks. Provider ordering is
  explicit (`provider.order`), and model fallbacks are a separate ordered list. Budgets are scoped to
  team, project, key or member.
- **Failure detection**: After a budget is exceeded, every request in scope gets an HTTP `402`,
  including BYOK requests. Provider failover covers unhealthy providers. Prompt caching is automatic.
- **Integration surface**: HTTP, AI SDK, OpenAI and Anthropic compatible, coding-agent guides for
  Claude Code, Codex, Cursor and OpenCode.
- **License**: Closed hosted service.
- **Activity**: N/A. Docs last updated 2026-11-25.
- **Lessons for freecode**:
  - **Copy**: `402` for budget and quota exhaustion, with the scope named in the error. freecode
    should do the same: name which pool is empty and when it resets.
  - **Copy**: first-class coding-agent onboarding. A page per harness with the exact env vars is worth
    more than a generic API doc.
  - **Avoid**: requiring an account to get a key. That is the opposite of Tier 0.
- **Sources**: https://vercel.com/docs/ai-gateway

## B6. Requesty

- **Name / URL / repo**: Requesty, https://docs.requesty.ai/
- **What it is**: A drop-in OpenAI and Anthropic proxy with 600+ models from 30+ providers. It offers
  free models with no credit card, 200 requests per day, and a 5% service fee on top-ups.
- **Routing logic**: Three layers. A bare model name is a "Managed Policy": Requesty picks the best
  provider per request and fails over. `provider/model` pins one provider. `policy/<name>` uses a
  user-created fallback, load-balancing or latency policy. There is also EU routing via
  `router.eu.requesty.ai`.
- **Failure detection**: Failover and latency routing. Errors and fixes are documented by code. Exact
  trigger rules are `UNVERIFIED`.
- **Integration surface**: HTTP, OpenAI and Anthropic SDKs, a CLI, and guides for Claude Code, Codex,
  Cursor, OpenCode, Pi, Copilot, Hermes and others.
- **License**: Closed service.
- **Activity**: N/A.
- **Lessons for freecode**:
  - **Copy**: the naming ladder. A bare name means "you choose", `provider/model` means "pin", and
    `policy/name` means "my rule". Users understand this immediately.
  - **Copy**: a fixed free allowance per day with the same routing and logs as paid. It builds trust.
  - **Avoid**: a service fee model if the product promise is "free". freecode should be free software
    with no meter.
- **Sources**: https://docs.requesty.ai/

## B7. one-api

- **Name / URL / repo**: one-api, https://github.com/songquanpeng/one-api
- **What it is**: A Chinese LLM API management and distribution system. It pools upstream "channels"
  (provider accounts and keys), exposes one OpenAI compatible API, and manages users, quota and
  billing.
- **Routing logic**: Channel pools with priorities and weights, model mapping, and retries. A caller
  can pin a channel by appending `-CHANNEL_ID` to the token. It periodically updates channel balance
  (`CHANNEL_UPDATE_FREQUENCY`) and tests channels (`CHANNEL_TEST_FREQUENCY`).
- **Failure detection**: Channel-level retry and disable on failure, plus periodic channel tests. The
  FAQ mentions upstream `429` as a cause of channel errors. Exact policy is `UNVERIFIED`.
- **Integration surface**: HTTP, OpenAI compatible, web console, Docker.
- **License**: MIT.
- **Activity**: 37,552 stars, 6,886 forks, pushed 2026-01-09. Latest release `v0.6.10`, 2025-02-02.
  Stale.
- **Lessons for freecode**:
  - **Copy**: periodic channel tests with a configurable interval. A dead free provider should be
    discovered before a user hits it.
  - **Copy**: balance refresh on a schedule, not only on request. Quota data should be warm.
  - **Avoid**: the billing and multi-tenant scope. freecode is a single-user tool. Do not build an
    admin console for a problem the user does not have.
- **Sources**: https://github.com/songquanpeng/one-api

## B8. new-api

- **Name / URL / repo**: new-api, https://github.com/QuantumNous/new-api
- **What it is**: A modern fork and successor to one-api. Self-hosted AI gateway with OpenAI, Claude
  and Gemini compatible APIs, model routing, access control, usage and cost management.
- **Routing logic**: Model mappings, channel priorities and weights, retries, channel affinity, and
  multiple upstream keys per channel. It has a plugin marketplace and protocol conversion
  ("RelayKit") between the four text protocols.
- **Failure detection**: Channel retries and health checks. The README lists "retries, channel
  affinity". Exact policy is `UNVERIFIED`.
- **Integration surface**: HTTP, four protocols, WebSocket, web console in seven languages, Docker.
- **License**: AGPL-3.0.
- **Activity**: 53,389 stars, 13,120 forks, pushed 2026-12-12. Latest release `v1.0.0-rc.52`,
  2026-11-27.
- **Lessons for freecode**:
  - **Copy**: channel affinity. Keeping a session on one account avoids cache misses and reduces the
    chance of a mid-task switch.
  - **Copy**: protocol conversion as a first-class module. freecode will need Anthropic in, OpenAI
    out, and Gemini sideways.
  - **Avoid**: AGPL if the plan is to embed or host.
- **Sources**: https://github.com/QuantumNous/new-api

## B9. gpt4free (g4f) provider rotation

- **Name / URL / repo**: gpt4free, https://github.com/xtekky/gpt4free
- **What it is**: A large collection of reverse-engineered providers and client libraries that give
  free access to many models. It includes a web UI, an API, and a Python package.
- **Routing logic**: Source-level rotation. `RotatedProvider` shuffles a provider list once, keeps
  non-cooling providers first, then round-robins on failure. `IterListProvider` tries providers in
  order and can retry a single provider. Model aliases can map one requested model to a provider's
  real model, and an alias list picks randomly.
- **Failure detection**: `ProviderCircuitBreaker` with `MAX_CONSECUTIVE_FAILURES = 3` and
  `COOLDOWN_SECONDS = 60`. `MissingAuthError` and `NoValidHarFileError` do not count as failures. A
  provider that starts streaming content then fails is **not** retried (`if started: raise e`), which
  prevents duplicated partial output.
- **Integration surface**: Python library, HTTP API, web UI, CLI. No ACP.
- **License**: GPL-3.0.
- **Activity**: 67,187 stars, 13,411 forks, pushed 2026-12-12. Latest release `v9.2.4`, 2026-12-12.
- **Lessons for freecode**:
  - **Copy**: the "started" guard. Once output has begun, do not fail over silently. freecode must
    make the same decision at the process level: after the agent has edited files, switching tools is
    a handoff, not a retry.
  - **Copy**: the 3-failure, 60 s breaker as a sane default for *transient* failures.
  - **Copy**: telling the client which provider served the request (`ProviderInfo`) before the
    stream. Observability must be built into the protocol, not bolted on.
  - **Avoid**: GPL code and reverse-engineered providers. The legal and ban risk is high. Also avoid
    "shuffle" as a quality policy: random is not a ranking.
- **Sources**: https://github.com/xtekky/gpt4free,
  https://github.com/xtekky/gpt4free/blob/main/g4f/providers/retry_provider.py

## B10. ClawRouter

- **Name / URL / repo**: ClawRouter, https://github.com/BlockRunAI/ClawRouter
- **What it is**: An "agent-native" LLM router. It analyzes each request across 15 dimensions and
  routes to the cheapest capable model in under 1 ms, locally. It supports 90+ models, 9 free models,
  and payment by card or USDC over x402.
- **Routing logic**: A local classifier scores the request, then picks from a model catalog with
  price and capability data. There is an `auto` profile and a `free` profile. It works as a plugin for
  OpenClaw and as a local proxy on port 8402.
- **Failure detection**: Not documented in the README beyond "cheapest capable model". `UNVERIFIED`.
  The OmniRoute README credits ClawRouter with "emergency zero-cost fallback" and request
  deduplication.
- **Integration surface**: HTTP proxy, npm CLI, OpenClaw plugin, separate Claude Code and Hermes
  integrations.
- **License**: MIT.
- **Activity**: 6,674 stars, 651 forks, pushed 2026-12-12. Latest release `v0.12.350`, 2026-12-12.
- **Lessons for freecode**:
  - **Copy**: local classification with a hard latency budget. The routing decision must not cost
    more than a fraction of a turn.
  - **Copy**: a `free` profile that is a first-class citizen, not a fallback.
  - **Avoid**: payment rails. freecode's promise is free. Crypto or card billing adds surface and
    distrust.
- **Sources**: https://github.com/BlockRunAI/ClawRouter

## B11. NanoGPT (brief)

- **Name / URL / repo**: NanoGPT, https://nano-gpt.com
- **What it is**: A subscription plus pay-as-you-go router with one API key for many models, a Pro
  allowance, and per-key billing modes.
- **Routing logic**: Per-key billing mode ("subscription only" or paygo) and model-level inclusion in
  the Pro allowance. No public per-request quality router was documented at the root docs page.
  `UNVERIFIED` for failover behavior.
- **Failure detection**: `UNVERIFIED`.
- **Integration surface**: HTTP, OpenAI, Responses and Anthropic compatible.
- **License**: Closed.
- **Activity**: N/A.
- **Lessons for freecode**:
  - **Copy**: per-key billing mode. A credential should declare whether it may spend money.
  - **Avoid**: subscription framing. It is a different product.
- **Sources**: https://docs.nano-gpt.com/

---

# C. Quality and cost model routers

This group answers "which model for this request". It is the most mature research area, and the least
directly reusable, because freecode chooses a *tool* first.

## C1. OpenRouter Auto, Auto Code and Free Router

- **Name / URL / repo**: OpenRouter, https://openrouter.ai
- **What it is**: The largest model aggregator. It has three router products: `openrouter/auto` (a
  general router), `openrouter/auto-code` (a coding-tuned policy on the same engine), and
  `openrouter/free` (a free-only router). `:free` is a catalog variant on individual models.
- **Routing logic**: The Auto router narrows the model pool by guardrails, ZDR, provider
  restrictions, BYOK and allowed/excluded models. A fast decision model rates 11 aspects of the
  request in one call (task type, task change, difficulty, speed need, vision, codebase knowledge,
  whether a bigger model or more thinking would help). The policy weighs that rating against live
  prices, cache status and benchmark performance within a cost tier (`low`, `medium`, `high`). It
  then routes through normal provider routing, so provider health, latency and price still apply.
  Later turns carry session signals (struggle, cache warmth). The Free Router filters free models by
  required capabilities and then picks **at random**.
- **Failure detection**: A request that fails is retried on the remaining providers. Provider
  selection downweights 429 bursts, errors and latency spikes, and removes a provider whose errors
  are far worse than its peers until it recovers. Free-model limits: 20 requests per minute, 50 per
  day under 10 all-time credits, 1000 per day at 10+ credits. `GET /api/v1/key` returns
  `free_model_daily_requests` with `used`, `limit` and `remaining`. A mid-stream rate limit arrives as
  an SSE chunk with `finish_reason: "error"` and `error.code: 429`, because the HTTP 200 was already
  sent. Free-model `429` responses carry `X-RateLimit-Limit`, `X-RateLimit-Remaining` and
  `X-RateLimit-Reset`.
- **Integration surface**: HTTP, OpenAI/Responses/Anthropic compatible. Any harness that accepts a
  base URL can use it.
- **License**: Closed service.
- **Activity**: N/A. The docs and model catalog are live.
- **Lessons for freecode**:
  - **Copy**: rate the request before choosing. freecode should classify the turn (plan, edit, debug,
    review, summarize) and pick a tool plus model for that class.
  - **Copy**: expose `free_model_daily_requests` style counters. A single "remaining today" number per
    target is the most useful quota primitive.
  - **Copy**: mid-stream error handling. A quota can be hit after the first token. freecode must
    detect it inside the stream and decide whether to finish, hand off, or stop.
  - **Avoid**: random selection from the free pool. It destroys quality predictability. This is the
    single clearest weakness in the largest free router, and freecode can beat it with sentiment and
    task-fit ranking.
  - **Avoid**: account or key multiplication. OpenRouter states: "Making additional accounts or API
    keys will not affect your rate limits, as we govern capacity globally." Many freecode users will
    assume the opposite. Say it plainly.
- **Sources**: https://openrouter.ai/docs/features/model-routing,
  https://openrouter.ai/docs/guides/routing/routers/free-router,
  https://openrouter.ai/docs/guides/routing/model-variants/free,
  https://openrouter.ai/docs/api-reference/limits

## C2. RouteLLM

- **Name / URL / repo**: RouteLLM, https://github.com/lm-sys/RouteLLM
- **What it is**: An LMSYS research framework for serving and evaluating LLM routers. It routes
  between a strong and a weak model to save cost at maintained quality.
- **Routing logic**: Trained routers (`mf` matrix factorization, `sw_ranking` similarity-weighted
  ranking, `bert` classifier, `causal_llm`) score query difficulty. A calibrated cost threshold maps
  to a percentage of strong-model calls. It ships as a drop-in OpenAI client and an OpenAI compatible
  server. Model support uses LiteLLM.
- **Failure detection**: None. It is a quality classifier, not a reliability layer.
- **Integration surface**: Python SDK, OpenAI compatible server.
- **License**: Apache-2.0.
- **Activity**: 5,765 stars, 466 forks, pushed 2024-08-10. No releases. Effectively unmaintained.
- **Lessons for freecode**:
  - **Copy**: threshold calibration. "Send 30% of turns to the strong model" is a policy a user can
    reason about and tune.
  - **Copy**: evaluate the router on your own traffic. The paper's core lesson is that router quality
    is dataset-dependent. freecode should ship a small local eval, not a fixed leaderboard.
  - **Avoid**: two-model thinking. freecode has tens of targets with different quotas and
    capabilities. The strong/weak abstraction is too coarse.
  - **Avoid**: stale research code. No release in over two years.
- **Sources**: https://github.com/lm-sys/RouteLLM

## C3. Not Diamond

- **Name / URL / repo**: Not Diamond, https://www.notdiamond.ai/
- **What it is**: A commercial "intelligent model router for coding agents". It claims +5% accuracy
  and 50% cost savings, and positions itself as a layer inside existing harnesses and gateways.
- **Routing logic**: It predicts the best model per input, and integrates with the customer's gateway
  and harness instead of replacing them. The site lists OpenRouter as a partner and quotes OpenRouter's
  CEO saying Not Diamond powers "intelligent routing". It is now gated behind a waitlist for coding
  agents.
- **Failure detection**: Not its job. It recommends a model. Execution and failover stay in the
  customer's gateway.
- **Integration surface**: API for recommendations, harness and gateway integrations.
- **License**: Closed. The public Python SDK repo is archived (91 stars, last push 2025-12-11).
- **Activity**: Company site live. Python SDK archived. Waitlist for the coding product.
- **Lessons for freecode**:
  - **Copy**: separate the *decision* from the *execution*. A clean "recommend a target" interface can
    be tested and replaced. freecode's scheduler should be a pure function of state plus policy.
  - **Copy**: sell the routing decision, not a proxy. The harness stays.
  - **Avoid**: dependence on a hosted classifier. It breaks offline use and adds a network call to
    every turn.
- **Sources**: https://www.notdiamond.ai/, https://github.com/Not-Diamond/notdiamond-python

## C4. Martian

- **Name / URL / repo**: Martian, https://withmartian.com
- **What it is**: Originally a model router ("Martian Router") with an interpretable routing approach.
  The current site is a research lab page ("Thesean AI", "a lab building best execution for LLMs")
  with posts on interpretability, ARES (online RL for coding agents) and Code Review Bench.
- **Routing logic**: The current public site does not document a router product. The old router docs
  are not reachable. Treat the router as **discontinued or repositioned**, `UNVERIFIED`.
- **Failure detection**: N/A.
- **Integration surface**: N/A on the current site.
- **License**: Closed.
- **Activity**: Site live. No router repo found in the org search.
- **Lessons for freecode**:
  - **Note**: router companies pivot. A dependency on a hosted router is a dependency on their
    business model. freecode's core must be local and open.
  - **Copy**: the research angle. "Best execution" for a task is the right framing. It is more
    durable than "cheapest model".
- **Sources**: https://withmartian.com/

## C5. Kilo auto models

- **Name / URL / repo**: Kilo Code and Kilo Gateway, https://kilo.ai / https://github.com/Kilo-Org/kilocode
- **What it is**: An all-in-one agentic engineering platform (VS Code, JetBrains, CLI) plus a gateway at
  `https://ai-gateway.kilo.ai/api/v1` with hundreds of models. Kilo was acquired by Anaconda.
- **Routing logic**: Four virtual auto models.
  - `kilo-auto/frontier`: reads the `x-kilocode-mode` header and maps mode to model. `plan`, `general`,
    `architect`, `orchestrator`, `ask`, `debug` go to Claude Opus 4.7. `build`, `explore`, `code` go to
    Claude Sonnet 4.6.
  - `kilo-auto/efficient`: classifies task difficulty in session context and routes to the cheapest
    model proven accurate enough. When it cannot decide, it falls back to `z-ai/glm-5.3-flash`.
  - `kilo-auto/free`: "deterministic affinity across available candidates", selected per session from
    a curated free set. The mapping changes server-side.
  - `kilo-auto/small`: routes to a small model for session titles, commit messages and summaries. It
    uses the paid variant when the account has balance, otherwise the `:free` variant.
  Free models are available to anonymous users at 200 requests per hour per IP.
- **Failure detection**: `efficient` falls back to a fixed baseline when it cannot classify. The
  gateway handles provider errors. Exact `429` handling is `UNVERIFIED`.
- **Integration surface**: HTTP gateway plus the Kilo extension and CLI. ACP is not mentioned.
- **License**: MIT for the repo. Gateway is a hosted service.
- **Activity**: 28,291 stars, 3,452 forks, pushed 2026-12-12. Latest release `v7.8.44`, 2026-12-06.
- **Lessons for freecode**:
  - **Copy**: mode-aware routing. The agent already knows if it is planning or building. Use that
    signal instead of guessing from the prompt.
  - **Copy**: a deterministic free tier. "Same session, same model" beats random selection for
    cache warmth and predictability.
  - **Copy**: balance-aware selection for the small model. A free user should never silently spend.
  - **Avoid**: server-side opaque mappings. Users cannot audit why they got a model. freecode should
    show the mapping and let the user pin it.
- **Sources**: https://kilo.ai/docs/gateway/models-and-providers,
  https://kilo.ai/docs/gateway

## C6. Cursor Auto (now documented under Grok Build)

- **Name / URL / repo**: Cursor, https://cursor.com/docs/models
- **What it is**: Cursor's model picker includes Auto, a routing mode that chooses a model per
  request. As of 2026-12-12, `cursor.com/docs/models` serves "Grok Build" documentation (the product
  is branded as part of "The X Subscription") and describes a "Grok Build Router".
- **Routing logic**: Auto has three modes: **Cost** (classic Auto), **Balance** and **Intelligence**.
  Cost bills as an included-model request and draws from the weekly pool whatever model serves it.
  Balance and Intelligence bill at the routed model's list price on Teams and Enterprise. The router
  picks among included and third-party models per request based on the optimization mode. Individual
  plans have Cost mode only. Free and Plus plans have no Auto at all.
- **Failure detection**: Not documented on that page. The page says "Requests are never downgraded in
  quality or speed", which is a claim about their router, not a failure policy. `UNVERIFIED`.
- **Integration surface**: IDE and CLI. No public routing API.
- **License**: Closed.
- **Activity**: N/A. Page live. Plan names and pricing changed in 2026 (Free, Plus, Premium, Super,
  Ultra, Teams, Enterprise; legacy plans retained).
- **Lessons for freecode**:
  - **Copy**: named optimization modes. Users understand Cost, Balance and Intelligence. freecode
    should expose three named policies rather than a weight slider.
  - **Avoid**: hiding which model served the request. Cursor shows it only on hover. freecode should
    always print the resolved target.
  - **Note**: the rebrand shows how unstable vendor naming is. Do not hardcode product names in the
    ranker.
- **Sources**: https://cursor.com/docs/models

## C7. GitHub Copilot auto model selection and Copilot Fusion

- **Name / URL / repo**: GitHub Copilot, https://docs.github.com/en/copilot/concepts/models/auto-model-selection
- **What it is**: Two routing systems. Auto model selection picks a model per task. Copilot Fusion
  picks a model *and* an execution pattern, then returns one response.
- **Routing logic**: Auto tracks real-time system health and availability, and evaluates task
  complexity. It routes along "natural cache boundaries and large drifts in conversation complexity"
  to avoid cache costs without quality gain. It has three tiers: Efficiency (cost), Balance (cost,
  quality, latency) and Intelligence (quality). Paid plans get a 10% discount while using Auto.
  Fusion adds three execution patterns: Single (one model), Cascade (an efficient model drafts, a
  judge decides to accept or escalate) and Critique (one model drafts, several critique in parallel,
  the original revises). Fusion has effort levels: Standard, High and Max (plus Fast for VS Code
  inline chat only). Fusion keeps the main conversation on the same model when possible so cached
  tokens survive.
- **Failure detection**: Health and availability are inputs to routing. The docs do not publish the
  status codes or the retry policy. `UNVERIFIED`.
- **Integration surface**: IDE, CLI, GitHub.com, mobile. Auto is not available in Copilot CLI, but
  Fusion is generally available in Copilot CLI.
- **License**: Closed.
- **Activity**: N/A. Docs live. Fusion discount runs through 2026-12-31.
- **Lessons for freecode**:
  - **Copy**: Cache-boundary routing. Switching models mid-session throws away the prompt cache. Free
    tools often have small context, so a switch is expensive. freecode should switch at turn
    boundaries and only when the gain is real.
  - **Copy**: the cascade pattern. Let a cheap free model draft, then escalate only if a judge or a
    failing test says so. This is the cheapest way to use a strong free quota.
  - **Copy**: "keep the main conversation on one model, send helpers only the context they need".
  - **Avoid**: silent quality tiers. If freecode routes to a weaker model, say so.
- **Sources**: https://docs.github.com/en/copilot/concepts/models/auto-model-selection,
  https://docs.github.com/en/copilot/concepts/models/copilot-fusion

---

# D. In-harness role routing

These are not routers. They show how an agent can use different models for different *roles* inside a
task. freecode should treat role as a first-class routing dimension.

## D1. Aider architect and editor models

- **Name / URL / repo**: Aider, https://github.com/Aider-AI/aider
- **What it is**: A terminal pair-programming agent. It supports code, ask, architect and help modes.
- **Routing logic**: Architect mode sends the request to a main model that proposes a solution, then
  to an editor model that turns the proposal into edits. Defaults pick an editor based on the main
  model, and `--editor-model` overrides it. A separate `--weak-model` handles summaries and commit
  messages. This is role routing: planner, editor, summarizer.
- **Failure detection**: No failover. A model error ends the turn.
- **Integration surface**: CLI, Python package, `--message` for scripting, OpenAI compatible base URL.
- **License**: Apache-2.0.
- **Activity**: 50,447 stars, 5,178 forks, pushed 2026-05-22. No release listed on the repo (it
  releases via PyPI).
- **Lessons for freecode**:
  - **Copy**: the planner/editor split. It lets a strong reasoning model pair with a cheap, reliable
    editor. On free tiers this matters more, because strong reasoning quotas are scarce.
  - **Copy**: a weak model for summaries and commit messages. Do not spend a scarce quota on
    bookkeeping.
  - **Avoid**: assuming one model can do both. Many free models are good at edits but poor at
    planning, and the reverse.
- **Sources**: https://aider.chat/docs/usage/modes.html

## D2. Plandex model packs

- **Name / URL / repo**: Plandex, https://github.com/plandex-ai/plandex
- **What it is**: A terminal agent for large tasks, with a 2M token effective context by default.
- **Routing logic**: Curated "model packs" combine models from multiple providers for different
  tradeoffs of capability, cost and speed. There are open-source and provider-specific packs. The
  exact role mapping inside a pack is `UNVERIFIED` (docs URL failed).
- **Failure detection**: The README describes "multiple fallback layers" for file-edit validation,
  not for provider failure.
- **Integration surface**: CLI, server, OpenAI compatible providers.
- **License**: MIT.
- **Activity**: 15,940 stars, 1,191 forks, pushed 2025-10-03. Latest release `server/v2.2.1`,
  2025-07-16.
- **Lessons for freecode**:
  - **Copy**: packs as a user-facing bundle. "Best free coding pack" is easier to choose than ten
    individual settings.
  - **Avoid**: opaque packs. Users should be able to expand a pack into its targets.
- **Sources**: https://github.com/plandex-ai/plandex

## D3. Continue model roles

- **Name / URL / repo**: Continue, https://github.com/continuedev/continue
- **What it is**: An open-source IDE agent and CLI with a config file that assigns models to roles.
- **Routing logic**: Roles include chat, autocomplete, edit, apply, embed and rerank, each with its
  own model and provider. This is documented in Continue's config reference. I did not fetch that
  reference on 2026-12-12, so treat the exact role list as `UNVERIFIED`.
- **Failure detection**: No cross-model failover documented.
- **Integration surface**: IDE extension, CLI (`cn`), config file.
- **License**: Apache-2.0.
- **Activity**: 36,662 stars, 5,630 forks, pushed 2026-12-09. Latest release `v2.1.0-vscode`,
  2026-06-19.
- **Lessons for freecode**:
  - **Copy**: role as a config key. freecode's policy should say "autocomplete may use the cheapest
    free model; review must use the best available".
  - **Avoid**: per-role model IDs without capability checks.
- **Sources**: https://github.com/continuedev/continue (config reference, `UNVERIFIED` this pass)

## D4. aichat

- **Name / URL / repo**: aichat, https://github.com/sigoden/aichat
- **What it is**: An all-in-one LLM CLI with shell assistant, chat REPL, RAG, tools and agents, across
  20+ providers.
- **Routing logic**: "Roles" bind a prompt to a model configuration. A role can select a different
  provider and model. There is a built-in HTTP server (`aichat --serve`) with an OpenAI compatible
  endpoint. No automatic failover.
- **Failure detection**: Pass-through errors. No cooldown or failover.
- **Integration surface**: CLI, HTTP server, config file.
- **License**: Apache-2.0.
- **Activity**: 10,656 stars, 768 forks, pushed 2026-02-23. Latest release `v0.30.0`, 2025-07-06.
- **Lessons for freecode**:
  - **Copy**: roles as small, shareable config units. A user can publish "free-review" and "free-edit"
    roles.
  - **Avoid**: no failover. It is a good shell tool, not a supervisor.
- **Sources**: https://github.com/sigoden/aichat

## D5. simonw/llm and its plugin ecosystem

- **Name / URL / repo**: LLM, https://github.com/simonw/llm
- **What it is**: A Python CLI and library for LLMs, with a plugin system, SQLite logging, templates,
  fragments, tools and embeddings.
- **Routing logic**: Model aliases and per-invocation `-m`. Provider plugins add models. The official
  plugin directory has **no router or failover plugin**. The closest community project is
  `llm-consortium` (410 stars), which runs several models in parallel and iteratively refines toward
  consensus. That is quality ensembling, not failover.
- **Failure detection**: None built in.
- **Integration surface**: CLI, Python API, plugins.
- **License**: Apache-2.0.
- **Activity**: 13,000 stars, 1,165 forks, pushed 2026-12-12. Latest release `0.38`, 2026-11-17.
- **Lessons for freecode**:
  - **Copy**: SQLite logging of every call. freecode should log every attempt with target, reason,
    latency and outcome, queryable offline.
  - **Copy**: the plugin boundary. A provider is a small adapter, not a framework.
  - **Note**: the absence of a router plugin after three years is evidence that routing is hard to
    bolt on after the fact. It belongs in the core.
- **Sources**: https://llm.datasette.io/en/stable/plugins/directory.html,
  https://github.com/irthomasthomas/llm-consortium

## D6. any-llm (Mozilla)

- **Name / URL / repo**: any-llm, https://github.com/mozilla-ai/any-llm
- **What it is**: A unified Python interface over provider SDKs. It emphasizes using official SDKs
  instead of reimplementing provider protocols, and it is positioned as a lighter LiteLLM
  alternative.
- **Routing logic**: Provider plus model selection. No documented router, fallback chain or quota
  logic. It is an abstraction layer, not a gateway.
- **Failure detection**: Provider errors are raised. No cooldown.
- **Integration surface**: Python SDK. Not an HTTP proxy by default.
- **License**: Apache-2.0.
- **Activity**: 2,280 stars, 281 forks, pushed 2026-12-11. Latest release `1.58.1`, 2026-12-10.
- **Lessons for freecode**:
  - **Copy**: thin adapters over official SDKs. Less protocol drift.
  - **Avoid**: a "unified interface" as the product. It is a commodity. The scheduler is the product.
- **Sources**: https://github.com/mozilla-ai/any-llm

## D7. OpenCode multi-provider

- **Name / URL / repo**: OpenCode, https://github.com/anomalyco/opencode (formerly `sst/opencode`)
- **What it is**: The leading open-source coding agent, 232k stars. It has a provider catalog from
  models.dev, `/connect`, `/models`, custom providers, policies that allow or deny providers, and a
  "Claude Agent" provider that runs Claude Code itself as a backend.
- **Routing logic**: Manual model selection. Providers can be added with a package and base URL.
  OpenCode retries a timed-out request up to three times. I searched the repository for fallback
  logic: the only hits are unrelated (session title fallback, WebSocket transport fallback, policy
  fallback). There is **no cross-provider model failover**. A failed model returns
  `Model unavailable: provider/model`.
- **Failure detection**: Transport timeouts (5 min headers, 15 min between chunks, configurable) and a
  three-retry policy. Provider errors surface to the session. No quota-aware switching.
- **Integration surface**: TUI, server, SDK, ACP (`opencode acp`), plugins. It is also a target for
  many routers.
- **License**: MIT.
- **Activity**: 232,604 stars, 31,890 forks, pushed 2026-12-12. Latest release tag in the repo is a
  component tag (`process-daemon-v0.6.1`), so use npm `@opencode/cli` for the product version.
- **Lessons for freecode**:
  - **Copy**: the provider catalog and the `/connect` UX. Credential setup is the biggest friction in
    this space.
  - **Copy**: policies (`provider.use` allow/deny). Enterprises need a hard allowlist.
  - **Avoid**: manual model choice as the only mode. Most users do not know which free model is best
    today. That is freecode's job.
  - **Note**: OpenCode is both a target and a host. freecode can spawn it, and freecode can also be a
    provider inside it. Support both directions.
- **Sources**: https://opencode.ai/docs/providers/, https://github.com/anomalyco/opencode

---

# E. Agent orchestrators

This is freecode's real neighbourhood: tools that spawn and supervise coding agents. Almost none of
them route by quota. That is the gap.

## E1. Claude Squad

- **Name / URL / repo**: Claude Squad, https://github.com/smtg-ai/claude-squad
- **What it is**: A terminal app that manages multiple Claude Code, Codex, Gemini and Aider instances
  in separate git workspaces, using tmux.
- **Routing logic**: None. The user picks the program with `-p` or configures a default. Each task
  gets an isolated workspace. It has an auto-accept ("yolo") mode.
- **Failure detection**: None beyond the process exiting. No quota awareness.
- **Integration surface**: TUI over tmux. It drives arbitrary commands, so it is effectively a PTY
  supervisor. No ACP.
- **License**: AGPL-3.0.
- **Activity**: 8,965 stars, 649 forks, pushed 2026-11-13. Latest release `v1.0.20`, 2026-08-20.
- **Lessons for freecode**:
  - **Copy**: worktree isolation per task. It is the cleanest way to run parallel agents without
    conflicts.
  - **Copy**: `-p "<command>"` as the program abstraction. freecode needs the same escape hatch for
    unknown tools.
  - **Avoid**: tmux as the only transport. Parsing a TUI is fragile. Prefer ACP, then JSON, then PTY.
  - **Avoid**: no quota state. Claude Squad will happily start a fifth Claude task on an exhausted
    plan.
- **Sources**: https://github.com/smtg-ai/claude-squad

## E2. Vibe Kanban

- **Name / URL / repo**: Vibe Kanban, https://github.com/BloopAI/vibe-kanban
- **What it is**: A kanban board for coding agents. Each workspace gets a branch, a terminal, a dev
  server and a diff review. It supports 10+ agents, including Claude Code, Codex, Gemini CLI, Copilot,
  Amp, Cursor, OpenCode, Droid, CCR and Qwen Code.
- **Routing logic**: The user assigns an agent to a task. No automatic routing. It does have a
  first-class CCR integration, which suggests users already want routing.
- **Failure detection**: None documented. Task state is manual.
- **Integration surface**: Web UI plus local server, `npx vibe-kanban`. It launches agent CLIs.
- **License**: Apache-2.0.
- **Activity**: 28,981 stars, 3,090 forks, pushed 2026-12-05. Latest release `v0.1.48`, 2026-12-05.
  **The project is sunsetting** (banner on the README).
- **Lessons for freecode**:
  - **Copy**: the review loop. Agents produce diffs, humans review inline, feedback goes back to the
    same agent. freecode needs a review surface even as a CLI.
  - **Copy**: agent-agnostic workspace abstraction.
  - **Avoid**: building a board as the product. The category is consolidating and one major player is
    already shutting down.
  - **Note**: the sunset is a warning. Orchestration UIs churn. A CLI plus a stable protocol has
    better odds.
- **Sources**: https://github.com/BloopAI/vibe-kanban

## E3. Conductor

- **Name / URL / repo**: Conductor, https://conductor.build
- **What it is**: A macOS app that runs parallel Claude Code, Codex and Cursor agents in isolated
  workspaces, with a review and merge view.
- **Routing logic**: User assigns an agent per workspace. No automatic routing.
- **Failure detection**: Not documented publicly.
- **Integration surface**: Desktop app. No public CLI or ACP documented.
- **License**: Closed source.
- **Activity**: Latest release `0.105.0` (site changelog). Active.
- **Lessons for freecode**:
  - **Copy**: the "parallel agents, one review queue" UX. It is the mental model users already have.
  - **Avoid**: closed and Mac-only. freecode must be cross-platform and scriptable.
- **Sources**: https://conductor.build/

## E4. Xum (formerly Mux, by Coder)

- **Name / URL / repo**: Xum, https://github.com/coder/mux (renamed to `coder/xum`)
- **What it is**: A desktop "coding agent multiplexer". Isolated workspaces (local, git worktree, SSH),
  multi-model support, VS Code extension, cost tab, and a custom agent loop.
- **Routing logic**: User picks a model per workspace. Supports Anthropic, OpenAI, xAI, Ollama and
  OpenRouter. No automatic failover.
- **Failure detection**: The agent loop surfaces errors. No quota routing.
- **Integration surface**: Desktop app, VS Code extension, server mode with a mobile UI. acpx ships a
  `mux` launch profile, which most likely drives this tool (the profile predates the rename, so treat
  the link as `UNVERIFIED`).
- **License**: AGPL-3.0.
- **Activity**: 2,082 stars, 142 forks, pushed 2026-12-12. Latest release `0.32.6-nightly.223`,
  2026-12-12.
- **Lessons for freecode**:
  - **Copy**: runtime choice per workspace (local, worktree, SSH). freecode should not assume a local
    checkout.
  - **Copy**: a cost tab. Even free users want to see what they saved.
  - **Avoid**: owning the agent loop. Xum implements its own loop, which puts it in competition with
    Claude Code and Codex. freecode should orchestrate existing loops.
- **Sources**: https://github.com/coder/xum

## E5. Sculptor (Imbue)

- **Name / URL / repo**: Sculptor, https://github.com/imbue-ai/sculptor
- **What it is**: A desktop app for running coding agents in parallel in isolated workspaces. It ships
  with the Pi harness and Claude Code, and it can manage any terminal-based agent.
- **Routing logic**: Per-workspace agent and model choice. No automatic quota routing.
- **Failure detection**: Not documented. It is an experimental research preview.
- **Integration surface**: Desktop app (macOS Apple Silicon, Linux, Linux ARM64). Terminal agents plus
  integrated harnesses.
- **License**: MIT.
- **Activity**: 290 stars, 26 forks, pushed 2026-12-12. Latest release `sculptor-v0.51.0rc2`,
  2026-12-12.
- **Lessons for freecode**:
  - **Copy**: "bring your own harness" with integrated support for one good default. freecode should
    have a default chain that works out of the box, not a blank config.
  - **Copy**: skills that encode workflow (spec, mocks, fix-bug). The orchestrator can add value above
    raw model routing.
  - **Avoid**: research-preview instability in the critical path.
- **Sources**: https://github.com/imbue-ai/sculptor

## E6. T3 Code

- **Name / URL / repo**: T3 Code, https://github.com/pingdotgg/t3code
- **What it is**: "The best way to control Claude Code, Codex and more from any computer or phone." A
  web and desktop control plane over agent threads, with worktrees and a mobile UI.
- **Routing logic**: User selects the agent and model per thread. No automatic quota routing.
- **Failure detection**: Thread state and errors are surfaced. No quota failover.
- **Integration surface**: Desktop and web app, server, thread API. This session runs inside it.
- **License**: MIT.
- **Activity**: 97,751 stars, 16,600 forks, pushed 2026-12-12. Latest release `v0.1.16`, 2026-12-12.
- **Lessons for freecode**:
  - **Copy**: thread as the unit of work, with live streaming and handoff. freecode should be able to
    hand a thread to another tool.
  - **Copy**: phone and remote control. A long free-quota job should be watchable from anywhere.
  - **Avoid**: model choice as a manual per-thread setting. That is exactly the decision freecode
    automates.
- **Sources**: https://github.com/pingdotgg/t3code

## E7. Toad

- **Name / URL / repo**: Toad, https://github.com/batrachianai/toad
- **What it is**: A terminal UI that unifies coding agents through ACP. It has an "AI app store" for
  agents, a real shell, a prompt editor, a file picker and beautiful diffs.
- **Routing logic**: User selects an agent from the UI. No quota routing.
- **Failure detection**: ACP lifecycle events. No quota failover.
- **Integration surface**: TUI, ACP native, `curl -fsSL batrachian.ai/install | sh`.
- **License**: AGPL-3.0.
- **Activity**: 3,530 stars, 165 forks, pushed 2026-05-26. Latest release `v0.6.20`, 2026-05-26.
- **Lessons for freecode**:
  - **Copy**: ACP as the primary integration. Toad proves a single UI can host many agents cleanly.
  - **Copy**: "app store" discovery. freecode's tool catalog should be installable per tool.
  - **Avoid**: TUI-only. freecode must be scriptable and CI-friendly.
- **Sources**: https://github.com/batrachianai/toad

## E8. acpx

- **Name / URL / repo**: acpx, https://github.com/openclaw/acpx
- **What it is**: A headless CLI client for ACP. It gives one structured interface for persistent
  sessions, one-shot runs, permissions and machine-readable output across ACP agents. It ships 30
  built-in launch profiles.
- **Routing logic**: None. The user names the agent (`acpx codex ...`). It has named sessions, queueing
  of follow-ups while a turn runs, `exec` for stateless runs, and `--model` plus `--config-option`.
- **Failure detection**: Exit codes are documented. `--format json` emits NDJSON ACP events. Session
  state lives under `~/.acpx/`. No failover.
- **Integration surface**: ACP native. This is freecode's most important building block. It can launch
  Pi, OpenClaw, Codex, Claude Code, Gemini, Cursor, Copilot, Antigravity, DeepSeek Harness, Devin,
  Droid, fast-agent, fx, Grok Build, Goose, iFlow, Junie, Kilocode, Kimi, Kiro, MCode, Mux, Octomind,
  OpenCode, Poolside, Qoder, Qwen, Trae and ZeroClaw. Custom agents work via `--agent '<command>'`.
- **License**: MIT.
- **Activity**: 3,529 stars, 384 forks, pushed 2026-12-12. Latest release `v0.24.0`, 2026-12-11.
- **Lessons for freecode**:
  - **Copy**: the whole surface. Use acpx or its patterns for spawn, session, permission, NDJSON and
    exit codes. Do not reinvent ACP plumbing.
  - **Copy**: `--format json` as the machine contract, with quiet and text modes for humans.
  - **Avoid**: treating acpx as the router. It is a transport. freecode is the policy layer above it.
  - **Note**: acpx is pre-1.0. Pin a version and expect CLI churn.
- **Sources**: https://github.com/openclaw/acpx

## E9. opencode-acpx

- **Name / URL / repo**: opencode-acpx, https://github.com/intellectronica/opencode-acpx
- **What it is**: An OpenCode plugin that makes ACP agents first-class OpenCode providers. It
  discovers each agent's models, preserves the stateful session, and streams reasoning, tools, plans,
  todos and subagent activity through OpenCode.
- **Routing logic**: Model selection inside OpenCode. The provider is `acp.<server-id>`. Reasoning
  effort and fast mode appear as OpenCode variants. Normal OpenCode model filters apply.
- **Failure detection**: Inherits OpenCode and ACP. No quota routing.
- **Integration surface**: OpenCode plugin. Presets for Cursor, Claude, Codex, Grok Build, Hermes and
  custom ACP commands.
- **License**: MIT.
- **Activity**: 6 stars, 2 forks, pushed 2026-08-15. Latest release unknown.
- **Lessons for freecode**:
  - **Copy**: the inversion. Instead of freecode choosing a tool, expose each tool as a model inside
    one host. This is a strong second product shape, and it makes freecode usable inside OpenCode.
  - **Copy**: capability detection and variant mapping. Do not fake ACP capabilities.
  - **Note**: tiny project, but the pattern is important and cheap to replicate.
- **Sources**: https://github.com/intellectronica/opencode-acpx

## E10. Crystal (now Nimbalyst)

- **Name / URL / repo**: Crystal, https://github.com/stravu/crystal
- **What it is**: A desktop app that ran multiple Claude Code and Codex sessions in parallel git
  worktrees, with test and compare flows. It is deprecated and replaced by Nimbalyst.
- **Routing logic**: Per-session agent choice. No quota routing.
- **Failure detection**: Not documented.
- **Integration surface**: Desktop app.
- **License**: MIT.
- **Activity**: 3,133 stars, 195 forks, pushed 2026-02-26. Latest release `v0.3.5`, 2026-02-26.
  Deprecated February 2026.
- **Lessons for freecode**:
  - **Avoid**: a desktop-only product with no protocol surface. It got replaced by a broader
    workspace product.
  - **Copy**: the compare-sessions workflow. Running two free models on the same task and diffing the
    results is a strong use of surplus quota.
- **Sources**: https://github.com/stravu/crystal, https://nimbalyst.com/

## E11. Omnara

- **Name / URL / repo**: Omnara, https://github.com/omnara-ai/omnara
- **What it is**: An open-source managed agent platform, positioned as a self-hostable alternative to
  Claude Managed Agents and OpenAI's Agents API. It runs agents on any model and any machine, with
  tools, secrets, permissions and streaming.
- **Routing logic**: A model provider config per agent (`provider_config` plus model name). No
  automatic quota routing.
- **Failure detection**: Platform-level run state. `UNVERIFIED` for provider failover.
- **Integration surface**: HTTP API, TypeScript SDK, CLI (`npx omnara agents ...`), self-host.
- **License**: Apache-2.0.
- **Activity**: 3,492 stars, 286 forks, pushed 2026-12-12. Latest release `omnarad v0.2.36`,
  2026-12-10.
- **Lessons for freecode**:
  - **Copy**: provider config as a named object separate from the agent. It lets one agent move
    between providers.
  - **Avoid**: sandbox platform scope. freecode runs on the user's machine; do not build a cloud.
- **Sources**: https://github.com/omnara-ai/omnara

## E12. Paperclip

- **Name / URL / repo**: Paperclip, https://github.com/paperclipai/paperclip
- **What it is**: "The app people use to manage AI agents for work." A Node server and React UI that
  orchestrates a team of agents with org charts, goals, budgets, governance and adapters for
  OpenClaw, Claude Code, Codex, Cursor, Gemini CLI, OpenCode, Pi, Hermes, Grok Build and Kimi Code.
- **Routing logic**: Per-agent model and harness choice. Budgets are per company, agent, project,
  goal, issue, provider and model, with warning thresholds and hard stops. No automatic quota-aware
  target selection.
- **Failure detection**: Heartbeat execution with bounded recovery, budget checks and agent
  pause/resume. Failures that need a human are surfaced.
- **Integration surface**: Server plus UI, adapters (process, HTTP, external packages), heartbeat
  queue.
- **License**: MIT.
- **Activity**: 121,267 stars, 20,258 forks, pushed 2026-12-12. Latest release `v2026.1207.0`,
  2026-12-08.
- **Lessons for freecode**:
  - **Copy**: budgets and hard stops as a first-class object, scoped to the unit of work.
  - **Copy**: adapter abstraction. A tool is a process, an HTTP endpoint or a plugin.
  - **Avoid**: the "AI company" framing. It is a different product with a different buyer.
  - **Note**: the star count is extraordinary for a project created in 2026-03. Treat popularity as
    noisy.
- **Sources**: https://github.com/paperclipai/paperclip

## E13. agent-team

- **Name / URL / repo**: agent-team, https://github.com/nekocode/agent-team
- **What it is**: A multi-agent CLI orchestrator over ACP. It manages 20+ coding agents from one
  terminal, each in its own process with its own Unix domain socket.
- **Routing logic**: None. The user adds an agent and addresses it by name (`agent-team ask gemini-1
  "..."`). Commands cover add, rm, ls, restart, info, ask, log, cancel, allow/deny, mode and set.
- **Failure detection**: Process-level. A crash is visible in `ls`. No quota routing.
- **Integration surface**: ACP native, npm `agent-team`, UDS sockets. Supports gemini, copilot, goose,
  claude, codex, auggie, kiro, cline, blackbox, openhands, qoder, opencode, kimi, vibe, qwen, cagent,
  fast-agent, stakpak, vtcode and pi.
- **License**: none declared.
- **Activity**: 20 stars, 3 forks, pushed 2026-02-26. Latest release unknown.
- **Lessons for freecode**:
  - **Copy**: per-agent UDS sockets. They are a clean local IPC boundary and avoid port conflicts.
  - **Copy**: a small, scriptable command set. Agents themselves can drive it via `--help`.
  - **Avoid**: no license. Do not reuse code.
  - **Note**: the closest structural match to freecode's process model, at 20 stars. The space is
    wide open.
- **Sources**: https://github.com/nekocode/agent-team

## E14. agent-orchestrator (willynikes2)

- **Name / URL / repo**: agent-orchestrator, https://github.com/willynikes2/agent-orchestrator
- **What it is**: The only project I found that does quota-aware failover across coding-agent CLIs.
  A Python terminal orchestrator that wraps Claude, Codex, Gemini, Grok and Antigravity CLIs (plus an
  optional API reviewer) with "next-man-up failover".
- **Routing logic**: Role chains. Roles are orchestrator, implementation, uidocs, review and intel.
  Each role has an ordered list of agents, for example implementation is Codex, Claude, Gemini,
  Antigravity, Grok. A message is tried on each agent in order until one succeeds. Prefixes (`impl:`,
  `ui:`, `intel:`, `@claude`) route to a chain or a specific agent. Chains, models and CLI/API mode
  are configurable.
- **Failure detection**: "Auto-downtime detection" for rate limits, quota exhaustion and auth
  failures, with cooldown timers and manual disable (`/service down <agent> <minutes|manual>`). The
  README for the optional API reviewer is specific: it classifies out-of-credit, billing, `402`,
  quota and `429`/`RESOURCE_EXHAUSTED` errors, takes the agent out of rotation, never retries a call,
  and never tops up. Timeouts are plain errors and do not disable. It has `/smoke` to test all agents.
- **Integration surface**: CLI wrapping. It spawns each vendor CLI. Codex and Gemini can run
  `full-host-unattended`. Grok and Antigravity default to a sandbox. It passes a minimal environment
  to sandboxed agents and kills the process group on timeout or Ctrl-C.
- **License**: MIT.
- **Activity**: 67 stars, 9 forks, pushed 2026-10-14. Latest release unknown.
- **Lessons for freecode**:
  - **Copy**: role chains. This is the right primitive: different task phases want different tools,
    and each phase needs an ordered fallback.
  - **Copy**: the failure taxonomy. Separate quota, billing, auth, rate limit and timeout. Do not
    retry a terminal state.
  - **Copy**: "a call is never retried" for paid or credit-based targets. Retrying an out-of-credit
    call wastes time and can look like abuse.
  - **Copy**: minimal environment for sandboxed agents. Credential isolation matters.
  - **Avoid**: a Python REPL as the product surface. It is hard to script, hard to run in CI, and
    hard to supervise.
  - **Avoid**: no context handoff between agents. "Next-man-up" replays the message, not the task
    state. The second agent starts cold.
- **Sources**: https://github.com/willynikes2/agent-orchestrator

## E15. bb (Terragon Labs)

- **Name / URL / repo**: bb, https://github.com/get-bb/bb, https://bb.dev
- **What it is**: "The agent IDE that builds itself." A desktop, web, CLI and HTTP API over agent
  threads. It runs Claude Code, Codex, Cursor, Copilot, Pi, OpenCode, Grok Build, Hermes and 38+ more,
  with handoffs between agents in one thread and a plugin marketplace.
- **Routing logic**: User-driven. "Ask Claude Code to plan a fix, Cursor to build it, and Codex to
  review the diff. Follow the handoffs in one thread." No automatic quota routing.
- **Failure detection**: Thread state and notifications. No quota failover documented.
- **Integration surface**: Desktop app (macOS arm64, Linux and Windows alpha), `npx bb-app`, CLI, HTTP
  API, mobile apps, plugins.
- **License**: MIT.
- **Activity**: 6,698 stars, 948 forks, pushed 2026-12-12. Latest release `desktop-nightly`,
  2026-07-30 (nightly channel).
- **Lessons for freecode**:
  - **Copy**: explicit handoff between agents in one thread. That is the UX for failover: not a
    silent switch, a visible handoff with the same thread.
  - **Copy**: every surface is first-class (desktop, web, CLI, HTTP). freecode should expose the same
    engine through a CLI and a local API.
  - **Note**: Terragon Labs' original cloud-agent product now redirects to bb. Another pivot. Do not
    bet the architecture on a vendor's continued focus.
- **Sources**: https://github.com/get-bb/bb, https://www.terragonlabs.com/

---

# F. Free-tier pools, catalogs and small routers

This group is noisy. Most entries are small, recent, and vibe-coded. I include them because they show
what users try to build, and because a few have genuinely good ideas.

## F1. nejib1/Free-LLM

- **What it is**: A catalog of 82 free LLM API providers and 470+ free models, with rate limits,
  no-card options and daily verification. Not a router.
- **Routing logic**: None. It is a data source.
- **Failure detection**: N/A.
- **Integration surface**: Markdown and data files.
- **License**: MIT.
- **Activity**: 1,313 stars, 186 forks, pushed 2026-12-12.
- **Lessons for freecode**: **Copy**: treat the catalog as a verified data product with a date.
  freecode needs the same for tools, not only models.
- **Sources**: https://github.com/nejib1/Free-LLM

## F2. XuexGao/free-llm-router

- **What it is**: A Cloudflare Workers gateway that pools accounts from 15 Chinese and international
  providers behind OpenAI, Anthropic and Responses compatible endpoints. It includes check-in
  automation, growth tasks and credential renewal.
- **Routing logic**: `provider/model` prefixes. An `aggregate/...` namespace groups the same real
  model across providers and picks the channel whose "points expire soonest". It switches account on
  failure, but only before the first streamed token. It has session stickiness per sub-key.
- **Failure detection**: HTTP status drives account switching. It explicitly does **not** switch
  accounts inside a stream, because it cannot know whether to replay. It returns `403` for disabled,
  expired, IP or model restrictions, and `429` for request or token overage. It never covers failure
  with an empty reply.
- **Integration surface**: HTTP, dashboard, chat app. Deployed on Cloudflare Workers.
- **License**: MIT.
- **Activity**: 82 stars, 46 forks, pushed 2026-12-12. No release.
- **Lessons for freecode**:
  - **Copy**: "expiry-first" selection. Spend the quota that expires first.
  - **Copy**: the pre-stream switch rule. Once content is emitted, commit.
  - **Copy**: honesty about limits. The README lists "in-stream account switching not implemented"
    as a known limitation instead of pretending.
  - **Avoid**: check-in and growth-task automation. It is likely a ToS violation and it is exactly
    the behavior that gets accounts banned.
- **Sources**: https://github.com/XuexGao/free-llm-router

## F3. slddh/free-llm-router

- **What it is**: A strictly free-first gateway over OpenRouter `:free` models, with LiteLLM as the
  data plane and a "probe" service that scans the model catalog and health-checks it.
- **Routing logic**: Two aliases, `free-main` and `free-backup`, plus an optional local tier. The
  probe scans the OpenRouter model list every 6 hours and sends a minimal request every 30 minutes.
  When the main alias dies, it rewrites the LiteLLM config and hot-reloads, keeping the alias stable.
  Paid models are disabled by default. Local models fail fast if no GPU is configured.
- **Failure detection**: Health probes plus catalog diffing. It warns 7 days before a model is
  removed. It also fails closed instead of silently spending.
- **Integration surface**: HTTP, LiteLLM config, Docker Compose.
- **License**: MIT.
- **Activity**: 0 stars, 0 forks, pushed 2026-12-07. No release. Brand new.
- **Lessons for freecode**:
  - **Copy**: catalog drift detection. Free models and free tiers disappear. Probe on a schedule and
    keep the user-facing alias stable.
  - **Copy**: fail closed on paid. A free product must never silently bill.
  - **Copy**: the 7-day removal warning. It is a trust feature.
- **Sources**: https://github.com/slddh/free-llm-router

## F4. rohansx/nvidia-litellm-router

- **What it is**: A LiteLLM config generator that routes across 31 free NVIDIA NIM models with
  latency-based routing and failover.
- **Routing logic**: Model groups by task: `nvidia-auto` (all, fastest wins), `nvidia-coding`,
  `nvidia-reasoning`, `nvidia-general`, `nvidia-fast`. Failover retries on `429`.
- **Failure detection**: `429` retry and next-model routing. Latency is the selection signal.
- **Integration surface**: HTTP, LiteLLM, Docker.
- **License**: MIT.
- **Activity**: 13 stars, 3 forks, pushed 2026-03-28.
- **Lessons for freecode**:
  - **Copy**: task-tier groups. Coding, reasoning, general and fast are useful buckets.
  - **Avoid**: latency as the only signal. The fastest model is often the weakest.
- **Sources**: https://github.com/rohansx/nvidia-litellm-router

## F5. Pr0fess0rOP/free-llm-router

- **What it is**: A self-hosted BYOK router with a dashboard, master key (`flm_`), OpenAI, Codex and
  Claude Code compatibility, local LLM pairing (Ollama, LM Studio) and a playground.
- **Routing logic**: It picks an eligible model by capabilities, policy, speed, availability, health,
  quotas and "local routing gates". It has virtual models such as `vision-router` that only route to
  providers with the capability. It honours `Retry-After`, tracks free-tier limits, deduplicates
  identical in-flight requests, and has circuit breakers and cooldowns. It also has a flow-control
  panel to enable or disable each stage.
- **Failure detection**: `Retry-After`, circuit breakers, cooldowns, malformed-response recovery,
  network recovery.
- **Integration surface**: HTTP, OpenAI compatible, Codex and Claude Code gateways, Next.js dashboard.
- **License**: MIT.
- **Activity**: 10 stars, 0 forks, pushed 2026-12-03.
- **Lessons for freecode**:
  - **Copy**: capability-based virtual models. A "vision" policy is a real user need.
  - **Copy**: request deduplication. Agents often issue identical requests, especially after a retry.
  - **Copy**: the stage toggle panel. Users want to see and disable each routing step.
  - **Avoid**: requiring Clerk auth for a local tool.
- **Sources**: https://github.com/Pr0fess0rOP/free-llm-router

## F6. Small router cluster (DevvGwardo, errun, TheMrguiller, momoazm, and many more)

- **What it is**: A large family of tiny "free LLM router" repos created in 2026. Examples:
  `DevvGwardo/free-llm-router` (rotator proxy for free providers, 6 stars), `errun/free-llm-router`
  (route everyday tasks to the strongest free models, hard-lock to free, 2 stars),
  `TheMrguiller/Free-LLM-Router` (key rotation, model discovery, economic safety rails, 1 star),
  `momoazm/free-llm-router` (zero-dependency fallback, cooldowns), and dozens with zero stars.
- **Routing logic**: Almost all use the same shape: a provider list, a cooldown map, retry on `429`,
  and an OpenAI compatible endpoint. Quality routing is rare.
- **Failure detection**: `429` and 5xx, cooldowns.
- **Integration surface**: HTTP, usually Node or Python, sometimes Cloudflare Workers.
- **License**: Mostly MIT.
- **Activity**: Created April to December 2026. Most have no release and no users.
- **Lessons for freecode**:
  - **Note**: this is the commodity baseline. A free router with a cooldown map is a weekend project.
    freecode cannot differentiate on that. It must differentiate on *tool* orchestration, session
    handoff, and verified ranking.
  - **Avoid**: adding to the pile. Do not ship another `free-llm-router`.
- **Sources**: GitHub search results for "free llm router", 2026-12-12

## F7. 9routerx

- **What it is**: A Go single-binary fork/alternative to 9Router with 395 providers and 245 free
  models, auto-fallback, and Claude Code, Cursor, Codex and Cline support.
- **Routing logic**: Combo-style auto-fallback. Exact strategies are `UNVERIFIED`.
- **Failure detection**: `UNVERIFIED`.
- **Integration surface**: HTTP, single binary.
- **License**: NOASSERTION.
- **Activity**: 349 stars, 194 forks, pushed 2026-12-12. Latest release `v1.8.2`, 2026-12-11.
- **Lessons for freecode**: **Note**: single-binary distribution is a real advantage for a CLI. A
  freecode user should not need Node and Python and Docker.
- **Sources**: https://github.com/yanstd888/9routerx

## F8. 9router-auto-free

- **What it is**: A scraper and injector that tests 100+ free AI coding models and injects the
  working ones into 9router combos, ranked by coding ability.
- **Routing logic**: Offline scraping and ranking, then injection into another router's config.
- **Failure detection**: Pre-tests each model and drops dead ones.
- **Integration surface**: Script plus 9router config.
- **License**: MIT.
- **Activity**: 63 stars, 17 forks, pushed 2026-10-21. Latest release `v1.4.1`, 2026-10-21.
- **Lessons for freecode**:
  - **Copy**: continuous evaluation. A free model's coding ability changes with quantization and
    provider. Test, do not trust a static list.
  - **Avoid**: scraping and auto-injection. It is fragile and likely against provider terms.
- **Sources**: https://github.com/herliansyah/9router-auto-free

## F9. CodexBar

- **What it is**: A menu-bar app that shows usage stats for OpenAI Codex and Claude Code without
  logging in, by reading local credentials.
- **Routing logic**: None. It is a quota observer.
- **Failure detection**: N/A.
- **Integration surface**: macOS menu bar. Reads local credential files.
- **License**: MIT.
- **Activity**: 23,705 stars, 2,322 forks, pushed 2026-12-12. Latest release `v0.86.0`, 2026-12-09.
- **Lessons for freecode**:
  - **Copy**: read quotas from local credentials where possible. It avoids an extra auth flow and it
    works offline.
  - **Copy**: a compact quota display. Users want "5h: 62%, weekly: 18%, resets in 3h".
  - **Note**: 23k stars for a read-only quota viewer proves the demand for quota visibility. freecode
    should make quota visibility a headline feature, not a debug screen.
- **Sources**: https://github.com/steipete/CodexBar

---

# Cross-cutting analysis

## 1. Routing taxonomies in the wild

Everyone implements one or more of these. freecode needs all of them, plus one more.

| Pattern | Who uses it | Strength | Weakness |
| --- | --- | --- | --- |
| Static ordered chain | CCR model-chain, Portkey fallback, Vercel fallbacks, 9router combos, FCC fallbacks | Simple, predictable, debuggable | Order goes stale as quotas and quality change |
| Weighted / round-robin | LiteLLM simple-shuffle, Portkey loadbalance, CLIProxyAPI, new-api | Even load across keys | Spreads load evenly regardless of quality or reset time |
| Priority tiers | LiteLLM `order`, one-api channel priority, 9router 3-tier | Matches the subscription/cheap/free mental model | Static tiers, no within-tier ranking |
| Quota-aware | OmniRoute `quota-weighted`, `reset-aware`, `reset-window`; XuexGao expiry-first; LiteLLM `rpd`/`tpd` | Uses the scarce resource well | Requires reliable quota telemetry |
| Latency-aware | LiteLLM, RouteLLM, OpenRouter, rohansx | Fast responses | Fast is not the same as correct |
| Cost-aware | LiteLLM, Portkey, OpenRouter cost tiers, ClawRouter | Saves money | Free tiers make cost zero, so it collapses |
| Quality classifier | RouteLLM, NotDiamond, Kilo efficient, Copilot Auto, OpenRouter Auto | Picks the right capability | Needs training data and adds latency |
| Cascade / escalate | Copilot Fusion, OmniRoute `pipeline`, Aider architect | Uses strong models only when needed | Adds calls and latency |
| Mode-aware | Kilo frontier, Cursor Auto modes, Copilot tiers | Uses the agent's own intent | Requires the host to pass mode |
| Session affinity | LiteLLM, Portkey, new-api, XuexGao | Preserves cache and state | Pins to a bad target until TTL |

The missing pattern is **tool-phase routing with process-level failover**. Nobody says "this turn is
a plan, use the best free reasoning tool; the next turn is an edit, use the most reliable free editor;
if the editor hits its cap, hand the plan to a different tool with the same state".

## 2. Failure detection: what actually works

Across the best implementations, the signals that matter are:

1. **HTTP status**, with distinct meaning per code. `429` for rate limit. `402` for credits or
   budget exhausted. `403` for banned, disabled or region-blocked. `404` for model removed. `5xx` for
   provider fault. `408` for timeout.
2. **Error class, not message only.** LiteLLM maps provider errors to exception classes and sets
   retries per class. OmniRoute separates cooldown from terminal state. Kiro treats `402` as quota.
3. **Retry-After.** Honored by CCR, LiteLLM, Pr0fess0rOP, Requesty and others. It is the cleanest
   way to respect a provider's own pacing.
4. **Circuit breaker thresholds.** g4f uses 3 failures then 60 s. OmniRoute uses 8 (OAuth) or 12 (API
   key) then 60 s or 30 s. LiteLLM uses `allowed_fails` per minute and a 5 s default cooldown.
5. **The "already streaming" guard.** g4f and XuexGao both refuse to switch after content starts.
   This is the single most important correctness rule for any failover system.
6. **Terminal state.** Expired login, banned account, exhausted one-time credits. These need the
   user, not a retry. OmniRoute and agent-orchestrator both make this distinction.

What is missing everywhere: **detecting a silent downgrade**. A CLI may accept "Pro" and serve
"Flash", or accept "Opus" and serve "Sonnet", or fall back to a smaller model when a quota is hit. The
supervisor sees a 200. Only the vendor knows. freecode can partially solve this by comparing the
resolved model reported in the stream, the token counts and the latency profile against the expected
model, and by flagging a mismatch. This is a real differentiator.

## 3. Quota models are not interchangeable

A router that treats all quotas as "requests per minute" is wrong. The observed shapes:

| Shape | Example | Reset | Implication |
| --- | --- | --- | --- |
| Rolling short window | Claude 5-hour window, Codex 5-hour | Rolling from first use | Must track first-use time, not clock time |
| Weekly window | Codex weekly, Claude weekly | Fixed or rolling | Must know the anchor |
| Daily UTC | OpenRouter free, LiteLLM `rpd` | 00:00 UTC | Wrong for users far from UTC |
| Monthly credits | Kiro 50 credits, Windsurf credits | Monthly | Credits are not tokens |
| One-time credits | Vertex $300, signup bonuses | Never | Must be spent last, or first, depending on policy |
| Per-IP anonymous | Kilo anonymous 200/hour | Hourly | Shared across tools on the same machine |
| Per-workspace | OpenCode free workspace limit | Unknown | Parallel fan-out burns it fast |
| Per-account plan | Copilot premium requests | Monthly | Shared across surfaces |

freecode needs a quota ledger with a per-target *shape*, a *reset anchor*, a *confidence* (reported,
inferred, or guessed), and a *last verified* timestamp. OmniRoute is the closest, and it only covers
API providers.

## 4. Integration surfaces, ranked for freecode

1. **ACP.** acpx proves 30 agents can be driven with one protocol. Sessions, permissions, NDJSON and
   cancellation come for free. Use it first.
2. **Headless JSON.** `claude -p --output-format stream-json`, `gemini -p --output-format
   stream-json`, `codex exec --json`, `opencode run --format json`, `cursor-agent -p
   --output-format stream-json`. Structured and parseable, but each CLI has its own schema.
3. **Headless text.** Easy, but you lose tool events and stop reasons.
4. **HTTP proxy.** Works only for tools that accept a custom base URL. Great for model-level
   failover, useless for tool-level failover.
5. **PTY.** Last resort. TUI parsing is fragile, and output is locale and width dependent.

The strategic point: a router built on (4) can never fail over from Cursor to Copilot. A router built
on (1) can.

## 5. What everyone gets wrong

1. **Reactive failover.** Most systems switch after a failure. By then the user lost a turn and
   possibly a partial edit. Pre-emptive avoidance is better: do not start a long task on a target
   with 5% quota left.
2. **No context handoff.** A failover that replays the user prompt is not a failover. The new agent
   needs the plan, the diff, the failing test and the open files.
3. **Quality blindness in free pools.** OpenRouter's free router picks at random. 9router's combos
   are user-ordered. Nobody ranks free *coding* models by developer sentiment and tool-call
   reliability at routing time.
4. **Cooldown confusion.** A 5 s cooldown is right for a transient 500 and wrong for a weekly quota.
   Most systems use one timer for both.
5. **Account multiplication.** Multi-account pools are common and are the fastest route to a ban.
   Almost nobody models the risk.
6. **Opaque decisions.** Users cannot see why a model was chosen. OmniRoute and CCR are the
   exceptions. Most routers log nothing user-visible.
7. **No offline mode.** Every hosted router stops working without a network or an account. A local
   CLI must degrade gracefully.
8. **No verification date.** Free tiers change weekly. A hardcoded list is wrong within a month.

---

# Gap analysis: what nobody does yet

Ranked by how much it would matter to a freecode user, and how defensible it is.

## Gap 1. Tool-level failover, not model-level failover

Every router in this document moves HTTP requests. Only `agent-orchestrator` moves *tools*, and it
does so with a Python REPL and no state handoff. Nobody can say: "Claude Code is out of quota, move
this task to Gemini CLI, keep the plan and the worktree, and continue." That is freecode's core.

**Why it is defensible**: it requires process supervision, ACP or headless JSON parsing, session
state, and per-tool quota knowledge. A gateway cannot copy it by adding a provider.

## Gap 2. Context handoff between heterogeneous agents

No tool carries task state across a switch. The state that matters: the plan or todo list, the
current diff, the list of touched files, the last failing command and its output, the open questions,
and the user's constraints. A "context capsule" that freecode writes before a switch and injects into
the next agent would make failover real instead of cosmetic.

**Why nobody has it**: each agent has a different context format and no import API. freecode can
succeed by writing a portable capsule (Markdown plus a patch plus a JSON manifest) and teaching each
adapter how to seed it.

## Gap 3. Signup-tier-aware ranking (T0 first)

Every router assumes you have keys. Kilo is the only one with an anonymous tier, and it is one
provider. Nobody ranks targets by "works with no account". freecode's Tier 0 rule is a genuine
product wedge: the first run should work with zero signup, and the tool should say which upgrades
need an email, a phone or a card.

**Why it is defensible**: it is a policy and a catalog, not a model. It also creates trust: the user
sees exactly what each target costs them in privacy and time.

## Gap 4. A unified quota ledger across tools and providers

OmniRoute does this for API providers. CodexBar reads quotas for two CLIs. Nobody normalizes the
shapes in the table above into one budget model with reset anchors, confidence and last-verified
time. With that ledger, freecode can answer "can I finish a 2-hour task right now?" before starting,
which no current tool can.

**Why it is defensible**: it needs per-provider telemetry, local credential readers, and inference
when no endpoint reports quota. That is real integration work.

## Gap 5. Silent-downgrade detection

Vendors quietly serve a weaker model when a quota is hit. No third-party tool detects it. freecode
can compare the resolved model reported in stream events, the token accounting and the latency
profile with the expected model, and flag a downgrade. It can then decide to stop, switch, or ask.

**Why it is defensible**: it requires per-tool knowledge of where the resolved model is reported. It
is unglamorous and valuable.

## Gap 6. Pre-emptive scheduling by reset window

Routers react. freecode can schedule. "You have 40 minutes left on the Claude window, so run the
refactor now and the review after the reset." "This target resets in 12 minutes; queue the low-value
task." OmniRoute's `reset-window` and XuexGao's expiry-first are the only hints of this, and both are
per-request, not per-task.

**Why it is defensible**: it needs a task queue, a quota model and a notion of task value. It is
genuinely new.

## Gap 7. Task-phase and role routing as a first-class policy

Kilo maps *mode* to model. Aider splits architect and editor. Copilot Fusion has cascade and
critique. Nobody combines phase, role, tool and quota into one policy across tools. freecode should
ship a default policy such as: plan on the strongest free reasoner, edit on the most reliable free
editor, review on a different family, summarize on the cheapest, and fail over per phase.

**Why it is defensible**: it is the thing users actually want and cannot configure themselves.

## Gap 8. Ban-risk-aware routing

No router models account risk. freecode can. Default to one account per provider, never rotate
accounts automatically without consent, avoid known check-in automation, respect per-IP anonymous
limits, and show a risk level per target. This is both an ethical stance and a product feature.

**Why it is defensible**: it requires a curated risk catalog and a policy engine that says no. A
growth-hacking router cannot copy it without changing its business model.

## Gap 9. ACP-native supervision

acpx is a transport. agent-team is a process manager. Toad is a UI. Nobody puts a policy engine on
top of ACP: choose agent by quota and task, preserve session, hand off, cancel cleanly, and report
why. freecode can be the first ACP-native load balancer.

**Why it is defensible**: ACP is young and the ecosystem is fragmented. Being early with a clean
policy layer matters more than supporting 400 providers.

## Gap 10. Verifiable routing traces

OmniRoute has the best logging, but no tool produces a portable, replayable trace of *why* a target
was chosen: inputs (quota, health, task class, weights), the decision, the alternatives, and the
outcome. A trace that a user can attach to a bug report would build trust and speed up debugging.

**Why it is defensible**: it is a schema and a discipline, not a model. It compounds with every
integration.

## Gap 11. Graceful degradation to local models

Every router treats local as an afterthought. A freecode user with Ollama should be able to finish a
task offline, with the same session and a clear note about the quality drop. `slddh` has a local tier
that fails closed; nobody carries context into it.

## Gap 12. Team and multi-machine quota sharing

OmniRoute has a quota-share engine for API keys. Nobody shares *plan* quota across machines for CLI
tools. A small team on free tiers could pool capacity safely with per-user limits. This is a
later-stage feature, but it is unclaimed.

## Gap 13. Continuous verification of the free-tier catalog

`nejib1/Free-LLM`, `slddh` and OmniRoute all verify model lists. Nobody continuously verifies *tool*
free tiers: whether Gemini CLI still gives X per day, whether Kiro still grants 50 credits, whether
Copilot Free still includes premium requests, whether a new tool appeared with no signup. A dated,
machine-readable tool catalog with pass/fail probes would be a public good and a moat.

## Gap 14. One number the user trusts

CodexBar has 23k stars for showing quota. freecode can go further: one number, "hours of coding left
at current quality", computed from the ledger, the task history and the current target set. No
product does this. It is the natural headline metric.

---

# Summary table

## A. Local subscription proxies

| Name | Stars | License | Last release | Routing core | Failure signal | Lesson |
| --- | --- | --- | --- | --- | --- | --- |
| Claude Code Router | 38,578 | MIT | v3.1.6 (2026-11-21) | Rules + script rules + model-chain | 408/409/429/5xx, Retry-After | Best rule and fallback UX to copy |
| CLIProxyAPI | 60,525 | MIT | v8.1.23 (2026-12-12) | Multi-account round-robin | Token refresh, account health | Account pools, but round-robin is wrong |
| 9router | 33,387 | MIT | npm 0.6.1 (2026-12-11) | 3-tier combos, round-robin | Quota and error switch | Cascade vocabulary and reset countdown |
| OmniRoute | 93,645 | MIT | v3.8.55 (2026-12-06) | 22 strategies, 16-factor score | 3-layer breaker, cooldown, lockout | Best quota-aware design to study |
| Free Claude Code | 78,939 | AGPL-3.0 | v6.19.73 (2026-12-11) | Tier mapping + ordered fallbacks | Retries, rate limits, multi-key | Closest product analogue; launcher pattern |
| copilot-api | 4,166 | MIT | v0.7.0 (2025-10-05) | None | Usage endpoint | Quota readout; abuse warning |
| kiro-gateway | 2,369 | AGPL-3.0 | v2.3 (2026-02-03) | Multi-account failover | 402 and 429 | 402 is a quota signal |
| WindsurfAPI | 3,159 | MIT | v4.0.2 (2026-11-25) | Protocol bridge | Pass-through | Four-protocol breadth |
| y-router | 382 | MIT | none, archived | None | Pass-through | Single-upstream bridges die |
| claude-code-proxy | 3,774 | none | none | None | Pass-through | No license, do not copy |

## B. Programmable gateways

| Name | Stars | License | Last release | Routing core | Failure signal | Lesson |
| --- | --- | --- | --- | --- | --- | --- |
| LiteLLM | 64,993 | MIT core | v1.113.3 (2026-12-12) | Groups, 6 strategies, order, weights | Cooldowns, retries, fallback chains | Copy `rpd`/`tpd`, split fallback classes |
| Portkey | 13,509 | MIT | v1.15.2 (2026-01-12) | Composable fallback, load balance, conditional | Non-2xx or custom codes | Composition and sticky sessions |
| Bifrost | 10,377 | Apache-2.0 | v2.9.1 (2026-12-11) | Fallbacks, weighted keys | Retries, fallbacks | Cheap hot path, budget stops |
| Cloudflare AI Gateway | N/A | Closed | N/A | Aliases, fallbacks, dynamic routes | Retries | Aliases as the user contract |
| Vercel AI Gateway | N/A | Closed | N/A | Provider and model fallbacks | 402 on budget | Name the empty pool in the error |
| Requesty | N/A | Closed | N/A | Managed policy, pinned, user policy | Failover by policy | Bare name, pin, policy ladder |
| one-api | 37,552 | MIT | v0.6.10 (2025-02-02) | Channel pools, priorities | Retries, channel tests | Scheduled channel tests |
| new-api | 53,389 | AGPL-3.0 | v1.0.0-rc.52 (2026-11-27) | Priorities, weights, affinity | Retries | Channel affinity |
| gpt4free | 67,187 | GPL-3.0 | v9.2.4 (2026-12-12) | Shuffle + rotation | 3 fails, 60 s, started guard | The started guard is mandatory |
| ClawRouter | 6,674 | MIT | v0.12.350 (2026-12-12) | 15-dimension local classifier | `UNVERIFIED` | Local classification under 1 ms |
| NanoGPT | N/A | Closed | N/A | Per-key billing mode | `UNVERIFIED` | Declare whether a key may spend |

## C. Quality and cost routers

| Name | Stars | License | Last release | Routing core | Failure signal | Lesson |
| --- | --- | --- | --- | --- | --- | --- |
| OpenRouter Auto | N/A | Closed | N/A | 11-aspect rating, cost tiers, 3 routers | Provider scoring, 429 headers | Rate the request; free router is random |
| RouteLLM | 5,765 | Apache-2.0 | none (2024-08) | Trained strong/weak classifier | None | Threshold calibration |
| Not Diamond | 91 (SDK) | Closed | SDK archived | Learned per-input model choice | N/A | Separate decision from execution |
| Martian | N/A | Closed | N/A | Router repositioned to research | N/A | Router companies pivot |
| Kilo auto | 28,291 | MIT | v7.8.44 (2026-12-06) | Mode, difficulty, free affinity, balance | Fallback baseline | Mode-aware routing |
| Cursor Auto | N/A | Closed | N/A | Cost, Balance, Intelligence modes | `UNVERIFIED` | Named optimization modes |
| Copilot Auto and Fusion | N/A | Closed | N/A | Tiers, health, cache boundaries, cascade, critique | Health inputs | Cache-boundary routing and cascade |

## D. In-harness role routing

| Name | Stars | License | Last release | Routing core | Failure signal | Lesson |
| --- | --- | --- | --- | --- | --- | --- |
| Aider | 50,447 | Apache-2.0 | PyPI | Architect + editor + weak model | None | Planner/editor split |
| Plandex | 15,940 | MIT | server/v2.2.1 (2025-07-16) | Model packs | Edit fallback layers | Packs as bundles |
| Continue | 36,662 | Apache-2.0 | v2.1.0-vscode (2026-06-19) | Per-role models | None | Role as config |
| aichat | 10,656 | Apache-2.0 | v0.30.0 (2025-07-06) | Roles bind prompt and model | None | Shareable roles |
| llm | 13,000 | Apache-2.0 | 0.38 (2026-11-17) | Aliases, plugins | None | SQLite logging, plugin boundary |
| any-llm | 2,280 | Apache-2.0 | 1.58.1 (2026-12-10) | Provider + model | None | Thin adapters |
| OpenCode | 232,604 | MIT | npm channel | Manual model, retries | Timeouts, 3 retries | No cross-provider failover |

## E. Agent orchestrators

| Name | Stars | License | Last release | Routing core | Failure signal | Lesson |
| --- | --- | --- | --- | --- | --- | --- |
| Claude Squad | 8,965 | AGPL-3.0 | v1.0.20 (2026-08-20) | Manual program per workspace | Process exit | Worktrees and `-p` |
| Vibe Kanban | 28,981 | Apache-2.0 | v0.1.48 (2026-12-05) | Manual per task | None | Sunsetting; avoid board-as-product |
| Conductor | N/A | Closed | 0.105.0 | Manual per workspace | N/A | Parallel agents, one review queue |
| Xum (Mux) | 2,082 | AGPL-3.0 | 0.32.6-nightly | Manual per workspace | Agent loop | Runtime choice per workspace |
| Sculptor | 290 | MIT | rc2 (2026-12-12) | Manual per workspace | N/A | Default harness plus BYO |
| T3 Code | 97,751 | MIT | v0.1.16 (2026-12-12) | Manual per thread | Thread state | Thread plus phone control |
| Toad | 3,530 | AGPL-3.0 | v0.6.20 (2026-05-26) | Manual agent picker | ACP events | ACP-first UI |
| acpx | 3,529 | MIT | v0.24.0 (2026-12-11) | None | Exit codes, NDJSON | The transport to build on |
| opencode-acpx | 6 | MIT | none | ACP agents as providers | OpenCode errors | Tool-as-model inversion |
| Crystal | 3,133 | MIT | v0.3.5 (2026-02-26) | Manual per session | N/A | Deprecated; compare sessions |
| Omnara | 3,492 | Apache-2.0 | v0.2.36 (2026-12-10) | Provider config per agent | Platform state | Separate config from agent |
| Paperclip | 121,267 | MIT | v2026.1207.0 (2026-12-08) | Per-agent model and harness | Heartbeat recovery | Budgets and adapters |
| agent-team | 20 | none | none | Manual, by name | Process state | ACP plus UDS, tiny |
| agent-orchestrator | 67 | MIT | none | Role chains, next-man-up | Quota, 402, 429, auth, timeout | The only real tool-level failover |
| bb (Terragon) | 6,698 | MIT | nightly | Manual handoffs | Thread state | Visible handoff UX |

## F. Free-tier pools and catalogs

| Name | Stars | License | Last release | Routing core | Failure signal | Lesson |
| --- | --- | --- | --- | --- | --- | --- |
| Free-LLM | 1,313 | MIT | N/A | None (catalog) | N/A | Dated, verified catalog |
| XuexGao/free-llm-router | 82 | MIT | none | Expiry-first, account pool | HTTP status, pre-stream only | Expiry-first and honesty |
| slddh/free-llm-router | 0 | MIT | none | Dual alias plus probe | Health probes, catalog diff | Catalog drift detection |
| nvidia-litellm-router | 13 | MIT | none | Task groups, latency | 429 retry | Task tiers |
| Pr0fess0rOP/free-llm-router | 10 | MIT | none | Capabilities, quota, dedupe | Retry-After, breakers | Capability virtual models |
| Small router cluster | 0-6 | MIT | none | Cooldown map, retry | 429 | Commodity baseline |
| 9routerx | 349 | NOASSERTION | v1.8.2 (2026-12-11) | Combos | `UNVERIFIED` | Single binary |
| 9router-auto-free | 63 | MIT | v1.4.1 (2026-10-21) | Scrape and rank | Pre-test | Continuous eval, not scraping |
| CodexBar | 23,705 | MIT | v0.86.0 (2026-12-09) | None | N/A | Local quota readout, huge demand |

---

# Verification log

| Claim type | How verified | Confidence |
| --- | --- | --- |
| Stars, forks, license, push date | `gh api repos/OWNER/REPO` on 2026-12-12 | High |
| Latest release tag and date | `gh api repos/OWNER/REPO/releases?per_page=1` on 2026-12-12 | High |
| npm version | `npm view <pkg> version` on 2026-12-12 | High |
| Routing rules, fallback modes, status codes | Official docs or README fetched on 2026-12-12 | High for quoted text, medium for interpretation |
| OpenRouter free limits and `GET /api/v1/key` fields | Official docs fetched 2026-12-12 | High |
| LiteLLM strategies and cooldowns | Official docs fetched 2026-12-12 | High |
| OmniRoute strategy list and breaker thresholds | README fetched 2026-12-12 | High for README claims, not independently tested |
| g4f rotation and breaker | Source file fetched 2026-12-12 | High |
| Cursor/Grok Build Auto modes | `cursor.com/docs/models` fetched 2026-12-12 | High for page content, medium for product naming |
| Conductor, Not Diamond, Martian, Requesty, NanoGPT | Public sites fetched 2026-12-12 | Medium; closed products change |
| Vibe Kanban sunset, Crystal deprecation | README fetched 2026-12-12 | High |
| Anything marked `UNVERIFIED` | Not checked in source or docs | Low |

I did not install or run any of these tools. No claims about runtime behavior come from execution.

---

# Leads not chased

These looked relevant but I did not verify them in depth. A later pass should.

1. **Higress, Kong AI Gateway, Apache APISIX AI Proxy.** Enterprise gateways with multi-model
   failover, rate limiting and key pools. Likely good resilience patterns, heavy operations.
2. **Helicone AI Gateway.** Claims fallbacks and observability. Not fetched.
3. **Vercel AI Gateway model-fallback page.** I read the overview and routing summary, not the
   detailed fallback semantics.
4. **LiteLLM Auto Router and Fusion model pages.** I read the routing page, not the auto-router
   policy internals.
5. **OpenRouter model-fallbacks page.** I read the variants page and the free-router page, not the
   full `models` array semantics with `partition`.
6. **Martian's old router docs.** The site no longer documents a router. The product may still exist
   behind a login.
7. **Continue CLI (`cn`) and its headless mode.** Not verified this pass.
8. **Plandex model pack internals.** Docs URL failed. Only README-level claims used.
9. **Amp, Warp, Factory Droid, Augment, Roo Code and Cline auto-model behavior.** Out of lane, but
   each may have a routing policy worth comparing.
10. **Chutes, Nano-GPT, Venice, Kluster and other router-plus-subscription services.** Only NanoGPT
    was touched.
11. **`get-bb/bb` handoff internals and plugin API.** Read the README and site, not the code.
12. **Paperclip's adapter failure and budget enforcement code.** README only.
13. **OpenCode's server API for spawning subagents.** Out of lane; another lane covers it.
14. **Any Rust single-binary supervisers** (`acp-cli`, `motosan-dev/acp-cli`, 14 stars) and other
    acpx ports.
15. **`smallnest/imclaw`** (50 stars) and other ACP skills for agents. Possibly reusable.
16. **BlockRun `brcc`** (a Claude Code-specific router with the same x402 rails). Not fetched.
17. **Chinese ecosystem routers** beyond XuexGao, one-api and new-api, for example Veloera and
    Done Hub.
18. **`cheaper-inference/OmniRoute` docs tree.** Only the README was read. `docs/routing/AUTO-COMBO.md`
    and `docs/architecture/RESILIENCE_GUIDE.md` likely contain the best detail in the whole
    landscape.

---

# Sources fetched

All fetched 2026-12-12 unless noted.

- https://github.com/musistudio/claude-code-router
- https://ccrdesk.top/en/routing/
- https://ccrdesk.top/en/configuration/overview/
- https://github.com/router-for-me/CLIProxyAPI
- https://github.com/decolua/9router
- https://www.npmjs.com/package/9router
- https://github.com/cheaper-inference/OmniRoute
- https://github.com/Alishahryar1/free-claude-code
- https://github.com/ericc-ch/copilot-api
- https://github.com/jwadow/kiro-gateway
- https://github.com/dwgx/WindsurfAPI
- https://github.com/luohy15/y-router
- https://github.com/1rgs/claude-code-proxy
- https://docs.litellm.ai/docs/routing
- https://github.com/BerriAI/litellm
- https://portkey.ai/docs/product/ai-gateway/fallbacks
- https://portkey.ai/docs/product/ai-gateway/load-balancing
- https://github.com/maximhq/bifrost
- https://developers.cloudflare.com/ai-gateway/
- https://vercel.com/docs/ai-gateway
- https://docs.requesty.ai/
- https://github.com/songquanpeng/one-api
- https://github.com/QuantumNous/new-api
- https://github.com/xtekky/gpt4free
- https://github.com/xtekky/gpt4free/blob/main/g4f/providers/retry_provider.py
- https://github.com/BlockRunAI/ClawRouter
- https://docs.nano-gpt.com/
- https://openrouter.ai/docs/features/model-routing
- https://openrouter.ai/docs/guides/routing/provider-routing
- https://openrouter.ai/docs/guides/routing/model-variants/free
- https://openrouter.ai/docs/guides/routing/routers/free-router
- https://openrouter.ai/docs/api-reference/limits
- https://github.com/lm-sys/RouteLLM
- https://www.notdiamond.ai/
- https://github.com/Not-Diamond/notdiamond-python
- https://withmartian.com/
- https://kilo.ai/docs/gateway
- https://kilo.ai/docs/gateway/models-and-providers
- https://cursor.com/docs/models
- https://docs.github.com/en/copilot/concepts/models/auto-model-selection
- https://docs.github.com/en/copilot/concepts/models/copilot-fusion
- https://aider.chat/docs/usage/modes.html
- https://github.com/plandex-ai/plandex
- https://github.com/continuedev/continue
- https://github.com/sigoden/aichat
- https://llm.datasette.io/en/stable/plugins/directory.html
- https://github.com/irthomasthomas/llm-consortium
- https://github.com/mozilla-ai/any-llm
- https://opencode.ai/docs/providers/
- https://github.com/anomalyco/opencode
- https://github.com/smtg-ai/claude-squad
- https://github.com/BloopAI/vibe-kanban
- https://conductor.build/
- https://github.com/coder/xum
- https://github.com/imbue-ai/sculptor
- https://github.com/pingdotgg/t3code
- https://github.com/batrachianai/toad
- https://github.com/openclaw/acpx
- https://github.com/intellectronica/opencode-acpx
- https://github.com/stravu/crystal
- https://nimbalyst.com/
- https://github.com/omnara-ai/omnara
- https://github.com/paperclipai/paperclip
- https://github.com/nekocode/agent-team
- https://github.com/willynikes2/agent-orchestrator
- https://github.com/get-bb/bb
- https://www.terragonlabs.com/
- https://github.com/nejib1/Free-LLM
- https://github.com/XuexGao/free-llm-router
- https://github.com/slddh/free-llm-router
- https://github.com/rohansx/nvidia-litellm-router
- https://github.com/Pr0fess0rOP/free-llm-router
- https://github.com/yanstd888/9routerx
- https://github.com/herliansyah/9router-auto-free
- https://github.com/steipete/CodexBar
