# Lane 03: IDE and editor coding agents with a free tier

Date checked: 2026-12-12. Every quota below was read from a live page on that date unless marked
`UNVERIFIED`. The web moved a lot in 2026. Several products in the original lane brief no longer
exist, and two assumptions in the brief are now false. Read the next section first.

## Five things that break the lane brief's assumptions

1. **Cursor is now Grok Build, part of SpaceX.** cursor.com serves Grok branding. `cursor.com/pricing`
   redirects to `grok.com/pricing`. The Cursor blog post "Cursor is now a part of SpaceX" is dated
   2026-08-14. The desktop app keeps the Cursor name in places, but the plans, models and CLI are
   Grok's. The old Cursor Hobby plan is a legacy plan. The free plan now gives first-party Grok
   models only. It does **not** give Claude. The CLI is `grok`, not `cursor-agent`, and it speaks
   ACP natively (`grok agent stdio`).
2. **Windsurf is now Devin Desktop.** windsurf.com serves the Devin home page. The FAQ says
   "Devin Desktop is the new name for Windsurf." `codeium.com` 308-redirects to
   `devin.ai/desktop`. The free plan is a light agent quota, a free Cognition "SWE model", and
   unlimited Tab and inline edits. No Claude.
3. **Antigravity free no longer gives Claude.** The free plan ($0) gets Gemini 4 Hydrogen only,
   on a weekly-refreshed baseline quota. Claude Sonnet 5.5 and Claude Opus 5.5 are Google AI Pro
   (paid) only. That reverses the 2025 situation. Antigravity now also ships a real CLI (`agy`)
   with ACP, which makes it one of the best load-balancer targets in this lane.
4. **Zed's free plan gives no AI at all.** The free Personal plan has no Zed-hosted models and no
   Zeta edit predictions. Zeta requires Pro ($10/month) or a 14-day trial. Free means bring your own
   key, or run an external agent over ACP. The brief's "free edit predictions and agent tokens" is
   false as of today.
5. **Half the named products are dead or merged.** Firebase Studio stopped new signups on
   2026-06-22. MarsCode redirects to Trae. Lingma (Tongyi) was renamed Qoder CN. Tabnine's domain
   redirects to Tricentis. PearAI's domain does not resolve. Refact Cloud is discontinued. Qodo has
   no free tier. Gemini Code Assist consumer tiers stopped serving on 2026-06-18.

## The only IDE products a load balancer can actually drive

Most IDE agents expose only a GUI. A supervisor cannot drive them. The exceptions with a real
headless, CLI or ACP surface are:

| Product | Surface | Launch |
| --- | --- | --- |
| Google Antigravity | ACP server + headless JSON | `agy acp`, `agy -p "..." --output-format stream-json` |
| Kiro | ACP server + headless JSONL | `kiro-cli acp`, `kiro-cli chat --no-interactive --output-format stream-json` |
| Qoder | ACP server + headless JSON | `qoder --acp`, `qoder -p "..." -o stream-json` |
| Junie | ACP server + one-shot | `junie --acp true`, `junie --auth=... "prompt"` |
| Cursor / Grok Build | ACP server + headless JSON | `grok agent stdio`, `grok -p "..." --output-format streaming-json` |
| GitHub Copilot | headless JSONL | `copilot -p "..." --output-format json` |
| Augment (Auggie) | headless JSON | `auggie --print "..." --mode json` |
| Qoder CN (ex-Lingma) | same CLI as Qoder | `qoder --acp` |
| CodeBuddy | CLI exists, **not on free tier** | `codebuddy` (paid plans only, CN) |

Everything else in this file is either GUI-only, a web app, or dead. Say so plainly per entry.

---

## 1. Google Antigravity (App, IDE, CLI, SDK)

- **Name / URL / repo**: Google Antigravity, https://antigravity.google, CLI repo
  https://github.com/google-antigravity/antigravity-cli
- **Kind**: IDE/editor agent (desktop app, IDE, IDE extensions, CLI, Python SDK)
- **Signup tier**: T1. Personal Google Account, OAuth only. No card. Workspace accounts do not get
  consumer plans.
- **Free quota**: The $0 "For individuals" plan. "Baseline agent quota refreshed weekly", plus a
  weekly rate limit. Quota is measured by work done, not prompts, so simple tasks yield more
  prompts. Unlimited Tab completions. Reset: weekly (exact day not published). At the limit,
  requests stop until the weekly refresh; paid Pro/Ultra users can spend AI credits as overage,
  free users cannot. Date checked: 2026-12-12.
- **Free models**: Gemini 4 Hydrogen only. Gemini 4 Neon, Gemini 4 Carbon, Orchestrator, Gemini 4
  Argon, Gemini 3.8/3.7/3.6 Flash, Gemini 3.1 Pro are greyed out on Free.
- **Claude access**: None on Free. Claude Sonnet 5.5 (thinking) and Claude Opus 5.5 (thinking)
  require a paid Google AI Pro subscription (non-trial). Not available on the free trial.
- **Integration surface**: ACP native (`agy acp`), headless JSON stream (`agy -p`),
  Python SDK (`pip install google-antigravity`). This is a full agent server, not just an IDE.
- **Headless invocation**:
  - `agy -p "Explain this repo" --output-format stream-json`
  - `agy -p "Fix the test" --mode auto --dangerously-skip-permissions --output-format json`
  - `agy acp` (ACP over stdio; `agy acp --process-per-session` for isolated workers)
  - `agy usage --json` for current quota without starting the TUI
  - `agy models`, `agy agents` to enumerate
- **Auth storage**: Cached OAuth credentials reused by `agy acp`; `agy acp --login` for terminal
  sign-in. Settings at `~/.gemini/antigravity-cli/settings.json`; logs at
  `~/.gemini/antigravity-cli/log/acp-*.log`. Env alternative: `GEMINI_API_KEY` with
  `modelProvider: "gemini"` (bills Google AI Studio, not the Antigravity plan).
- **Quota-exhausted signal**: No documented error string. Available probes: `agy usage --json`,
  `/usage` or `/quota` in the TUI, and `usageIndicators: ["quota","reset"]`. Auth failures return
  ACP error code `-32000` with the text `Authentication required`. ACP sessions on a missing
  session id return `-32002` with `Session not found: <id>`. Treat unknown `runError`-style output
  as a quota stop and fail over.
- **Platforms + install**: macOS, Windows, Linux, Googlebook, web app. CLI:
  `curl -fsSL https://antigravity.google/cli/install.sh | bash` (binary at `~/.local/bin/agy`).
  SDK: `pip install google-antigravity`.
- **ToS / automation risk**: Google Terms of Service. The plans page says the baseline rate limits
  "exist to prevent abuse". Account multiplication is not sanctioned. No documented ban reports
  found. `--dangerously-skip-permissions` plus unattended runs is a clear risk if abused.
- **Gotchas**:
  - Free tier is a single model. When Hydrogen is capacity-constrained, everything stops. There
    is no silent downgrade to a weaker model.
  - The App's BYOK Gemini key never falls back to the plan quota. The CLI can point at a custom
    Gemini-compatible base URL (`GOOGLE_GEMINI_BASE_URL`), which a router could use.
  - `/teamwork` is paid-only. `/swarm`, `/boost`, `/goal` work on Free.
  - Workspace (Google Workspace) accounts cannot buy Pro/Ultra; they need Gemini Enterprise.
- **Sources**: https://antigravity.google/pricing/, https://antigravity.google/docs/plans/,
  https://antigravity.google/docs/models/, https://antigravity.google/docs/cli/reference/,
  https://antigravity.google/docs/ide/extensions/acp/, https://antigravity.google/docs/getting-started/

## 2. Kiro (IDE + CLI, AWS)

- **Name / URL / repo**: Kiro, https://kiro.dev, https://kiro.dev/ide/, https://kiro.dev/cli/
- **Kind**: IDE/editor agent with a first-class CLI
- **Signup tier**: T1. AWS Builder ID, Google, GitHub or email sign-in. No card, no phone.
- **Free quota**: "KIRO FREE $0/month, 50 credits". Credits are consumed by agent work, not by Tab
  completions. Monthly reset. At zero, agent requests stop; add-on credits cost $0.04 each and are
  paid-only. Date checked: 2026-12-12.
- **Free models**: "Open-weight models and Claude Sonnet 4.5". The free tier includes Claude Sonnet
  4.5, which is the single best free Claude offer in this lane.
- **Claude access**: Yes. Claude Sonnet 4.5 on the free tier, inside the 50 credits. Paid tiers add
  more Claude (the CLI docs say "Claude frontier models").
- **Integration surface**: ACP native (`kiro-cli acp`), headless JSONL
  (`--output-format stream-json`), plus the IDE.
- **Headless invocation**:
  - `kiro-cli chat --v3 --no-interactive --trust-tools=read_file,grep_search "Review this PR"`
  - `kiro-cli chat --v3 --no-interactive --trust-all-tools --output-format stream-json "Summarize TODOs"`
  - `kiro-cli acp` (stdio JSON-RPC 2.0; `--agent-engine=v3`, `--agent my-agent`)
  - `kiro --print "..."` also appears in marketing examples
- **Auth storage**: `kiro-cli login` writes a stored login; `KIRO_API_KEY` is an alternative but is
  Pro-only (API key generation is gated to Pro/Pro+/Pro Max/Power). Stored login takes precedence
  over the key. Logs: `$TMPDIR/kiro-log/kiro-chat.log` (macOS) or
  `$XDG_RUNTIME_DIR/kiro-log/kiro-chat.log` (Linux). Env: `KIRO_LOG_LEVEL`,
  `KIRO_CHAT_LOG_FILE`, `KIRO_HEADLESS_JOB_TIMEOUT_SECS`.
- **Quota-exhausted signal**: Best-documented signal in this lane. A failed V3 headless run ends
  with a terminal JSONL record `{"type":"runError","data":{...}}`. Field `errorType` can be
  `ThrottlingException`, and `retryErrorType` can be `THROTTLING`. Both fields are optional. Exit
  codes: 0 success, 1 general failure (includes auth), 3 MCP startup failure, 4 agent or mode not
  found. Plain-text runs print the reason. Match on `runError` plus `errorType`.
- **Platforms + install**: macOS, Linux, Windows.
  `curl -fsSL https://cli.kiro.dev/install | bash`. IDE is a separate download.
- **ToS / automation risk**: AWS terms and the Kiro license. Headless CI is an explicitly supported
  use case, so automation itself is fine. Multi-account rotation to multiply the 50 credits is not
  sanctioned. No ban reports found.
- **Gotchas**:
  - Credits are shared by IDE and CLI on one account. A load balancer that fans out burns the 50
    credits quickly.
  - The free tier's 50 credits are a hard cap with no automatic model downgrade.
  - `--output-format stream-json` requires V2 or V3 (`--agent-engine v2|v3`). Name the harness in
    every command so behaviour does not change when flags change.
  - API keys do not exist for free accounts, so unattended runs must use the stored login. Plan for
    re-login on token expiry.
- **Sources**: https://kiro.dev/pricing/, https://kiro.dev/cli/,
  https://kiro.dev/docs/cli/headless/, https://kiro.dev/docs/cli/acp/,
  https://kiro.dev/docs/reference/exit-codes.md

## 3. GitHub Copilot Free (VS Code, JetBrains, Visual Studio, Xcode, CLI)

- **Name / URL / repo**: GitHub Copilot, https://github.com/features/copilot,
  CLI https://github.com/github/copilot-cli
- **Kind**: IDE/editor agent plus a CLI agent
- **Signup tier**: T1. GitHub account only. No card.
- **Free quota**: Copilot Free includes "an allowance of GitHub AI Credits" (the amount is not
  published on the pages fetched) plus 2,000 code completions per month. Paid plans: Pro 1,500
  credits/month, Pro+ 7,000, Max 20,000. AI credits reset at 00:00 UTC on the 1st of each calendar
  month and do not roll over. At zero, you can buy more or wait for the reset. Completions and next
  edit suggestions are not billed in AI credits and stay unlimited on paid plans. Date checked:
  2026-12-12.
- **Free models**: Auto model selection only. You cannot pick a model on Free. The auto pool
  includes Claude Haiku 4.5, Claude Sonnet 5, Claude Sonnet 5.5, Claude Opus 5.5, GPT-5.x/6.x,
  Gemini 3.8 Flash/4.x, MAI Code, Kimi K3, Grok 4.5/4.6/4.7.
- **Claude access**: Yes, indirectly. Copilot Free routes only through auto selection, and that pool
  contains Claude Haiku 4.5 and Claude Sonnet 5/5.5. You cannot force Claude, and the router may
  pick something else. This is free Claude by lottery, not by selection.
- **Integration surface**: IDE extensions (VS Code, Visual Studio, JetBrains, Eclipse, Xcode, SQL
  Server Management Studio, Windows Terminal) plus headless CLI with JSONL.
- **Headless invocation**:
  - `copilot -p "Fix the failing tests" --output-format json`
  - `copilot -p "Explain this" -s --model claude-haiku-4.5` (model pinning will not work on Free)
  - `copilot --allow-all-tools -p "..."` or `--assisted-approval` for unattended runs
  - ACP server mode exists (`--fleet` is "not supported in ACP server mode", which implies ACP)
- **Auth storage**: `copilot login` stores an OAuth token in the system credential store, falling
  back to `~/.copilot/` (or `$COPILOT_HOME`) as plain text. Env precedence:
  `COPILOT_GITHUB_TOKEN` > `GH_TOKEN` > `GITHUB_TOKEN`. Fine-grained PATs need the "Copilot
  Requests" permission; classic `ghp_` tokens are rejected.
- **Quota-exhausted signal**: No published string. Signals to use: a nonzero exit status (130 for
  Ctrl+C, 143 for SIGTERM, nonzero for an empty final response), JSONL error records, and the
  `footer.showQuota` setting. Copilot shows an upgrade prompt in interactive use. On Free the
  credit allowance is small, so treat any "usage limit" or "credits" text as exhausted.
- **Platforms + install**: macOS 14+, Linux, Windows.
  `npm install -g @github/copilot`, `brew install --cask copilot-cli`,
  `winget install GitHub.Copilot`, `curl -fsSL https://gh.io/copilot-install | bash`.
- **ToS / automation risk**: GitHub Terms and the Copilot policies. Copilot Free is for individuals
  without an org seat. Automated use via the CLI is supported. Account rotation to reset the free
  allowance is not sanctioned.
- **Gotchas**:
  - Copilot Free is auto-model only. Any `--model` pin fails or is ignored.
  - The free allowance number is not public, so a supervisor must read usage, not compute it.
  - IDE plugins have a minimum version for correct billing display (VS Code 1.120, JetBrains plugin
    1.9.1).
  - Copilot Free excludes "Copilot Chat skills in IDEs".
- **Sources**: https://docs.github.com/en/copilot/about-github-copilot/plans-for-github-copilot,
  https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing,
  https://docs.github.com/en/copilot/reference/ai-models/supported-models,
  https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-programmatic-reference,
  https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/install-copilot-cli

## 4. JetBrains AI in IDEs (Air, AI Assistant)

- **Name / URL / repo**: JetBrains AI, https://www.jetbrains.com/ai-ides/, Air,
  https://www.jetbrains.com/air/
- **Kind**: IDE/editor agent (plugin inside IntelliJ, PyCharm, WebStorm, GoLand, Rider, ReSharper,
  plus the Air app and Air web)
- **Signup tier**: T1. JetBrains account. No card for the free parts.
- **Free quota**: The AI Assistant/Pro product is a paid subscription. The free AI surface is Junie
  Lite (see next entry) plus, per JetBrains, "unlimited code completion and next edit suggestions
  via JetBrains AI" with "zero AI credit usage" for subscribers. JetBrains AI Pro has a one-month
  free trial. Date checked: 2026-12-12.
- **Free models**: JetBrains Mellum for fast completion and routing; Junie Lite currently runs on
  OpenAI GPT-6 Luna. The paid tier adds Claude, Codex, Gemini, Qwen and local models.
- **Claude access**: No free Claude. Claude Agent is available inside JetBrains AI as a connected
  agent, but it uses your own Anthropic subscription or key. Paid JetBrains AI plans expose Claude
  models.
- **Integration surface**: GUI plugin. It is also an ACP **client**: `~/.jetbrains/acp.json` can
  register any ACP agent, and the ACP registry is one-click. It cannot be driven as an agent by a
  supervisor.
- **Headless invocation**: None for the IDE plugin. The CLI surface is Junie (next entry).
- **Auth storage**: JetBrains Account login. ACP agent config at `~/.jetbrains/acp.json`; shared MCP
  at `~/.jetbrains/mcp/mcp.json`.
- **Quota-exhausted signal**: GUI quota banner. No machine-readable signal from the IDE plugin.
- **Platforms + install**: Any JetBrains IDE 2026.2+, plus the Air desktop app. Install the AI
  plugin from the marketplace, or use the IDE's built-in AI Chat.
- **ToS / automation risk**: JetBrains terms. The IDE surface is interactive; automation belongs to
  Junie CLI. No ban reports found.
- **Gotchas**:
  - JetBrains AI is a client, not an agent server. For a load balancer it is a place to *run* other
    agents, not a target.
  - The free unlimited-completion claim is tied to the subscription. Verify before relying on it.
  - Mellum is small and fast, for completion and routing, not for agentic reasoning.
- **Sources**: https://www.jetbrains.com/ai-ides/, https://www.jetbrains.com/air/,
  https://www.jetbrains.com/help/ai-assistant/

## 5. Junie (JetBrains) and Junie Lite

- **Name / URL / repo**: Junie, https://junie.jetbrains.com, https://github.com/JetBrains/junie
- **Kind**: IDE/editor agent (Junie Local inside JetBrains IDEs and Air) plus a CLI agent
- **Signup tier**: T1. JetBrains account. No card, no subscription required. "Free to start".
- **Free quota**: Junie Lite is "a free baseline model tier... not a trial, not a limited-time
  sample, and it does not expire or count down." The docs describe it as "virtually unlimited" for
  normal use, with no published number, no tool-call limit, and no downgrade path when the model's
  own capacity ceiling is hit. Included automatically with every JetBrains account, including free
  accounts. Date checked: 2026-12-12.
- **Free models**: Junie Lite currently runs on OpenAI GPT-6 Luna. JetBrains reserves the right to
  swap the underlying model without notice. BYOK supports 10+ models.
- **Claude access**: No free Claude in Junie Lite. Claude can be used through BYOK (your own
  Anthropic key) or through the paid JetBrains AI plans.
- **Integration surface**: ACP native (`junie --acp true`), headless one-shot (`junie "prompt"`),
  and the IDE/Air GUI. Also a GitHub Action and GitLab CI integration.
- **Headless invocation**:
  - `junie --auth="$JUNIE_API_KEY" "Review and fix code quality issues"`
  - `junie --auth="$JUNIE_API_KEY" --trust-project --log-prompt-usage "..."`
  - `JUNIE_SERVICE_ACCOUNT_ID=... JUNIE_SERVICE_ACCOUNT_SECRET=... junie "..."`
  - `junie --acp true` (ACP over stdio)
- **Auth storage**: Personal token from https://junie.jetbrains.com/cli, passed with `--auth` or
  `JUNIE_API_KEY`. Service accounts use `JUNIE_SERVICE_ACCOUNT_ID` / `JUNIE_SERVICE_ACCOUNT_SECRET`
  in memory only. Project trust markers live under `<Junie Home>/trust`; logs under
  `<Junie Home>/logs/log-prompt-<date>-pid-<pid>.log`. Env: `JUNIE_LOG_PROMPT_USAGE`,
  `JUNIE_TRUST_PROJECT`.
- **Quota-exhausted signal**: "If a model's own capacity limit is reached, requests stop rather than
  falling back to another model." No published string or code. Use `--log-prompt-usage` to read
  token counts, and treat a stopped run with no completion as a quota stop.
- **Platforms + install**: macOS, Linux, Windows.
  `curl -fsSL https://junie.jetbrains.com/install.sh | bash`, or the PowerShell installer.
- **ToS / automation risk**: JetBrains terms. Headless CI is explicitly supported. The important
  catch: **Junie API-key authentication does not include Junie Lite.** Lite is only granted to an
  interactive JetBrains account sign-in. That makes unattended Lite automation awkward, and any
  workaround (sharing an account session) is a terms risk.
- **Gotchas**:
  - The free tier has no published quota, so a load balancer cannot pre-compute capacity.
  - Lite is not available through API-key auth, not available in JetBrains AI Assistant, and not
    available to Central CLI or AI Seat users.
  - In non-interactive runs, project trust must be granted with `--trust-project`, or `.junie`
    config is isolated and ignored.
- **Sources**: https://junie.jetbrains.com/, https://junie.jetbrains.com/docs/junie-lite.html,
  https://junie.jetbrains.com/docs/junie-headless.html,
  https://junie.jetbrains.com/docs/junie-cli-acp.html

## 6. Cursor (now Grok Build, SpaceX)

- **Name / URL / repo**: Cursor / Grok Build, https://cursor.com, https://grok.com, docs at
  https://docs.grok.com/build/
- **Kind**: IDE/editor agent plus CLI agent
- **Signup tier**: T1. X/Grok account (email or X login). No card for Free.
- **Free quota**: Free plan gives "Agent and Chat with limited usage". Paid plans have a weekly pool
  shared across Grok Chat, Grok Build and the apps. Third-party models are not available on Free or
  Plus. On a legacy Hobby plan, the old rules still apply. Date checked: 2026-12-12.
- **Free models**: First-party only: Grok 4.7, Grok 4.6, Grok 4.5, and Composer 2.5. Auto (Cost
  mode) also stays inside first-party models.
- **Claude access**: No. Free and Plus cannot use third-party models. Claude (Haiku 5.5, Sonnet 5.5,
  Opus 5.5, Fable 5.x) requires Premium or above and is billed at API list price from prepaid
  credit. Free also cannot bring its own API key.
- **Integration surface**: ACP native (`grok agent stdio`), headless JSON stream, HTTP API, and the
  IDE/TUI.
- **Headless invocation**:
  - `grok -p "List TODO comments" --output-format streaming-json`
  - `grok -p "..." --output-format json --always-approve --no-auto-update`
  - `grok agent stdio` (ACP over JSON-RPC on stdin/stdout)
  - `grok -p "..." -m <model> --session-id <uuid>` / `-r <id>` to resume
- **Auth storage**: Cached token from `grok login` (ACP auth method `cached_token`), or
  `XAI_API_KEY` (ACP method `xai.api_key`). Config at `~/.grok/config.toml`; set
  `auto_update = false` under `[cli]` to stop background updates. The install script is
  `curl -fsSL https://x.ai/cli/unified/install.sh | bash`.
- **Quota-exhausted signal**: No exact string published. Docs say when the weekly pool runs out you
  wait for the reset, use prepaid credit, or upgrade, and "requests are never downgraded in quality
  or speed". ACP errors surface as JSON-RPC `error.message`. The dashboard shows remaining usage and
  the next reset date.
- **Platforms + install**: macOS, Windows, Linux. `curl -fsSL https://x.ai/cli/unified/install.sh | bash`,
  or the desktop download.
- **ToS / automation risk**: The X Subscription terms and Cursor's pricing policy. Headless and ACP
  use are documented, so automation is allowed. Multiple free accounts to extend the free pool is
  not sanctioned.
- **Gotchas**:
  - `cursor-agent` naming is legacy. Current docs use `grok`.
  - Free has no BYOK. A router cannot inject keys.
  - The router (Auto) on individual plans is Cost mode only; Balance and Intelligence are
    Teams/Enterprise.
  - `--no-alt-screen` is needed when driving the TUI from a script.
- **Sources**: https://cursor.com/, https://cursor.com/docs/cli/headless, https://grok.com/pricing,
  https://docs.grok.com/build/agents-window/models-and-pricing.md,
  https://docs.grok.com/build/agents-window/help/models-and-usage/available-models.md

## 7. Windsurf (now Devin Desktop, Cognition)

- **Name / URL / repo**: Devin Desktop (formerly Windsurf, formerly Codeium),
  https://devin.ai/desktop, https://windsurf.com (redirects), https://devin.ai/pricing
- **Kind**: IDE/editor agent (VS Code fork) plus a multi-agent command center
- **Signup tier**: T1. Cognition account (email/GitHub/Google). No card for Free.
- **Free quota**: "Free $0: Light quota to code with agents, limited model availability, unlimited
  inline edits, unlimited Tab completions". The free SWE model is labelled "Slow". Date checked:
  2026-12-12.
- **Free models**: Cognition's own SWE model only ("Free SWE model, Slow"). The paid Pro tier adds
  "frontier models from OpenAI, Claude, Gemini, and SpaceXAI".
- **Claude access**: No on Free. Claude appears only on Pro and above.
- **Integration surface**: GUI. It is an ACP **client**, not a server: it launches external agents
  (`devin acp`, `opencode acp`, Claude Agent, Codex, Junie, Gemini CLI) from
  `~/.windsurf/acp/registry.json`. A supervisor cannot drive Devin Desktop itself.
- **Headless invocation**: None for the desktop product. The related agent is Devin CLI
  (`devin acp`), which is a separate paid/limited product and is out of this lane.
- **Auth storage**: App login; ACP registry at `~/.windsurf/acp/registry.json` (or
  `~/.windsurf-next/...`). On Windows, `%APPDATA%\Code\User\acp\registry.json`.
- **Quota-exhausted signal**: GUI only. No machine-readable surface.
- **Platforms + install**: macOS, Windows, Linux (VS Code fork). Download from
  https://devin.ai/download.
- **ToS / automation risk**: Cognition terms. Third-party ACP agents run under their own terms and
  billing. No documented bans.
- **Gotchas**:
  - `codeium.com` and `windsurf.com` now redirect. Old documentation and old quota numbers are
    stale.
  - The free tier's "unlimited Tab" is useful but is completion only, not agent work.
  - Devin Desktop explicitly does not download agent binaries from the ACP registry; the binary
    must already be installed.
- **Sources**: https://windsurf.com/ (served as Devin), https://devin.ai/pricing,
  https://docs.devin.ai/desktop/acp

## 8. Trae (ByteDance)

- **Name / URL / repo**: Trae, https://www.trae.ai, https://trae.ai/pricing, docs https://docs.trae.ai
- **Kind**: IDE/editor agent (VS Code fork), plus web and a cloud-task surface (TraeWork)
- **Signup tier**: T1. Email, Google or GitHub. No card for Free.
- **Free quota**: Free plan: "Auto mode only, limited usage, limited autocomplete", 5,000
  completions/month. Paid Pro is $20/month with $20 of usage. Date checked: 2026-12-12.
- **Free models**: Auto only. The model behind Auto is not disclosed, and free users cannot select a
  model. Whether Auto can route to Claude is `UNVERIFIED` (the pricing page does not say, and the
  docs site would not render for a live check).
- **Claude access**: `UNVERIFIED`, and not user-selectable on Free. Treat as no guaranteed Claude.
- **Integration surface**: GUI (desktop IDE and web). No official CLI, ACP server, or headless mode
  found. TraeWork cloud tasks run from the GUI.
- **Headless invocation**: None found.
- **Auth storage**: App login. `UNVERIFIED` on-disk location.
- **Quota-exhausted signal**: GUI prompt to upgrade. No machine-readable signal.
- **Platforms + install**: macOS, Windows, Linux. Download from https://www.trae.ai/download.
- **ToS / automation risk**: ByteDance/Trae terms. GUI EULA style. No documented bans for
  automation, but there is no automation surface to ban.
- **Gotchas**:
  - Free is Auto-only, so a load balancer cannot pin a model or predict quality.
  - `marscode.com` now redirects to Trae. MarsCode is gone as a separate product.
  - The pricing page lists "Up to 10 concurrent cloud tasks" on Pro, which implies Free has fewer.
- **Sources**: https://trae.ai/pricing, https://www.trae.ai/, https://www.marscode.com/

## 9. Qoder (Alibaba)

- **Name / URL / repo**: Qoder, https://qoder.com, docs https://docs.qoder.com, CLI
  https://qoder.com/cli
- **Kind**: IDE/editor agent (desktop IDE, JetBrains plugin), plus a CLI agent, Agent SDK, and Cloud
  Agents
- **Signup tier**: T1. Email, Google or GitHub. No card for Free.
- **Free quota**: Free plan: "2-week Pro trial, limited completions and next edits (NES), bring your
  own key", "basic models for limited user messages". The trial gives 300 credits, unlimited
  completions/NES, Chat/Agent, Experts Mode and Repo Wiki for 14 days. After the trial the account
  drops to Free, which keeps "basic models, subject to daily and monthly limits". Credits do not
  roll over. Date checked: 2026-12-12.
- **Free models**: "Basic models" (unnamed on the pricing page). The paid lineup is Qwen4-Max,
  GLM-5.3, MiniMax-M3.1-Flash, plus `auto`, `lite` and `performance` tiers. No Claude in the model
  retirement list.
- **Claude access**: None found. Qoder's model list is Chinese and open-weight models. BYOK on Free
  means you can point it at your own Anthropic key, but that is not free Claude.
- **Integration surface**: ACP native (`qoder --acp`), headless JSON/stream JSON
  (`qoder -p -o stream-json`), Agent SDK (`@qoder-ai/qoder-agent-sdk`), Cloud Agents HTTP/SSE API.
  This is one of the best CLI surfaces in the lane.
- **Headless invocation**:
  - `qoder -p "Explain the architecture" -o stream-json`
  - `qoder -p "Review these changes" -o json --permission-mode accept_edits --max-turns 20`
  - `qoder --acp` (ACP server over stdio)
  - `qoder -m lite -p "..."`, `qoder --list-models`
- **Auth storage**: `~/.qoder` (`QODER_CONFIG_DIR` overrides). `QODER_PERSONAL_ACCESS_TOKEN` from
  https://qoder.com/account/integrations takes precedence over `/login`. Browser OAuth otherwise.
- **Quota-exhausted signal**: `/status` opens a Usage tab with plan, quota usage and token usage.
  No published error string. Watch for HTTP 429 or a "quota" message in `stream-json`. Treat a
  missing result event and a nonzero exit as exhausted.
- **Platforms + install**: macOS, Windows, Linux, plus JetBrains plugin and CLI. Install from
  https://qoder.com/download; CLI via the documented installer.
- **ToS / automation risk**: Qoder terms. The FAQ says trial abuse is policed: "the Pro Trial is
  limited to one account per user. Any additional trial accounts created will be suspended." That
  is the clearest anti-multi-account statement in this lane.
- **Gotchas**:
  - Free is credit-limited and drops to basic models. The trial is a one-time 300 credits.
  - Headless denies anything that would need confirmation unless you set `--permission-mode` or
    `--yolo`.
  - `--acp` exists, so Qoder can be wrapped as an ACP agent with no adapter.
- **Sources**: https://qoder.com/, https://docs.qoder.com/account/pricing,
  https://docs.qoder.com/cli/overview.md, https://docs.qoder.com/cli/run-in-scripts.md,
  https://docs.qoder.com/cli/cli-reference.md, https://docs.qoder.com/cli/authentication.md

## 10. Qoder CN / Tongyi Lingma (Alibaba, China)

- **Name / URL / repo**: Qoder CN, https://qoder.cn, https://lingma.aliyun.com
- **Kind**: IDE/editor agent (Lingma IDE, VS Code/JetBrains plugins), plus CLI
- **Signup tier**: T1. Alibaba Cloud account or phone. Chinese phone number in practice.
- **Free quota**: Lingma's site says "个人免费使用" (free for individuals) and "企业免费开通" (free for
  enterprises). A banner says the Pro edition's limited-time free period is ending. Date checked:
  2026-12-12.
- **Free models**: Qwen family (Tongyi). No Claude.
- **Claude access**: No.
- **Integration surface**: GUI plugins and the Lingma/Qoder CN IDE. The international Qoder CLI is
  separate; whether the CN build exposes `qoder --acp` is `UNVERIFIED`.
- **Headless invocation**: `UNVERIFIED` for the CN build.
- **Auth storage**: Alibaba Cloud account. `UNVERIFIED` path.
- **Quota-exhausted signal**: GUI. `UNVERIFIED`.
- **Platforms + install**: Windows, macOS, Linux, VS Code, JetBrains. Download from
  https://lingma.aliyun.com.
- **ToS / automation risk**: Alibaba Cloud terms. Region-locked in practice.
- **Gotchas**:
  - The Lingma brand is retired. The banner on lingma.aliyun.com reads "通义灵码已经正式升级为 Qoder
    CN" (Tongyi Lingma has officially upgraded to Qoder CN).
  - Do not count Lingma and Qoder as two separate free quotas unless you verify they are separate
    accounts and quotas.
- **Sources**: https://lingma.aliyun.com/, https://qoder.cn

## 11. Tencent CodeBuddy IDE

- **Name / URL / repo**: CodeBuddy, https://www.codebuddy.ai (international),
  https://www.codebuddy.cn (China), docs https://www.codebuddy.cn/docs/
- **Kind**: IDE/editor agent (VS Code-based IDE), plus plugin and CLI
- **Signup tier**: T1 for the CN site (WeChat or phone). The international site returned a hard
  region block from Belgium: "This service is currently unavailable in specific regions/territories.
  Your current region is Belgium". Treat availability as region-gated, which is a T2-style barrier
  for many users.
- **Free quota**: CN "体验版" (trial edition) is free: 500 credits/month, 5,000 code completions
  (promotion: unlimited), 3 automation tasks (promotion: 99), 5 projects, 5 GB. During the current
  promotion "全模型" (all models) is free on Auto scheduling. Date checked: 2026-12-12.
- **Free models**: Auto model scheduling. During the promotion all models are available; the base
  free tier is "Auto". The CN model list is domestic (Hunyuan and Chinese SOTA). The international
  build historically bundled Claude, but the site is not reachable from here to confirm.
- **Claude access**: `UNVERIFIED` for the international build. The CN pricing table does not name
  Claude. Treat as no guaranteed Claude.
- **Integration surface**: IDE, plugin and CLI exist, but the CN pricing table shows "CLI 访问支持"
  (CLI access) as `-` for the free tier and a check for paid tiers. So **the free tier has no CLI
  access**.
- **Headless invocation**: `codebuddy` CLI exists on paid plans. Exact flags `UNVERIFIED`.
- **Auth storage**: Tencent Cloud account. `UNVERIFIED` path.
- **Quota-exhausted signal**: GUI. Credits are shown in the app.
- **Platforms + install**: Windows, macOS, Linux. Download from https://www.codebuddy.cn/ide/.
- **ToS / automation risk**: Tencent Cloud terms. The free tier is a promotional "限时免费" (limited
  time free) offer, so it can change without notice.
- **Gotchas**:
  - The international site is region-blocked from the EU. The CN site is the only one verifiable
    here.
  - Free tier cannot use the CLI, so a load balancer cannot drive it at all.
  - WorkBuddy (腾讯龙虾) is a separate Tencent agent app bundled in the same subscription.
- **Sources**: https://www.codebuddy.cn/pricing/, https://www.codebuddy.cn/,
  https://www.codebuddy.ai/ (blocked)

## 12. Baidu Comate

- **Name / URL / repo**: Comate, https://comate.baidu.com/zh, docs
  https://cloud.baidu.com/doc/COMATE/
- **Kind**: IDE/editor agent (desktop client plus VS Code, JetBrains, Visual Studio, Xcode plugins)
- **Signup tier**: T1 for the CN site (Baidu account, phone in practice). Region-gated.
- **Free quota**: "个人标准版·Free: 免费, 首次注册赠送 5000 积分" (free, 5,000 credits on first
  registration). Also "免费 Auto-Free 模式 150k tokens/h" (a free Auto-Free mode at 150k tokens per
  hour) that automatically engages when model credits run out. Date checked: 2026-12-12.
- **Free models**: Auto and Auto-Free. The paid tiers add "国内 SOTA 模型" (domestic SOTA models).
  Baidu ERNIE family underlying.
- **Claude access**: No.
- **Integration surface**: GUI only (desktop client and IDE plugins). No CLI or ACP found.
- **Headless invocation**: None found.
- **Auth storage**: Baidu account. `UNVERIFIED` path.
- **Quota-exhausted signal**: GUI. The Auto-Free mode is a fallback rather than a hard stop.
- **Platforms + install**: Windows, macOS, Linux, plus IDE plugins. Download from
  https://comate.baidu.com/zh/download.
- **ToS / automation risk**: Baidu terms. Region-locked.
- **Gotchas**:
  - Auto-Free is a silent fallback to a weaker free mode. A load balancer must detect the downgrade
    if it uses Comate.
  - 5,000 credits is a one-time signup grant, not a monthly allowance.
- **Sources**: https://comate.baidu.com/zh, https://comate.baidu.com/zh/pricing

## 13. MarsCode (ByteDance)

- **Name / URL / repo**: MarsCode, https://www.marscode.com
- **Kind**: IDE/editor agent (cloud IDE and plugin)
- **Signup tier**: T1 (historical).
- **Free quota**: Product is retired. `marscode.com` now serves the Trae site with the title
  "Trae - AI IDE". Date checked: 2026-12-12.
- **Free models**: N/A.
- **Claude access**: N/A.
- **Integration surface**: None. Folded into Trae.
- **Headless invocation**: None.
- **Auth storage**: N/A.
- **Quota-exhausted signal**: N/A.
- **Platforms + install**: N/A.
- **ToS / automation risk**: N/A.
- **Gotchas**: Do not list MarsCode as a separate free quota. It is Trae now.
- **Sources**: https://www.marscode.com/ (redirects to Trae)

## 14. Augment Code (Cosmos, Auggie CLI)

- **Name / URL / repo**: Augment Code, https://www.augmentcode.com, CLI
  https://github.com/augmentcode/auggie, npm `@augmentcode/auggie`
- **Kind**: IDE/editor agent (VS Code, JetBrains) plus a CLI agent
- **Signup tier**: T2 for practical purposes. No free plan. The cheapest plan is $20/month with $20
  of usage, and trials are limited.
- **Free quota**: None. Pricing pages list Standard ($20), Business ($100) and Enterprise (custom).
  No free tier. Date checked: 2026-12-12.
- **Free models**: None.
- **Claude access**: Only if you pay. Models are billed at provider list price plus a 40% service
  fee.
- **Integration surface**: GUI plus CLI with headless print and JSON modes.
- **Headless invocation**:
  - `auggie --print "your instruction"`
  - `auggie --print "..." --mode json`
  - `auggie --print "..." --mode stream`
- **Auth storage**: `auggie auth login`, stored per-user. `UNVERIFIED` exact path.
- **Quota-exhausted signal**: Usage-based billing; no free quota to exhaust. API errors on failure.
- **Platforms + install**: Node 20+; `npm install -g @augmentcode/auggie` on macOS, Linux, Windows.
- **ToS / automation risk**: Augment commercial terms. Non-interactive mode "may be disabled if it
  is not included in your agreement (enterprise)".
- **Gotchas**:
  - The brand is now Harness, Inc. The CLI is Auggie 1.x.
  - No free tier means it is out of scope for a free load balancer, but it is a good reference for
    CLI ergonomics.
- **Sources**: https://www.augmentcode.com/pricing, https://docs.augmentcode.com/cli/overview

## 15. Tabnine

- **Name / URL / repo**: Tabnine, https://www.tabnine.com
- **Kind**: IDE/editor agent (historical)
- **Signup tier**: N/A.
- **Free quota**: Product is gone from the open web. `tabnine.com` 200-redirects to
  `tricentis.com/products` with UTM tags. No Tabnine product page or pricing page remains. Date
  checked: 2026-12-12.
- **Free models**: N/A.
- **Claude access**: N/A.
- **Integration surface**: None found.
- **Headless invocation**: None.
- **Auth storage**: N/A.
- **Quota-exhausted signal**: N/A.
- **Platforms + install**: N/A.
- **ToS / automation risk**: N/A.
- **Gotchas**: The Tabnine Basic free tier is no longer a live offer. Remove it from the candidate
  list.
- **Sources**: https://www.tabnine.com/ (redirects to Tricentis), https://www.tricentis.com/products

## 16. Codeium (brand)

- **Name / URL / repo**: Codeium, https://codeium.com
- **Kind**: IDE/editor agent (historical plugin)
- **Signup tier**: N/A.
- **Free quota**: Brand retired. `codeium.com` returns 308 to `https://devin.ai/desktop`. Date
  checked: 2026-12-12.
- **Free models**: N/A.
- **Claude access**: N/A.
- **Integration surface**: None. The Codeium extension is superseded by Devin Desktop and the
  Windsurf plugin line.
- **Headless invocation**: None.
- **Auth storage**: N/A.
- **Quota-exhausted signal**: N/A.
- **Platforms + install**: N/A.
- **ToS / automation risk**: N/A.
- **Gotchas**: Do not count Codeium and Windsurf/Devin as separate quotas.
- **Sources**: https://codeium.com/ (308 to devin.ai/desktop)

## 17. Void editor

- **Name / URL / repo**: Void, https://voideditor.com, https://github.com/voideditor/void-legacy
  (28.7k stars)
- **Kind**: IDE/editor (open-source VS Code fork)
- **Signup tier**: T0. No account, no signup. Bring your own key or local model.
- **Free quota**: No hosted quota. The editor is free and open source. Inference cost is yours.
- **Free models**: None hosted. Supports Anthropic, OpenAI, Gemini, xAI, Ollama, vLLM, and any
  OpenAI-compatible endpoint.
- **Claude access**: Only with your own Anthropic key.
- **Integration surface**: GUI only. No CLI, no ACP.
- **Headless invocation**: None.
- **Auth storage**: API keys in editor settings or local storage. `UNVERIFIED` exact path.
- **Quota-exhausted signal**: Whatever the upstream provider returns.
- **Platforms + install**: macOS, Windows, Linux. Download from https://voideditor.com/download-beta.
- **ToS / automation risk**: Open-source license. No service terms to violate.
- **Gotchas**:
  - The repo is named `void-legacy`, which suggests a rewrite or product pivot. Check before
    depending on it.
  - It is a BYOK shell, not a free model source. It belongs in lane 06 (open harnesses), not in the
    free-quota list.
- **Sources**: https://voideditor.com/, https://github.com/voideditor/void-legacy

## 18. PearAI

- **Name / URL / repo**: PearAI, https://pearai.com (https://www.pearai.com)
- **Kind**: IDE/editor (historical VS Code fork)
- **Signup tier**: N/A.
- **Free quota**: Domain does not resolve. Both `pearai.com` and `www.pearai.com` return connection
  failure (curl code 000). Date checked: 2026-12-12.
- **Free models**: N/A.
- **Claude access**: N/A.
- **Integration surface**: None.
- **Headless invocation**: None.
- **Auth storage**: N/A.
- **Quota-exhausted signal**: N/A.
- **Platforms + install**: N/A.
- **ToS / automation risk**: N/A.
- **Gotchas**: Dead. Do not include.
- **Sources**: https://pearai.com/ (no DNS/connection)

## 19. Firebase Studio (Project IDX)

- **Name / URL / repo**: Firebase Studio, https://firebase.google.com/docs/studio
- **Kind**: IDE/editor agent (cloud IDE with Gemini agents)
- **Signup tier**: Closed. No new signups.
- **Free quota**: New workspace creation disabled on 2026-06-22. "New workspace creation and user
  signup are no longer supported." Existing workspaces still work at no cost. Date checked:
  2026-12-12.
- **Free models**: Gemini (for existing workspaces).
- **Claude access**: No.
- **Integration surface**: Browser IDE only. No CLI, no ACP.
- **Headless invocation**: None.
- **Auth storage**: Google account.
- **Quota-exhausted signal**: N/A.
- **Platforms + install**: Browser.
- **ToS / automation risk**: Google terms. Product is in wind-down; do not build on it.
- **Gotchas**: The migration path is Antigravity, and Google publishes a Firebase Studio migration
  guide there.
- **Sources**: https://firebase.google.com/docs/studio, https://firebase.google.com/docs/studio/pricing

## 20. Replit Agent

- **Name / URL / repo**: Replit, https://replit.com, docs https://docs.replit.com
- **Kind**: IDE/editor agent (browser and desktop) plus a deployment platform
- **Signup tier**: T3. The free Starter plan was closed to new builders in November 2026. New users
  get a 3-day trial of Replit Core.
- **Free quota**: Starter plan is unavailable to new builders. Existing Starter users get a limited
  Free Mode allowance. Core and Pro get a Free Mode allowance that resets every five hours with a
  weekly limit. Date checked: 2026-12-12.
- **Free models**: Free Mode uses Replit's router. Paid Power/Max modes add frontier models.
- **Claude access**: Not on the free path. `UNVERIFIED` which model Free Mode uses.
- **Integration surface**: Browser and desktop GUI. No CLI agent found. There is a Replit API/CLI
  for deployments, not for the agent.
- **Headless invocation**: None.
- **Auth storage**: Replit account.
- **Quota-exhausted signal**: Usage page; the agent shows an upgrade prompt. Reset every five hours
  on Core/Pro.
- **Platforms + install**: Browser, macOS, Windows, Linux, mobile.
- **ToS / automation risk**: Replit terms. The trial is card-free but time-limited.
- **Gotchas**: Free Mode is "not a free plan on its own". It is an allowance inside a paid plan.
  Treat Replit as T3.
- **Sources**: https://docs.replit.com/billing/plans, https://docs.replit.com/help/free-agent-mode.md,
  https://replit.com/pricing (Cloudflare-gated)

## 21. Bolt.new (StackBlitz)

- **Name / URL / repo**: Bolt, https://bolt.new, https://bolt.new/pricing
- **Kind**: Web app builder agent (browser IDE)
- **Signup tier**: T1. Email or GitHub. No card for Free.
- **Free quota**: 1M tokens/month, 300K daily token limit ("about 3 prompts"), up to 3
  collaborators, public and private projects, hosting. Free does not get custom domains, best/newest
  models, or MCP connectors. Date checked: 2026-12-12.
- **Free models**: Unnamed. Pro advertises "access to the best and newest AI models"; Free does not.
- **Claude access**: Not guaranteed. `UNVERIFIED` which model serves Free.
- **Integration surface**: Browser GUI. No CLI or ACP. The open-source fork `bolt.diy` exists but is
  a different product.
- **Headless invocation**: None.
- **Auth storage**: StackBlitz account.
- **Quota-exhausted signal**: Token balance on the billing page; the UI blocks prompts when the
  daily limit is reached.
- **Platforms + install**: Browser.
- **ToS / automation risk**: StackBlitz terms. No automation surface.
- **Gotchas**: 300K daily tokens is roughly 3 prompts, so the free tier is a demo, not a workload
  source.
- **Sources**: https://bolt.new/pricing

## 22. Lovable

- **Name / URL / repo**: Lovable, https://lovable.dev, docs https://docs.lovable.dev
- **Kind**: Web app builder agent
- **Signup tier**: T1. Email, Google, GitHub or Apple.
- **Free quota**: Free plan: 5 daily build credits, capped at 30 per calendar month. Daily chat
  allowance (separate pricing model). Monthly grants: 20 Cloud credits, 4 AI credits, 1 connector
  credit. Daily credits reset at 00:00 UTC and do not roll over. After the 30-credit monthly cap,
  daily credits stop until the 1st of the next month. Date checked: 2026-12-12.
- **Free models**: Undisclosed. Lovable routes across models; the docs do not name them.
- **Claude access**: `UNVERIFIED`. Not selectable, not documented.
- **Integration surface**: Browser, desktop and mobile apps, Slack/Telegram, and a Lovable MCP
  server (for driving Lovable from other AI tools). No CLI agent or ACP server.
- **Headless invocation**: None. The MCP server is a client-facing integration, not a headless agent
  protocol for a supervisor.
- **Auth storage**: Lovable account.
- **Quota-exhausted signal**: Credit balance in workspace settings; the UI stops granting daily
  credits after the cap.
- **Platforms + install**: Browser, desktop, mobile.
- **ToS / automation risk**: Lovable terms. No automation surface for agents.
- **Gotchas**: Free cannot edit or download code. That makes it useless as a code-producing node for
  a coding CLI.
- **Sources**: https://docs.lovable.dev/introduction/subscription-plans.md,
  https://docs.lovable.dev/

## 23. v0 (Vercel)

- **Name / URL / repo**: v0, https://v0.app, https://v0.app/pricing
- **Kind**: Web app builder agent
- **Signup tier**: T1. Vercel account (GitHub/email).
- **Free quota**: Free plan gives "free access to v0", deploy to Vercel, Design Mode, GitHub sync,
  and a **7 messages/day limit**. Paid Plus is $30/user/month with $30 of included credits and $2 of
  free daily credits. Date checked: 2026-12-12.
- **Free models**: v0 Mini, v0 Pro, v0 Max, v0 Max Fast (v0's own models). Pricing is per token.
- **Claude access**: No.
- **Integration surface**: Browser GUI, plus the v0 Platform API (paid tiers) and a component CLI
  (`npx v0`) for adding generated components. No agent CLI or ACP.
- **Headless invocation**: None for the agent. The Platform API is HTTP only and paid.
- **Auth storage**: Vercel account.
- **Quota-exhausted signal**: 7 messages/day cap in the UI.
- **Platforms + install**: Browser.
- **ToS / automation risk**: Vercel terms.
- **Gotchas**: 7 messages/day is a demo quota. The models are v0's own, not Claude.
- **Sources**: https://v0.app/pricing

## 24. Amazon Q Developer (IDE plugins and CLI)

- **Name / URL / repo**: Amazon Q Developer, https://aws.amazon.com/q/developer/
- **Kind**: IDE/editor agent (VS Code, JetBrains, Visual Studio, Eclipse) plus a CLI agent
- **Signup tier**: T1. AWS Builder ID (email) or IAM user. No card for the free tier.
- **Free quota**: 50 agentic requests per month (Q&A chat and agentic coding, IDE and CLI share the
  same pool). Java transformation: 1,000 lines/month. Date checked: 2026-12-12.
- **Free models**: "Access latest Claude models" is listed as a free-tier feature. Amazon does not
  publish the exact Claude versions on the pricing page.
- **Claude access**: Yes. The free tier explicitly includes "Access latest Claude models" for its 50
  agentic requests per month. This is a real, if small, free Claude path.
- **Integration surface**: IDE plugins plus the `q`/`q chat` CLI. No ACP found.
- **Headless invocation**: The CLI supports `q chat` and non-interactive prompt modes; exact flags
  are out of this lane (see lane 02). IDE side is GUI only.
- **Auth storage**: AWS Builder ID or IAM via the AWS toolkit. `UNVERIFIED` path.
- **Quota-exhausted signal**: AWS service quota errors and the Q console usage view. Free tier
  limits apply at account level for IAM users, or user level for Builder ID.
- **Platforms + install**: VS Code, JetBrains, Visual Studio, Eclipse; CLI on macOS, Linux, Windows.
- **ToS / automation risk**: AWS AUP and service terms. Automated CLI use is supported. Account
  multiplication to reset the 50 requests is not sanctioned.
- **Gotchas**:
  - IDE free-tier limits are available only to Builder ID users.
  - The 50 requests are shared across IDE and CLI. Fan-out burns them fast.
  - The free tier is small; it is a failover-of-last-resort, not a primary.
- **Sources**: https://aws.amazon.com/q/developer/pricing/

## 25. Gemini Code Assist (consumer tier)

- **Name / URL / repo**: Gemini Code Assist, https://codeassist.google
- **Kind**: IDE/editor agent (VS Code, JetBrains, Android Studio, Firebase Studio)
- **Signup tier**: N/A for consumers. The consumer tiers are retired.
- **Free quota**: None. "Starting June 18, 2026, Gemini Code Assist IDE extensions stopped serving
  requests for the Gemini Code Assist for individuals, Google AI Pro, and Google AI Ultra tiers.
  This also applies to usage of Gemini CLI." Login with Google no longer works. Date checked:
  2026-12-12.
- **Free models**: N/A.
- **Claude access**: N/A.
- **Integration surface**: Standard/Enterprise subscriptions still exist on a separate deprecation
  schedule. Consumer surface is gone.
- **Headless invocation**: None for consumers. Gemini CLI consumer auth is gone; migrate to
  Antigravity CLI.
- **Auth storage**: N/A.
- **Quota-exhausted signal**: N/A.
- **Platforms + install**: N/A for consumers.
- **ToS / automation risk**: N/A.
- **Gotchas**: The replacement is Antigravity (`agy`). Do not build a Gemini CLI free-tier path; it
  is retired for consumers.
- **Sources**: https://codeassist.google/

## 26. CodeGeeX (Zhipu AI)

- **Name / URL / repo**: CodeGeeX, https://codegeex.cn, model https://github.com/THUDM/CodeGeeX4
- **Kind**: IDE/editor agent (VS Code and JetBrains plugins)
- **Signup tier**: T1. Zhipu/phone account. Region-gated to China in practice.
- **Free quota**: No pricing page. The plugin is free to use. Model weights
  (CodeGeeX4-ALL-9B) are open source. Date checked: 2026-12-12.
- **Free models**: CodeGeeX-4 and GLM family.
- **Claude access**: No.
- **Integration surface**: GUI plugins only. No CLI or ACP.
- **Headless invocation**: None.
- **Auth storage**: Zhipu account. `UNVERIFIED` path.
- **Quota-exhausted signal**: GUI. `UNVERIFIED`.
- **Platforms + install**: VS Code, JetBrains. Download from https://codegeex.cn.
- **ToS / automation risk**: Zhipu terms. No automation surface.
- **Gotchas**: Free but GUI-bound, so a load balancer cannot use it.
- **Sources**: https://codegeex.cn/

## 27. Refact.ai

- **Name / URL / repo**: Refact.ai, https://refact.ai
- **Kind**: IDE/editor agent (VS Code, JetBrains) plus self-hosted agent
- **Signup tier**: T2 for the hosted product (enterprise/self-host). No free cloud.
- **Free quota**: "Refact Cloud has been discontinued." The product is now open-source, self-hosted
  and enterprise. Date checked: 2026-12-12.
- **Free models**: Self-hosted, BYO model (Qwen2.5-Coder is the completion default).
- **Claude access**: Only with your own key.
- **Integration surface**: GUI plugins; self-hosted server. No CLI agent.
- **Headless invocation**: None found.
- **Auth storage**: Self-hosted config.
- **Quota-exhausted signal**: N/A.
- **Platforms + install**: VS Code, JetBrains, Docker for self-host.
- **ToS / automation risk**: Open-source license for the self-hosted build.
- **Gotchas**: No free hosted quota. It is an open harness (lane 06), not a free provider.
- **Sources**: https://refact.ai/

## 28. Qodo (CodiumAI)

- **Name / URL / repo**: Qodo, https://www.qodo.ai
- **Kind**: Code review agent and quality platform (IDE-adjacent, not a coding agent)
- **Signup tier**: T3. 14-day trial only.
- **Free quota**: "We don't offer a permanent free tier." 14-day trial with unlimited reviews, then
  paid ($30/month for 2,000 credits). Free for qualified open-source projects. Date checked:
  2026-12-12.
- **Free models**: N/A.
- **Claude access**: N/A.
- **Integration surface**: Git integrations, dashboard, CLI toolbox. It is a reviewer, not a
  general coding agent.
- **Headless invocation**: A CLI toolbox exists for CI, not a coding agent session.
- **Auth storage**: Qodo account.
- **Quota-exhausted signal**: Credit balance; reviews pause after the trial.
- **Platforms + install**: SaaS plus Git apps.
- **ToS / automation risk**: Standard SaaS terms.
- **Gotchas**: Out of scope for free coding work. Useful as a quality gate, not a quota source.
- **Sources**: https://www.qodo.ai/pricing/

## 29. Blackbox AI

- **Name / URL / repo**: Blackbox AI, https://www.blackbox.ai
- **Kind**: Formerly IDE/editor agent and web chat; now an enterprise inference provider
- **Signup tier**: T2 for enterprise. The old consumer free tier is not evident.
- **Free quota**: The pricing page is now enterprise-only: committed annual spend, 300+ models, no
  seats, no free plan shown. Date checked: 2026-12-12.
- **Free models**: None published for consumers.
- **Claude access**: Through enterprise routing only.
- **Integration surface**: API, CLI, Agents API, cloud coding agents. Not an IDE.
- **Headless invocation**: API/CLI, but enterprise-gated.
- **Auth storage**: Enterprise account.
- **Quota-exhausted signal**: Commit balance alerts at 75% and 90%.
- **Platforms + install**: Cloud API.
- **ToS / automation risk**: Enterprise contract.
- **Gotchas**: Blackbox pivoted away from the free consumer IDE assistant. The old "free Blackbox
  extension" advice is stale.
- **Sources**: https://www.blackbox.ai/pricing

## 30. Continue (VS Code and JetBrains)

- **Name / URL / repo**: Continue, https://continue.dev, https://github.com/continuedev/continue
- **Kind**: IDE/editor agent (open-source extension) plus a CLI (`cn`)
- **Signup tier**: T0. No account. BYOK or local models.
- **Free quota**: No hosted quota. The extension and CLI are free and open source.
- **Free models**: Whatever you configure (Ollama, OpenAI-compatible, Anthropic, etc.). Continue
  Hub offers shareable configs; it does not bundle a free frontier quota.
- **Claude access**: Only with your own key.
- **Integration surface**: IDE extension plus CLI (`cn`). No ACP found in the fetched docs.
- **Headless invocation**: `cn` exists for terminal use; exact flags are out of this lane (lane 06).
- **Auth storage**: `config.yaml` per user. Keys in the config.
- **Quota-exhausted signal**: Upstream provider error.
- **Platforms + install**: VS Code, JetBrains, CLI on macOS/Linux/Windows.
- **ToS / automation risk**: Apache-2.0. No service terms.
- **Gotchas**: It is an open harness, not a free model source. Put it in lane 06.
- **Sources**: https://continue.dev/, https://docs.continue.dev/

## 31. Supermaven

- **Name / URL / repo**: Supermaven, https://supermaven.com
- **Kind**: IDE/editor completion (historical)
- **Signup tier**: N/A.
- **Free quota**: The site returns HTTP 402 (Payment Required) at the root. Date checked:
  2026-12-12.
- **Free models**: N/A.
- **Claude access**: N/A.
- **Integration surface**: None. The product was absorbed into Cursor in 2025.
- **Headless invocation**: None.
- **Auth storage**: N/A.
- **Quota-exhausted signal**: N/A.
- **Platforms + install**: N/A.
- **ToS / automation risk**: N/A.
- **Gotchas**: Dead. Do not include.
- **Sources**: https://supermaven.com/ (HTTP 402)

## 32. Zed

- **Name / URL / repo**: Zed, https://zed.dev, https://github.com/zed-industries/zed
- **Kind**: IDE/editor, and the reference ACP client
- **Signup tier**: T0 for the editor. No account needed. AI needs either a key or an account.
- **Free quota**: Free Personal plan: **no Zed-hosted models and no edit predictions**. AI is
  bring-your-own-key or external agents. Pro is $10/month with $5 of tokens included and unlimited
  edit predictions. A 14-day Pro trial gives $5 of GPT-6 Luna usage and unlimited predictions. The
  Student plan gives $10/month of GPT Luna credits; applications are paused. Date checked:
  2026-12-12.
- **Free models**: None hosted. Free edit predictions can come from GitHub Copilot (if you have it),
  Codestral, Mercury, Ollama, or any OpenAI-compatible `/v1/completions` server.
- **Claude access**: None free. You can point Zed at Anthropic with your own key, or run Claude Agent
  as an external ACP agent (which uses your Claude subscription).
- **Integration surface**: GUI. It is the main ACP **client**: it spawns external agents such as
  Claude Agent, Codex, Copilot, Cursor, Gemini CLI, Qwen, Kiro, Antigravity, Qoder and Junie.
- **Headless invocation**: None. There is no `zed --prompt`.
- **Auth storage**: Provider keys in the system keychain; settings in `~/.config/zed/settings.json`.
  Agent servers are configured under `agent_servers` in that file.
- **Quota-exhausted signal**: GUI banners. Spend limits stop hosted usage.
- **Platforms + install**: macOS, Linux, Windows (preview). Download or build from source.
- **ToS / automation risk**: GPL-3.0 (or similar) for the editor. No service terms for free use.
- **Gotchas**:
  - The brief's assumption of free edit predictions is wrong. Zeta needs Pro.
  - Zed is a great *host* for freecode's ACP agents, not a free quota source.
- **Sources**: https://zed.dev/pricing, https://zed.dev/docs/account/plans-and-pricing,
  https://zed.dev/docs/ai/edit-prediction, https://zed.dev/docs/ai/quick-start

## 33. (Reference) The ACP client side of this lane

Two products in this lane are ACP clients, not servers: Zed and Devin Desktop. JetBrains is also an
ACP client via `~/.jetbrains/acp.json`, and VS Code needs the community ACP Client extension. A
load balancer should treat these as *hosts* it can plug into, not as targets. The server side, which
freecode can actually spawn, is Antigravity, Kiro, Qoder, Junie, Grok Build and CodeBuddy (paid).

---

## Summary table

| Tool | Tier | Free quota | Claude? | Drivable surface |
| --- | --- | --- | --- | --- |
| Google Antigravity | T1 | Weekly baseline, Gemini 4 Hydrogen, unlimited Tab | No (paid Pro only) | ACP `agy acp`, headless `agy -p --output-format stream-json` |
| Kiro | T1 | 50 credits/mo | Yes, Claude Sonnet 4.5 | ACP `kiro-cli acp`, headless JSONL |
| GitHub Copilot Free | T1 | ~2,000 completions/mo + AI credit allowance | Yes via auto only | Headless `copilot -p --output-format json` |
| JetBrains AI (IDE) | T1 | Paid; free AI via Junie Lite | No | GUI only (ACP client) |
| Junie / Junie Lite | T1 | Virtually unlimited GPT-6 Luna, no number | No | ACP `junie --acp true`, `junie "prompt"` |
| Cursor / Grok Build | T1 | Limited agent/chat, first-party models | No (Premium+) | ACP `grok agent stdio`, `grok -p` |
| Windsurf / Devin Desktop | T1 | Light agent quota + unlimited Tab | No | GUI only (ACP client) |
| Trae | T1 | Auto only, 5,000 completions/mo | Unverified | GUI only |
| Qoder | T1 | Basic models, limited messages, 14-day 300-credit trial | No | ACP `qoder --acp`, `qoder -p -o stream-json` |
| Qoder CN / Lingma | T1 | Free for individuals | No | GUI (CLI unverified) |
| CodeBuddy | T1 (region-gated) | 500 credits/mo, promo all-models | Unverified | GUI; CLI paid only |
| Baidu Comate | T1 (region-gated) | 5,000 signup credits + free Auto-Free 150k tok/h | No | GUI only |
| MarsCode | - | Retired into Trae | - | None |
| Augment Code | T2 | No free tier | Paid only | Headless `auggie --print --mode json` |
| Tabnine | - | Retired (redirects to Tricentis) | - | None |
| Codeium | - | Retired into Devin | - | None |
| Void | T0 | None hosted, BYOK | With your key | GUI only |
| PearAI | - | Domain dead | - | None |
| Firebase Studio | - | Signups closed 2026-06-22 | No | Browser only |
| Replit Agent | T3 | 3-day Core trial; Free Mode only for subscribers | No | GUI only |
| Bolt.new | T1 | 1M tokens/mo, 300K/day (~3 prompts) | Unverified | Browser only |
| Lovable | T1 | 5 build credits/day, 30/mo | Unverified | Browser, MCP server (no agent CLI) |
| v0 | T1 | 7 messages/day | No | Browser, paid API |
| Amazon Q Developer | T1 | 50 agentic requests/mo | Yes, latest Claude models | IDE + `q` CLI (no ACP) |
| Gemini Code Assist | - | Consumer tiers retired 2026-06-18 | - | None (migrate to Antigravity) |
| CodeGeeX | T1 (region-gated) | Free plugin | No | GUI only |
| Refact.ai | T2 | Cloud discontinued | With your key | Self-host only |
| Qodo | T3 | 14-day trial only | No | Review platform, not a coding agent |
| Blackbox AI | T2 | Enterprise only | Enterprise routing | API/CLI, enterprise |
| Continue | T0 | None hosted, BYOK | With your key | IDE + `cn` CLI |
| Supermaven | - | HTTP 402 at root | - | None |
| Zed | T0 | No hosted AI on Free; Pro $10 | With your key | GUI only (ACP client) |

## Leads not chased

- **Trae CLI / Trae Agent.** ByteDance publishes an open-source `trae-agent` research harness. I did
  not verify whether a product CLI ships in 2026, or whether Trae Auto can route to Claude.
- **CodeBuddy international model list.** `codebuddy.ai` hard-blocks the EU. The international build
  may still offer Claude, but I could not confirm it.
- **CodeBuddy CLI flags.** The CLI exists behind paid tiers. I did not fetch its headless syntax.
- **Qoder CN CLI and ACP.** The CN build may differ from the international Qoder CLI.
- **Kiro IDE-specific quota split.** The 50 credits appear shared with the CLI; I did not find a
  page that states the split explicitly.
- **Windsurf/Devin legacy Hobby credits.** Legacy plans still exist and may behave differently.
- **Cursor legacy Hobby plan.** Legacy Hobby, Start, Pro, Pro+ and Ultra plans keep old pools. Not
  documented in this file.
- **Codex IDE extension (OpenAI).** ChatGPT Free may include Codex usage. That belongs to lane 02,
  and I did not verify the IDE extension's free path.
- **Claude Code VS Code extension.** Requires a paid Claude plan, Bedrock or Vertex. Not free.
- **Amp VS Code extension.** Amp Free is lane 01. The extension surface was not verified here.
- **Cline / Roo Code / Kilo Code.** Lane 01 and lane 06. They are VS Code extensions with free
  model options, but out of scope for this lane.
- **MonkeyCode (LongCat), CodeArts Snap (Huawei), CodeFuse (Ant).** Chinese IDE plugins that may
  have free tiers. Not verified.
- **Onlook, Emergent, Orchids, Trickle, Databutton.** App-builder agents with free credits. Not
  verified.
- **Google AI Plus.** A cheaper Antigravity tier exists. The exact quota was not published.
- **Amazon Q free-tier API model versions.** The page says "latest Claude models" without versions.
- **ToS ban reports.** I found no documented bans for automated use in this lane. Qoder's trial
  suspension rule is the only explicit anti-multi-account statement I confirmed.
