# Lane 02: Vendor-backed terminal coding agents with free tiers

Researched 2026-12-12. Every claim below was fetched live today from an official source
(docs site, pricing page, GitHub README, npm registry, or `gh`). Where I could not verify,
the field says `UNVERIFIED`.

Method note: `websearch` returned HTTP 429 for the whole session, so I worked by direct
`fetch` against official docs. Several docs sites serve clean Markdown if you append `.md`
to the URL (antigravity.google, learn.chatgpt.com, kiro.dev, qoder.com docs, moonshotai
GitHub Pages, docs.trae.ai). I used that heavily.

---

## The headline: six of the lane's assumptions are now false

This matters more than any single tool. The free-tier map moved hard in 2026.

1. **Gemini CLI's free tier is gone.** Since 2026-06-18, free individual access and
   Google AI Pro/Ultra access moved to **Antigravity CLI** (`agy`). Gemini CLI is now
   positioned for Gemini Code Assist Standard/Enterprise licences only. The repo README
   says "No free tier or Google AI plans" in a warning box at the top.
2. **Qwen Code's free OAuth quota is gone.** The `/auth` menu no longer offers a free
   OAuth path. The options are Qwen Plus/Pro subscription, QwenCloud Token Plan or API
   key, Alibaba Cloud Coding Plan, Alibaba Cloud Token Plan, or a plain API key. The
   words "free" and "2000" do not appear on the authentication page any more.
3. **Codex CLI is not free.** The ChatGPT **Free** plan gets Codex in the **desktop app
   only**. Codex CLI, `codex exec`, the SDK and the IDE extension are listed as available
   on Plus and above, or with an API key.
4. **Claude Code is not free.** claude.com/pricing lists Claude Code as "No" on Free and
   "Yes" from Pro ($20/mo).
5. **Cursor CLI no longer exists under that name.** cursor.com now serves xAI/SpaceX
   branded docs. The page says "Cursor is now Grok Build." The CLI is `grok`, installed
   from `x.ai/cli`. There is a real free tier (limited agent requests).
6. **Several tools in the lane list are dead or deprecated.** iFlow CLI shut down on
   2026-04-17 and its last npm publish was 2026-04-25. Amazon Q Developer CLI is
   unmaintained and replaced by Kiro CLI. Kimi CLI (Python) is archived and replaced by
   Kimi Code CLI. Amp Free is "paused" and Sitegraph says they do not intend to bring it
   back. Atlassian Rovo Dev CLI has no live documentation page that I could find.

The practical consequence for freecode: the vendor-CLI lane is much thinner than the brief
assumed. The surviving free paths are Antigravity, Copilot Free, Kiro Free, Grok Build
Free, Factory Free (BYO), Warp Free, and a long tail of Chinese tools with trial quotas.
Anything that still claims "free Claude" from this lane is Kiro Free (50 credits/month,
Claude Sonnet 4.5) and Copilot Free (auto-selected models only).

---

## 1. Google Antigravity CLI (`agy`)

- **Name / URL / repo**: Google Antigravity CLI. https://antigravity.google/docs/cli ,
  install from `https://antigravity.google/cli/install.sh`. Closed source.
- **Kind**: CLI agent (also desktop app, IDE extensions, web, Python SDK).
- **Signup tier**: **T1**. Personal Google Account via browser OAuth, or `agy acp --login`
  for a device-code style terminal login that works over SSH. Google Workspace accounts
  get a "limited starter quota" only. No phone or card.
- **Free quota**: "A meaningful quota, refreshed weekly" plus "a weekly rate limit", on
  the Free and Google AI Plus plans. The docs deliberately do not publish a number, and
  say limits "correlate with the amount of work done by the agent". Two limit windows
  exist on paid tiers: a **five-hour** limit and a **weekly** limit, per model group.
  Free tier gets the weekly refresh. At the limit you must wait for the refresh, or pay.
  Verified 2026-12-12.
- **Free models**: **Gemini 4 Hydrogen** only (all thinking levels: low, medium, high,
  xhigh). Gemini 4 Neon, Gemini 4 Carbon, Orchestrator, Claude Sonnet 5.5 and Claude Opus
  5.5 are all marked ❌ for Free and Google AI Plus in the model table.
- **Claude access**: **None on Free.** Claude Sonnet 5.5 (thinking) and Claude Opus 5.5
  (thinking) are Google AI Pro (non-trial) and above only. This is the single biggest
  "free Claude" channel in the IDE world and it is paid.
- **Integration surface**: **ACP native**: `agy acp`. JSON-RPC over stdin/stdout, or
  `--port` in TCP mode. Supports `session/load`, `session/resume`, `session/list`,
  `session/fork`, `session/set_mode`, `session/set_model`, `session/set_config_option`.
  Also **headless JSON stream** and **headless text**.
- **Headless invocation**:
  ```
  agy -p "prompt" --output-format json
  agy -p "prompt" --output-format stream-json
  agy --input-format stream-json --output-format stream-json   # multi-turn on one process
  agy -p "prompt" --model gemini-4-hydrogen-medium --effort high --sandbox
  agy usage --json      # machine-readable quota, v1.5.22+
  agy models            # model slug list
  ```
- **Auth storage**: Cached credentials from the interactive login (OS keyring; the CLI
  troubleshooting page has a "keyring authentication" section). Settings at
  `~/.gemini/antigravity-cli/settings.json`. Hooks at `~/.gemini/config/hooks.json` and
  `.agents/hooks.json`. Logs at `~/.gemini/antigravity-cli/log/acp-*.log`. Alternative
  auth by `GEMINI_API_KEY` with `modelProvider: "gemini"`.
- **Quota-exhausted signal**: Documented headless contract is a JSON envelope with
  `status`: one of `SUCCESS`, `ERROR`, `CANCELED`, `INTERRUPTED`, `INVALID`, `WAITING`,
  `RUNNING`, plus an `error` string, and exit code 1 on failure. Aesthetically the quota
  error should arrive as `status: "ERROR"` with exit 1, but **the exact quota string is
  UNVERIFIED**: neither the headless page nor the troubleshooting page contains a quota
  example. Best programmatic detector: poll `agy usage --json` before dispatch and read
  the per-limit remaining percentage and reset time. Also watch for the unauthenticated
  case, which is documented: "a run that isn't already authenticated exits with an
  `authentication required` error instead of hanging".
- **Platforms + install**: macOS (13+, arm64 and x64), Windows, Linux, ChromeOS
  ("Googlebook"). `curl -fsSL https://antigravity.google/cli/install.sh | bash` puts the
  binary at `~/.local/bin/agy`. Windows PowerShell installer also exists.
- **ToS / automation risk**: **This is the most important ToS paragraph in the lane.**
  The FAQ says, verbatim: "Under our Terms of Service, you may not use Antigravity
  entitlements or credentials (such as OAuth tokens) directly inside third-party software,
  tools, or services outside the official Antigravity runtime. You also may not modify or
  bypass the Antigravity runtime, repurpose the Antigravity harness as a raw model proxy
  for an external agent loop or inference backend, or share, pool, or resell individual
  entitlements across multiple users." Then the permission: "Running the unmodified
  Antigravity harness through its supported interfaces is permitted, including wrapping it
  with a third-party UI (for example, via Agent Client Protocol), calling it as a tool or
  subagent from another harness, using the Antigravity CLI in headless mode, or
  configuring it through supported customization and extension mechanisms." A separate FAQ
  answer repeats the specific case: "running the unmodified Antigravity CLI in headless
  mode (`agy -p`) [...] including calling it as a tool or subagent from another harness
  [...] is permitted". Violations cause suspension of Antigravity access only, not the Google
  account.
- **Gotchas**:
  - `agy` is **not** a drop-in for `gemini`. Different flags, different model names,
    different config dir.
  - Headless mode **soft-denies** tools that need approval. The run still exits 0 and
    prints a notice to stderr. A naive supervisor reads success. Use `--sandbox`,
    `--dangerously-skip-permissions`, or pre-grant `permissions.allow` rules such as
    `command(git)` or `command(regex:npm run (build|lint|test))`.
  - Headless **does not silently downgrade** a model. An unknown `--model` exits 1 with
    `status: ERROR`, unlike the TUI. Good for failover honesty.
  - For multi-turn, use `--input-format stream-json`. Each prompt gets its own `result`
    event, and `num_turns`/`usage` are cumulative, not per turn.
  - Slash commands such as `/model` and `/usage` are answered by the CLI and break the
    JSON stream. Run them as separate `agy -p /usage` invocations.
  - Weekly quota is a bad fit for bursty fan-out. Plan for a daily slice of the weekly
    pool.
- **Sources**: https://antigravity.google/docs/plans , /docs/models , /docs/cli/headless ,
  /docs/cli/credits , /docs/cli/commands/usage , /docs/ide/extensions/acp , /docs/faq ,
  /docs/cli/troubleshooting , https://antigravity.google/docs/getting-started
  (all fetched as `.md` twins, 2026-12-12).

---

## 2. Gemini CLI (`gemini`)

- **Name / URL / repo**: Gemini CLI. https://github.com/google-gemini/gemini-cli ,
  https://geminicli.com . Apache-2.0. npm `@google/gemini-cli` at **0.73.0**.
- **Kind**: CLI agent.
- **Signup tier**: **T2 for a free individual.** Free individual use was retired. The
  README warning box: "**No free tier or Google AI plans:** Free individual access and
  Google AI Pro / Ultra (Google One) moved to Antigravity CLI on June 18, 2026". What
  remains: Gemini Code Assist Standard/Enterprise licences, Code Assist for GitHub on
  Google Cloud, a paid Gemini API key, or Vertex AI.
- **Free quota**: None for individuals. The legacy quota page still exists and still says
  1,000 requests/user/day for a Google account, 250/day for an unpaid API key, but it
  carries the banner "Unpaid tier and Google One users: Gemini CLI was replaced by
  Antigravity CLI on June 18th, 2026" and is last updated 2026-06-18. Treat the numbers as
  historical. The Gemini API free tier (250 req/day, Flash models only) is real but that
  belongs to lane 04, not to Gemini CLI's own entitlement.
- **Free models**: Historically "the Gemini model family as determined by Gemini CLI". Now
  only whatever your Code Assist licence or API key reaches. Not optimized for Gemini 4.
- **Claude access**: No.
- **Integration surface**: ACP (still present), headless JSON stream, headless text.
- **Headless invocation**:
  ```
  gemini -p "prompt" --output-format json
  gemini -p "prompt" --output-format stream-json
  gemini -m gemini-2.5-flash -p "..."
  gemini --acp          # current ACP flag; --experimental-acp in older builds
  ```
- **Auth storage**: `GEMINI_API_KEY`, or `GOOGLE_API_KEY` + `GOOGLE_GENAI_USE_VERTEXAI=true`
  for Vertex, or OAuth cached under `~/.gemini/` (`oauth_creds.json` in older builds,
  UNVERIFIED for 0.73).
- **Quota-exhausted signal**: The `/stats model` command reports usage and limits. Error
  text from the Code Assist quota API is **UNVERIFIED**. Lane 09 owns this.
- **Platforms + install**: macOS, Linux, Windows. `npm i -g @google/gemini-cli`,
  `brew install gemini-cli`, `npx @google/gemini-cli`, MacPorts, conda, or an install
  script.
- **ToS / automation risk**: Low for supported interfaces. But note the README's own
  warning: "Don't use Gemini CLI to benchmark Gemini models".
- **Gotchas**: Keep it in the table only for enterprise users and for people holding a
  paid key. For a free-tier load balancer it is dead weight. Do not ship it as the default
  Google path. The right default is `agy`.
- **Sources**: https://raw.githubusercontent.com/google-gemini/gemini-cli/main/README.md ,
  https://geminicli.com/docs/resources/quota-and-pricing , `npm view` (2026-12-12).

---

## 3. Qwen Code (`qwen`)

- **Name / URL / repo**: Qwen Code. https://github.com/QwenLM/qwen-code ,
  https://qwenlm.github.io/qwen-code-docs . Apache-2.0. npm `@qwen-code/qwen-code` at
  **0.29.10**, with a 1.0 preview branch (`v1.0.0-preview`) that merges Qoder's harness
  into Qwen Code.
- **Kind**: CLI agent (plus desktop app, web UI, IDE plugins, IM channels, SDKs).
- **Signup tier**: **T2**. There is no free path any more. The `/auth` menu offers:
  (1) Qwen Account with Subscription (Qwen OAuth, needs Qwen Plus or Pro on chat.qwen.ai),
  (2) QwenCloud Token Plan or Standard API key, (3) Alibaba Cloud Coding Plan,
  (4) Alibaba Cloud Token Plan, (5) any API key. First-party Qwen OAuth without a paid
  subscription is not offered.
- **Free quota**: **No free tier documented.** The old "2,000 requests/day via Qwen OAuth"
  is gone from the docs; the authentication page contains exactly one occurrence of the
  word "free" and it is unrelated ("feel free to skip ahead"). Any residual grant is
  UNVERIFIED. Verified 2026-12-12.
- **Free models**: None on a free tier. On paid plans, Qwen3-Coder family models and
  whatever the configured provider serves.
- **Claude access**: No, except by configuring an Anthropic provider with your own Anthropic
  key (it supports OpenAI, Anthropic, Gemini and Qwen protocols).
- **Integration surface**: ACP via `qwen --acp` (historical flag) and via the `qwen serve`
  daemon (HTTP + SSE, described as ACP, experimental). Headless text and JSON. The docs
  also advertise `acpx` (openclaw/acpx) as the way to let other agents delegate to Qwen
  Code over ACP.
- **Headless invocation**: `qwen -p "prompt"`, plus `--output-format` (text, json,
  stream-json) as documented in the Headless Mode page. Exact current flag spelling for
  the JSON mode is UNVERIFIED in 0.29.10; the docs page exists at
  /en/users/features/headless.
- **Auth storage**: `~/.qwen/settings.json` for `modelProviders`. The old `qwen auth` CLI
  command was **removed**. Env vars per provider.
- **Quota-exhausted signal**: UNVERIFIED. Alibaba returns provider-specific errors. Lane
  09 owns it.
- **Platforms + install**: Linux, macOS, Windows. Install script
  (`install-qwen-standalone.sh` / `.ps1`), `npm i -g @qwen-code/qwen-code@latest`
  (Node 22+), `brew install qwen-code`.
- **ToS / automation risk**: Standard cloud ToS. No documented ban for automation.
- **Gotchas**: Qwen Code is now really two products. The 1.0 preview is the Qoder harness
  open-sourced. If freecode targets Qwen at all, target the preview's `qwen serve` daemon
  rather than the legacy CLI. Also note that Qwen Code remains one of the best *open
  harnesses* (lane 06), separate from its dead free tier.
- **Sources**: https://raw.githubusercontent.com/QwenLM/qwen-code/main/README.md ,
  https://qwenlm.github.io/qwen-code-docs/en/users/configuration/auth/ , `npm view`
  (2026-12-12).

---

## 4. GitHub Copilot CLI (`copilot`)

- **Name / URL / repo**: GitHub Copilot CLI. https://github.com/github/copilot-cli ,
  docs at https://docs.github.com/copilot/concepts/agents/about-copilot-cli . Closed
  source. npm `@github/copilot` at **1.0.125**.
- **Kind**: CLI agent (also a headless server and an SDK host).
- **Signup tier**: **T1**. GitHub account with Copilot Free, which needs only an email.
  Also PAT auth with the "Copilot Requests" permission. No card for Free.
- **Free quota**: Copilot Free includes "An allowance of GitHub AI Credits" plus 2,000 code
  completions per month. GitHub **does not publish the Free AI-credit number** in the
  plans table; it only publishes paid amounts (Pro 1,000 base + 500 flex = 1,500; Pro+
  3,900 + 3,100 = 7,000; Max 10,000 + 10,000 = 20,000). Reset is 00:00:00 UTC on the first
  of the month, and credits do not carry over. The legacy "50 premium requests/month" model
  is superseded by AI credits; do not hard-code 50. Verified 2026-12-12 (numbers for Free
  = UNVERIFIED by design).
- **Free models**: **Auto model selection only.** The plans table says "Models: Auto model
  selection only" for Free and Student, and the billing doc says Free and Student "have an
  allowance of AI credits and access to models through auto model selection only". Paid
  users can pin `claude-sonnet-4.5` (the documented default for the CLI), `claude-haiku-4.5`,
  `gpt-5.3-codex`, `gpt-6-astra`, and others.
- **Claude access**: **Indirect on Free.** You cannot pin a Claude model on Copilot Free,
  but Auto may route to a Claude model. Paid plans give direct Claude Sonnet 4.5 / Haiku
  4.5 access. So Copilot Free is a "maybe Claude" channel, not a "guaranteed Claude"
  channel.
- **Integration surface**: **ACP native**: `copilot --acp` (public preview), with `--stdio`
  (default) or `--port N` for TCP. Also **headless JSONL**: `-p --output-format json`.
  Also a container image `ghcr.io/github/copilot-cli` that runs as a headless server for
  SDK clients.
- **Headless invocation**:
  ```
  copilot -p "prompt" --output-format json --allow-all-tools
  copilot -p "prompt" -s --model gpt-5.3-codex          # -s = silent, response only
  copilot --acp --stdio
  copilot --acp --port 3000 --effort=max --available-tools="bash,view"
  copilot workflow run NAME --args @in.json --output-format json
  ```
- **Auth storage**: `~/.copilot/` (`COPILOT_HOME`), settings at
  `~/.copilot/settings.json`, LSP at `~/.copilot/lsp-config.json`. Token precedence:
  `COPILOT_GITHUB_TOKEN` > `GH_TOKEN` > `GITHUB_TOKEN`. Host override `COPILOT_GH_HOST` /
  `GH_HOST`.
- **Quota-exhausted signal**: Documented exit codes for prompt mode: nonzero on
  interruption or on a completely empty final response; **130** for Ctrl+C, **143** for
  SIGTERM, including during startup. With `--output-format json`, prompt mode emits a final
  result record with an exit status even when a run fails early, plus session start,
  resume and model-change events. Workflow runs have their own table (0 success, 1 did not
  complete, 2 workflow not found or bad args, 130 interrupted). The **exact AI-credit
  exhaustion string is UNVERIFIED**; the changelog mentions "Report WebSocket quota and
  spending limit errors without retrying them as server failures" and "Quota display
  correctly shows remaining usage for Free users". `/usage` shows session and weekly
  progress bars.
- **Platforms + install**: Linux, macOS, Windows (PowerShell 6+).
  `curl -fsSL https://gh.io/copilot-install | bash`,
  `brew install copilot-cli`, `winget install GitHub.Copilot`,
  `npm i -g @github/copilot`. `PREFIX` and `VERSION` env vars customise the script install.
- **ToS / automation risk**: Automation is explicitly supported and documented. Use of a
  PAT for `Copilot Requests` is sanctioned. What is not allowed is seat sharing and
  multi-account rotation; GitHub's acceptable-use policy applies. No documented bans for
  single-account CI use.
- **Gotchas**:
  - Free users **must not pass `--model`**. Pin a model and the request fails or is
    rejected. Detect the plan first (`/usage`, or the plan in the token) and only pin on
    paid plans.
  - `--acp` mode accepts **no per-session tool or effort settings**. The launcher fixes
    them: `--available-tools`, `--excluded-tools`, `--effort`. ACP `session/new` carries
    only cwd and MCP servers.
  - stdio mode reserves stdout for NDJSON. Never let logs leak onto stdout.
  - `--assisted-approval` is the middle ground between "deny everything" and
    `--allow-all-tools` for unattended runs. It overrides `--allow-all-tools` when it
    turns on.
  - Project extensions only load in `-p` mode for trusted folders or with
    `GITHUB_COPILOT_PROMPT_MODE_EXTENSIONS=true`.
  - `copilot` is now a full harness with modules (workflows, fleet mode, chronicle,
    delegates). Budget for a large binary and frequent updates; use `--no-auto-update` +
    `COPILOT_AUTO_UPDATE=false` in CI.
- **Sources**: https://raw.githubusercontent.com/github/copilot-cli/main/README.md ,
  /main/changelog.md ,
  https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-programmatic-reference ,
  .../acp-server ,
  https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing ,
  https://docs.github.com/en/copilot/get-started/plans (2026-12-12).

---

## 5. OpenAI Codex CLI (`codex`)

- **Name / URL / repo**: OpenAI Codex CLI. https://github.com/openai/codex ,
  https://developers.openai.com/codex . Apache-2.0. npm `@openai/codex` at **0.177.3**.
- **Kind**: CLI agent (plus IDE extension, desktop app, cloud agent, SDK).
- **Signup tier**: **T2 for the CLI**. ChatGPT account required. Codex **is** included on
  Free and Go, but only in the **desktop app**: the Free pricing card reads "GPT-6 Luna at
  Standard speed in the desktop app, subject to rollout" and Go is identical. The plan
  feature matrix marks "Codex CLI" and "Codex SDK, `codex exec`, and scriptable workflows"
  as available on Plus, Pro, Business, Enterprise, and API key, and **omits Free and Go
  entirely**. Plus is $20/month. A free API-key path does not exist.
- **Free quota**: On the desktop app with a Free account, usage draws from the shared
  ChatGPT allowance, which is expressed as 5-hour and weekly limits. No absolute number is
  published. On the CLI, zero without Plus or an API key. Verified 2026-12-12.
- **Free models**: Desktop app on Free: GPT-6 Luna at Standard speed. CLI on Plus:
  GPT-6.3 Astra, GPT-6.2 Sol, GPT-6 Luna, GPT-6.1 Terra, and codex variants.
- **Claude access**: No.
- **Integration surface**: Headless JSONL via `codex exec --json`. **App server** protocol
  (`codex app-server`) is the embedding surface. The old **Codex MCP server was removed**
  and the docs now point to the app server. ACP is **not native**; use the `codex-acp`
  adapter (Zed) if you need ACP.
- **Headless invocation**:
  ```
  codex exec "prompt"
  codex exec --json "prompt"                    # JSONL: thread.started, turn.started,
                                                # item.*, turn.completed, turn.failed, error
  codex exec --json --sandbox workspace-write "prompt"
  codex exec --ephemeral --json -o out.json "prompt"
  codex exec "prompt" --output-schema ./schema.json -o out.json
  codex app-server                              # embedding protocol
  ```
- **Auth storage**: `~/.codex/` (`CODEX_HOME`), `auth.json` for the ChatGPT OAuth token,
  `config.toml` for model and provider settings.
- **Quota-exhausted signal**: JSONL event types include `turn.failed` and `error`, plus
  `{"type":"turn.completed","usage":{...}}`. `codex exec` writes progress to **stderr** and
  only the final agent message to stdout, so a supervisor must read stderr or use `--json`.
  `/status` inside an interactive session shows allowance and reset time. The exact limit
  string is UNVERIFIED. Note the documented blow-up: if a `required = true` MCP server
  fails to init, `codex exec` exits with an error instead of continuing.
- **Platforms + install**: macOS (arm64, x64), Linux (musl x64 and arm64), Windows.
  `curl -fsSL https://chatgpt.com/codex/install.sh | sh`,
  `powershell -c "irm https://chatgpt.com/codex/install.ps1 | iex"`,
  `npm i -g @openai/codex`, `brew install --cask codex`, or release tarballs.
- **ToS / automation risk**: Low. Automation is a documented first-class use. Do not
  share a ChatGPT account across people.
- **Gotchas**:
  - `--full-auto` was **removed**. Replace with `--sandbox workspace-write` or
    `--approve-for-me`.
  - `codex exec` is read-only by default. Add `--sandbox workspace-write` to let it edit.
  - Project config and project MCP servers only load for trusted projects. Pass `--trust`.
  - Unauthenticated headless runs are a common failure. `codex exec` reuses saved auth, so
    a missing `auth.json` fails at the first call.
  - `codex exec` has no ACP. Wrap it, or use `codex-acp`.
- **Sources**: https://raw.githubusercontent.com/openai/codex/main/README.md ,
  https://learn.chatgpt.com/docs/non-interactive-mode.md ,
  https://learn.chatgpt.com/docs/pricing.md ,
  https://learn.chatgpt.com/docs/mcp-server.md ,
  https://help.openai.com/en/articles/11369540-codex-in-chatgpt (2026-12-12).

---

## 6. Claude Code (`claude`)

- **Name / URL / repo**: Anthropic Claude Code. https://claude.com/product/claude-code ,
  docs https://docs.claude.com/en/docs/claude-code . Closed source. npm
  `@anthropic-ai/claude-code` at **2.1.346**.
- **Kind**: CLI agent (plus IDE extensions, web, desktop).
- **Signup tier**: **T3 for a direct free path: there is none.** claude.com/pricing lists
  "Claude Code: No" on Free and "Yes" on Pro ($20/mo, $17/mo annual), Max ($100), Ultra
  ($200). Claude Code on Free does not exist in any form.
- **Free quota**: Zero on Free. Pro gives a 5-hour and weekly usage pool shared with chat.
- **Free models**: None.
- **Claude access**: It is the Claude client. Free access to *Claude the model* through
  Claude Code only happens through third-party routes: Anthropic-compatible endpoints and
  OAuth-to-API proxies. That is lane 05's job (Z.ai, Kimi, MiniMax, DeepSeek, Qwen
  Anthropic endpoints, claude-code-router, CLIProxyAPI, y-router). I list it here only to
  close the question.
- **Integration surface**: ACP via the `claude-code-acp` adapter (Zed). Headless JSON
  stream natively (`-p --output-format stream-json`). The Claude Agent SDK is the
  programmatic surface.
- **Headless invocation**: `claude -p "prompt" --output-format stream-json --verbose`,
  `--permission-mode`, `--allowedTools`, `--resume <id>`.
- **Auth storage**: `~/.claude.json`, `~/.claude/`, macOS Keychain for OAuth. API key via
  `ANTHROPIC_API_KEY`. `ANTHROPIC_BASE_URL` redirects to a compatible endpoint, which is
  the whole basis of lane 05.
- **Quota-exhausted signal**: Anthropic-compatible 429 with `anthropic-ratelimit-*`
  headers; CLI prints a usage-limit message and suggests a reset time. Exact strings are
  lane 09's.
- **Platforms + install**: macOS, Linux, Windows (WSL or native). `npm i -g
  @anthropic-ai/claude-code`, or the native installer `curl -fsSL https://claude.ai/install.sh
  | bash`.
- **ToS / automation risk**: High for the proxy route. Anthropic's commercial terms forbid
  using a consumer subscription's OAuth token outside the official clients, and this is the
  specific reason some proxy projects keep getting shut down. Direct subprocess use of
  `claude` with your own account is fine.
- **Gotchas**: For freecode, Claude Code is a *consumer* of free Claude endpoints, not a
  source of them. Treat it as a target harness, and let lane 05 supply the endpoint.
- **Sources**: https://claude.com/pricing (2026-12-12), `npm view`.

---

## 7. Grok Build CLI (`grok`, formerly Cursor CLI / `cursor-agent`)

- **Name / URL / repo**: Grok Build (xAI), formerly Cursor. CLI docs
  https://cursor.com/docs/cli/overview and https://x.ai/cli . Closed source. The product
  page states plainly: **"Cursor is now Grok Build."** The docs domain now serves
  "SpaceXSI Docs" branding. Binary name `grok`, version banner 1.0.77 stable.
- **Kind**: CLI agent (plus IDE/Agents Window, cloud agents, Slack, PR review).
- **Signup tier**: **T1**. xAI / X account. Browser OAuth on first launch, `grok login
  --device-auth` for SSH and remote hosts, `XAI_API_KEY` for CI.
- **Free quota**: The Free plan ($0) includes "Limited AI usage", "Limited Chat requests"
  and "**Limited Grok Build agent requests**". Paid Plus is $8/month (Grok, Grok Build,
  Grok API, X Premium). The docs describe a **weekly** usage pool for paid plans, shared
  across Grok chat, the editor Agent, the TUI, cloud agents and the apps. No absolute
  number for Free. Verified 2026-12-12.
- **Free models**: Free tier is described as "Agent and Chat with limited usage" with **no
  model pinning detail and no third-party models**. Plus and above get Grok 4.7, Grok 4.6,
  Grok 4.5 and Composer 2.5 at fixed settings (Fast off, effort medium, Grok 4.7 at 256k
  context). Premium and above add Anthropic, Google and other third-party models at API
  list price from prepaid credit.
- **Claude access**: **No on Free.** Third-party models (which include Anthropic's) are
  Premium-and-above only, paid at API list price. So Grok Build can reach Claude, but never
  for free.
- **Integration surface**: **ACP native**: `grok agent stdio`, JSON-RPC over stdin/stdout.
  **Headless JSON**: `-p` with `--output-format plain|json|streaming-json`. `session/prompt`
  returns completion metadata while assistant text arrives as `session/update` chunks.
- **Headless invocation**:
  ```
  grok -p "prompt"
  grok -p "prompt" --output-format json
  grok -p "prompt" --output-format streaming-json
  grok -p "prompt" -m grok-4.7 --always-approve --no-alt-screen
  grok -p "prompt" --no-auto-update
  grok agent stdio            # ACP
  grok -c / -r <session-id> / -s <uuid>
  ```
- **Auth storage**: `~/.grok/config.toml` (note the docs render it as `~/.grok/config.toml`),
  OAuth profile from `auth.x.ai`, optional `XAI_API_KEY`. Inference goes through
  `cli-chat-proxy.grok.com`; direct API path uses `api.x.ai`.
- **Quota-exhausted signal**: UNVERIFIED. The docs document a usage panel and weekly reset,
  not an error string. `--output-format json` gives one JSON object at the end, which is
  the cleanest place to look.
- **Platforms + install**: macOS, Linux, WSL, Windows (PowerShell).
  `curl -fsSL https://x.ai/cli/unified/install.sh | bash` or
  `irm https://x.ai/cli/unified/install.ps1 | iex`. Fallback CDN:
  `storage.googleapis.com/grok-build-public-artifacts/cli/unified/install.sh`.
  `grok update` for upgrades.
- **ToS / automation risk**: Automation is documented and expected. Rate limits are
  enforced per account, and the Free tier is explicitly labelled limited. Multi-account
  rotation is a ToS risk (no published ban evidence found).
- **Gotchas**:
  - **This is not the old `cursor-agent`.** The npm package named `cursor-agent` is a dead
    2025 stub (latest 1.0.3, published 2025-01-10). Do not install it.
  - Legacy Cursor plans (Pro, Pro+, Ultra, Teams Standard/Premium) still exist and behave
    differently: two monthly pools, on-demand usage. New signups get "The X Subscription".
  - `--no-auto-update` matters in CI. Without it the CLI can background-download a newer
    build and then run it instead of the pinned version.
  - `--no-alt-screen` is required for sane log capture. Otherwise the TUI takes over the
    screen buffer.
  - Third-party models are billed from prepaid credit at list price. Never route a Claude
    task here expecting free.
- **Sources**: https://cursor.com/docs/cli/overview , https://cursor.com/docs/cli/headless ,
  https://cursor.com/docs/account/pricing , https://x.ai/pricing , https://x.ai/cli ,
  https://cursor.com/docs/cli/reference/authentication (2026-12-12).

---

## 8. Kiro CLI (`kiro-cli`)

- **Name / URL / repo**: Kiro CLI (AWS). https://kiro.dev/cli/ , docs
  https://kiro.dev/docs/cli/ . Closed source. It replaces Amazon Q Developer CLI.
- **Kind**: CLI agent (plus IDE, web, cloud sessions, "Crew").
- **Signup tier**: **T1**. AWS Builder ID, GitHub, Google or organisation SSO. No card for
  Free. API keys (`KIRO_API_KEY`) exist only for paid subscribers.
- **Free quota**: **50 credits per month, perpetual.** The pricing FAQ: "New users can
  start with the perpetual Kiro Free tier, which includes 50 credits per month. The Free
  Tier includes access to open weight models and Claude Sonnet 4.5, with limits." Credits
  reset monthly; add-on credits are $0.04 each on paid plans. Verified 2026-12-12.
- **Free models** (from the model table, Free column ✓):
  Claude Sonnet 4.5 (1.3x), Claude Sonnet 4.0 (1.3x), **Auto** (1.0x), DeepSeek 3.2
  (0.25x), MiniMax M2.5 (0.25x), MiniMax M2.1 (0.15x), GLM-5 (0.5x), Qwen3 Coder Next
  (0.05x).
- **Claude access**: **Yes, and this is the best documented free Claude channel in the
  lane.** Claude Sonnet 4.5 at a 1.3x credit multiplier on a 50-credit monthly allowance.
  In practice roughly 38 Sonnet-weighted units, less for long contexts. Claude Opus, Fable,
  Haiku 5.5, GPT-5.6 and Grok 4.7 are paid-tier only.
- **Integration surface**: **ACP native**: `kiro-cli acp`, JSON-RPC 2.0 over stdio, with
  `--agent` and `--agent-engine v1|v2|v3`. **Headless** via `chat --no-interactive`.
- **Headless invocation**:
  ```
  kiro-cli chat --no-interactive "prompt"
  printf '%s\n' "prompt" | kiro-cli chat --no-interactive
  kiro-cli chat --no-interactive --trust-all-tools "prompt"
  kiro-cli chat --no-interactive --v3 --trust-tools bash,read "prompt"
  kiro-cli chat --no-interactive --require-mcp-startup "prompt"
  kiro-cli acp --agent my-agent
  ```
- **Auth storage**: Stored login from `kiro-cli login`, plus `KIRO_API_KEY` for paid plans.
  A stored login **takes precedence** over `KIRO_API_KEY`; run `kiro-cli logout` to force
  API-key use. Exact on-disk path is UNVERIFIED (likely under `~/.kiro`).
- **Quota-exhausted signal**: Documented exit code table: **0** success, **1** general
  failure (auth error, invalid args, operation failed), **3** required MCP startup failure,
  **4** requested agent or mode unavailable. Quota exhaustion is almost certainly 1 with a
  message, but the exact string is UNVERIFIED. The docs also print e.g.
  `mode "<mode>" is not offered by this session, stopping (exit 4)`.
- **Platforms + install**: macOS, Linux, Windows.
  `curl -fsSL https://cli.kiro.dev/install | bash`. Also a desktop DMG and apt/yum paths
  for the IDE.
- **ToS / automation risk**: Low. Headless CI use is a documented, first-class feature with
  its own page. Admin governance (model access, MCP restrictions, web fetch permissions)
  applies to headless runs too.
- **Gotchas**:
  - Kiro CLI 3.x defaults to the **V3 harness**, the same as the IDE. A local headless run
    that names no harness runs **V2**. This causes real behaviour drift. Always pass
    `--v3` or `--v2` explicitly.
  - `--trust-tools` in 3.3.0+ accepts V2 tool names, V3 tool names, `@server`,
    `@server/tool`, `@builtin`, and `*` / `?` patterns. Tool names differ between engines.
  - 50 credits is tiny. Budget the cheap models (Qwen3 Coder Next at 0.05x, MiniMax M2.1 at
    0.15x) for bulk work and spend Sonnet only on hard reasoning.
  - It is the direct successor to Amazon Q CLI, so any Q-era guide you find is stale.
- **Sources**: https://kiro.dev/pricing/ , https://kiro.dev/docs/models/ ,
  https://kiro.dev/docs/cli/ , https://kiro.dev/docs/cli/headless/ ,
  https://kiro.dev/docs/cli/acp/ , https://kiro.dev/docs/reference/exit-codes/ ,
  https://kiro.dev/cli/ (2026-12-12).

---

## 9. Amazon Q Developer CLI (`q`)

- **Name / URL / repo**: Amazon Q Developer CLI. https://github.com/aws/amazon-q-developer-cli .
  MIT/Apache-2.0 dual licence.
- **Kind**: CLI agent.
- **Signup tier**: **T1** historically (AWS Builder ID free tier). Now **deprecated**.
- **Free quota**: The old Q Developer free tier was 50 agentic requests/month for
  individuals. **Do not rely on it.** The README banner says: "This open source project is
  no longer being actively maintained and will only receive critical security fixes.
  Amazon Q Developer CLI is now available as Kiro CLI, a closed-source product." Verified
  2026-12-12.
- **Free models**: Historically Claude Sonnet (via Bedrock) and Q Developer models. Current
  availability is UNVERIFIED.
- **Claude access**: Historically yes, through Bedrock. Now superseded by Kiro.
- **Integration surface**: PTY/TUI only in practice. It has `q chat` with some
  non-interactive flags but no ACP.
- **Headless invocation**: `q chat --no-interactive "prompt"` in older builds (UNVERIFIED
  for the current build).
- **Auth storage**: `q login`, credentials under `~/.local/share/amazon-q/` (UNVERIFIED).
- **Quota-exhausted signal**: UNVERIFIED.
- **Platforms + install**: macOS (DMG, `brew install --cask amazon-q`), Linux
  (Ubuntu/Debian packages, AppImage), Windows.
- **ToS / automation risk**: Standard AWS terms. The bigger risk is abandonment.
- **Gotchas**: **Do not build on this.** Route Amazon-shaped demand to Kiro CLI. Keep the
  entry only so the team does not re-add it by mistake.
- **Sources**: https://raw.githubusercontent.com/aws/amazon-q-developer-cli/main/README.md
  (2026-12-12).

---

## 10. Mistral Vibe CLI (`vibe`)

- **Name / URL / repo**: Mistral Vibe. https://github.com/mistralai/mistral-vibe ,
  docs https://docs.mistral.ai/vibe/code/overview . Apache-2.0. PyPI `mistral-vibe`.
- **Kind**: CLI agent.
- **Signup tier**: **T1**. Mistral account (email OAuth) or a Mistral API key. The free
  route is a Mistral La Plateforme free-tier API key; that quota belongs to lane 04.
- **Free quota**: Not published by Vibe itself. Vibe spends Mistral API quota, so the
  limit is the La Plateforme plan limit (lane 04). Vibe does expose a hard budget knob of
  its own: `--max-price DOLLARS`. Verified 2026-12-12 that the flag exists; the free
  request numbers are UNVERIFIED here.
- **Free models**: Whatever your Mistral plan serves (Devstral family, Mistral Large,
  Medium). Vibe's model aliases are in `config.toml`.
- **Claude access**: No. Anthropic is not a Vibe provider.
- **Integration surface**: **ACP native**, documented in the repo at `docs/acp-setup.md`
  ("Setup instructions for using Mistral Vibe with various editors and IDEs that support the
  Agent Client Protocol"). **Headless** via `--prompt` with documented exit codes.
- **Headless invocation**:
  ```
  vibe --prompt "prompt"
  vibe --prompt "prompt" --auto-approve          # or --yolo
  vibe --prompt "prompt" --max-turns 5 --max-price 0
  vibe --prompt "prompt" --agent tester --enabled-tools bash
  vibe --prompt "prompt" --model <alias> --session-id <uuid>
  ```
- **Auth storage**: `~/.vibe/` (`config.toml`, `agents/*.toml`). API key via config or
  provider env. `enable_telemetry = false` disables telemetry and crash reporting.
- **Quota-exhausted signal**: `--max-price` stops the run with outcome `price_limit`;
  `--max-tokens` stops with `token_limit`. That gives freecode a free, deterministic
  local budget guard, which is rare and useful. Provider 429 text is UNVERIFIED.
- **Platforms + install**: macOS, Linux, Windows. `curl -LsSf https://mistral.ai/vibe/install.sh
  | bash`, or `uv tool install --python 3.14 mistral-vibe`. Needs a GIL-enabled Python 3.12+.
- **ToS / automation risk**: Low. Automation is documented.
- **Gotchas**:
  - The Python version constraint is annoying: use `--python 3.14` (not 3.15, not
    free-threaded). `uv python install cpython-3.14` and `cpython-3.14+gil` are the
    documented workarounds.
  - `--max-price 0` runs only models priced at zero. That is an elegant way to enforce
    "free only" at the harness level.
  - Commands run by the agent see `VIBE_SESSION=1`, so test scripts can detect them.
  - No PRs accepted upstream. Bug reports only.
- **Sources**: https://raw.githubusercontent.com/mistralai/mistral-vibe/main/README.md ,
  /main/docs/README.md , /main/docs/programmatic-mode.md (2026-12-12).

---

## 11. Kimi Code CLI (`kimi`)

- **Name / URL / repo**: Kimi Code CLI (Moonshot AI). https://github.com/MoonshotAI/kimi-code ,
  docs https://moonshotai.github.io/kimi-code/en/ . MIT. npm `@moonshot-ai/kimi-code` at
  **2.10.0** (2.11.0 canary on 2026-12-11).
- **Kind**: CLI agent (plus VS Code extension, JetBrains via ACP, browser, remote control).
- **Signup tier**: **T1**. `/login` offers **Kimi Code OAuth** (device-code flow: open a
  link on any device and enter the code) or a Kimi Platform API key. Phone number not
  required. Note: a **Kimi Code subscription is the paid product**; the API is pure
  pay-per-token ("按量计费", explicitly "no subscription"). Whether the OAuth path carries
  a free allowance is **UNVERIFIED**; I found no free-tier numbers in the docs or in the
  API pricing page.
- **Free quota**: UNVERIFIED. Kimi Platform API is pay-per-token with 1M-token context on
  K3 and 262K on K2. K2 models are being retired: no new signups from 2026-10-31 and all
  K2 models go offline at the end of December 2026.
- **Free models**: On a paid Kimi Code plan, Kimi K3.1 Pro, K3, K2.5-class models. Free
  tier: unknown.
- **Claude access**: No. But Kimi Code CLI can be configured with an `anthropic` provider
  type and your own Anthropic key, and Kimi's own Anthropic-compatible endpoint is a lane
  05 item.
- **Integration surface**: **ACP native**: `kimi acp`, JSON-RPC over stdin/stdout, declared
  capabilities include `loadSession`, `session/list`, `session/resume`, image prompts,
  embedded context. It even sends `session/update` for turns the agent starts on its own
  (background task completion, hooks, scheduled tasks). Headless via `-p`.
- **Headless invocation**:
  ```
  kimi -p "prompt"
  kimi -p "prompt" --output-format stream-json
  kimi -p "prompt" --auto          # never ask
  kimi --plan -p "prompt"          # rejected: -p cannot combine with --plan
  kimi acp
  ```
- **Auth storage**: `~/.kimi-code/` (`config.toml`, `logs/`). `KIMI_SHELL_PATH` for Windows
  Git Bash. Credentials from the OAuth device flow or an API key in `config.toml`.
- **Quota-exhausted signal**: UNVERIFIED. ACP-specific signal that **is** documented: a new
  prompt during an active turn returns `turn.agent_busy`. `kimi acp` exits 128+signal on
  SIGINT/SIGTERM/SIGHUP (e.g. 143 for SIGTERM) within 8 seconds.
- **Platforms + install**: macOS, Linux, Windows (needs Git for Windows).
  `curl -fsSL https://code.kimi.com/kimi-code/install.sh | bash`,
  `irm https://code.kimi.com/kimi-code/install.ps1 | iex`, `brew install kimi-code`,
  `npm i -g @moonshot-ai/kimi-code`. Single binary, no Node needed with the script.
- **ToS / automation risk**: Standard. Automation is supported by design (ACP, headless,
  hooks). No ban evidence.
- **Gotchas**:
  - **Kimi CLI (Python, `MoonshotAI/kimi-cli`) is archived and will stop working.** Migrate
    to Kimi Code CLI. Do not install `kimi-cli` or the PyPI `kimi-code` alias (that alias is
    the old package, not the new CLI).
  - Startup is claimed to be milliseconds and the binary is TypeScript compiled to a single
    executable. Good for high spawn counts.
  - `-p` implies auto permission mode and cannot be combined with `--yolo`, `--auto` or
    `--plan`.
  - The TUI is built on `pi-tui`.
- **Sources**: https://raw.githubusercontent.com/MoonshotAI/kimi-code/main/README.md ,
  /MoonshotAI/kimi-cli/main/README.md , https://moonshotai.github.io/kimi-code/en/reference/kimi-command.md ,
  .../reference/kimi-acp.md , .../configuration/providers.md ,
  .../guides/getting-started.md , https://platform.kimi.com/docs/pricing , `npm view`
  (2026-12-12).

---

## 12. iFlow CLI (`iflow`), dead

- **Name / URL / repo**: iFlow CLI. https://github.com/iflow-ai/iflow-cli . npm
  `@iflow-ai/iflow-cli`.
- **Kind**: CLI agent (Gemini-CLI-shaped fork).
- **Signup tier**: Was T1 (iFlow account, free models).
- **Free quota**: Was "free AI models" including Kimi K2, Qwen3 Coder and DeepSeek v3
  through the iFlow open platform. **Service shut down 2026-04-17 (UTC+8).** The README
  banner: "**iFlow CLI will be shutting down on April 17, 2026 (UTC+8).**" Last npm publish
  was **0.5.19 on 2026-04-25**. Verified 2026-12-12.
- **Free models**: N/A.
- **Claude access**: Was none.
- **Integration surface**: Was ACP-capable, headless `iflow -p`, `--output-format`.
- **Headless invocation**: N/A.
- **Auth storage**: Was `~/.iflow/`.
- **Quota-exhausted signal**: N/A.
- **Platforms + install**: N/A. `npm i -g @iflow-ai/iflow-cli` still resolves but the
  backend is gone.
- **ToS / automation risk**: N/A.
- **Gotchas**: Remove it from any candidate list and from any "works today" test suite. If
  a build of freecode still probes `iflow`, it will hang or fail.
- **Sources**: https://raw.githubusercontent.com/iflow-ai/iflow-cli/main/README.md ,
  `npm view @iflow-ai/iflow-cli time` (2026-12-12).

---

## 13. Factory Droid CLI (`droid`)

- **Name / URL / repo**: Factory Droid. https://factory.ai , docs https://docs.factory.ai/cli .
  Closed source.
- **Kind**: CLI agent (plus desktop, SDK, cloud sessions, IDE integrations).
- **Signup tier**: **T1 with a twist**. Factory "Free" is $0 and works on "bring your own
  inference": sign in with ChatGPT, GitHub Copilot, OpenRouter or Vercel AI Gateway, or
  connect your own API key or custom endpoint. Factory does **not** include free tokens on
  Free any more. So the tier depends on what you bring: ChatGPT Free or Copilot Free keeps
  it T1; a bare account with no provider is useless.
- **Free quota**: Zero Factory-provided inference on Free. Quota is whatever the BYO
  provider gives. Paid: Pro $20/mo, Plus $100 (~5x), Max $200 (~10x). Verified 2026-12-12.
- **Free models**: Whatever your BYO provider serves. Historically Droid shipped Claude
  Sonnet/Opus and GPT-5-class models on paid plans.
- **Claude access**: **Only via BYO.** If you point Factory at a Copilot subscription you
  inherit Copilot's model list; if you bring a Claude Code subscription, you inherit that.
  No Factory-provided free Claude.
- **Integration surface**: **ACP via the exec output format**: `droid exec -o acp`. Also
  `-o json`, `-o stream-json`, and `-o stream-jsonrpc` (full JSON-RPC, for custom
  integrations), with `--input-format stream-jsonrpc` for multi-turn. This is an unusually
  rich set.
- **Headless invocation**:
  ```
  droid exec --auto low "prompt"
  droid exec -o json "prompt"
  droid exec -o stream-json "prompt"
  droid exec -o acp                       # ACP surface
  droid exec -o stream-jsonrpc --input-format stream-jsonrpc
  droid exec -m <model> -r high --spec-model <id> --use-spec "prompt"
  droid exec -s <session-id> --fork <id> "prompt"
  ```
- **Auth storage**: `droid` login stores credentials; `/account` opens the web account page.
  A `BYOK` config and `providers.json` style config exist (the Copilot CLI changelog analogy
  is coincidental). Exact paths UNVERIFIED.
- **Quota-exhausted signal**: `droid rules check --command '...' --json` lets you preview a
  command policy, but it does **not** evaluate every runtime check: a successful check can
  report `block`, so **exit code 0 is not an allow verdict**. That is a documented footgun.
  Provider quota errors arrive from the BYO backend. UNVERIFIED for exact strings.
- **Platforms + install**: macOS, Linux, Windows. Homebrew, npm, and a `curl` installer
  (`https://app.factory.ai/cli | sh` historically; the current docs page lists
  macOS/Linux/Homebrew/Windows/npm tabs).
- **ToS / automation risk**: Low. `droid exec` is a documented CI feature.
- **Gotchas**:
  - `droid exec` is **read-only by default**. Add `--auto low|medium|high` to allow edits.
  - `--skip-permissions-unsafe` skips everything. Never use it outside a container.
  - The Free plan is a shell around someone else's quota. For freecode that means Factory is
    an *adapter*, not a *source*. Model the quota against the underlying provider, not
    against Factory.
  - The `-o acp` surface is the easiest way to get an ACP agent without an adapter. Worth
    testing early.
- **Sources**: https://factory.ai/pricing , https://docs.factory.ai/cli/droid-exec/overview ,
  https://docs.factory.ai/cli/getting-started/quickstart (2026-12-12).

---

## 14. Warp Agent CLI (`warp`) and Oz CLI (`oz`)

- **Name / URL / repo**: Warp. https://www.warp.dev , docs https://docs.warp.dev/agents/cli .
  Closed source.
- **Kind**: CLI agent (two binaries), terminal, cloud agents, "software factory" platform.
- **Signup tier**: **T1**. Warp account (email/OAuth). Over SSH too. `WARP_API_KEY` for
  headless hosts.
- **Free quota**: The Free plan ($0) includes "Warp Agent CLI access", "Limited cloud agents
  access", and "Additional agent usage at pay-as-you-go rates". The pricing page does not
  publish a request or credit number for Free. Usage is metered in **credits** (or dollars
  on accounts billed in dollars), shown in `/statusline` as "Credit usage". Verified
  2026-12-12; the number itself is UNVERIFIED.
- **Free models**: Whatever the Warp plan serves, plus **BYOK** for OpenAI, Anthropic and
  Google, a custom OpenAI-compatible endpoint, **SuperGrok / X Premium** connection, or
  "sign in with ChatGPT" to use your ChatGPT Work/Codex allowance. BYOK and subscription
  routes "do not consume Warp-provided inference usage".
- **Claude access**: Only via BYOK with your own Anthropic key.
- **Integration surface**: Two surfaces. `warp` is a **PTY/TUI** with an unusual property:
  it is itself a terminal multiplexer that owns a PTY, so it can host interactive programs.
  `oz` is the **headless** surface: `oz agent run --prompt`, `oz agent run-cloud`.
- **Headless invocation**:
  ```
  export WARP_API_KEY="wk-..."
  oz agent run --prompt "prompt"
  oz agent run --prompt "prompt" --cwd /path --name job1
  oz agent run-cloud --prompt "prompt"
  oz login / oz logout
  ```
- **Auth storage**: `oz login` caches credentials locally; `WARP_API_KEY` for non-interactive
  hosts. Provider keys are stored in the device secure storage and are **separate per
  surface** (CLI and app each need their own). Warp states it does not retain personal
  provider keys on its servers.
- **Quota-exhausted signal**: `/status` shows version, conversation, cwd, org and email.
  `/upgrade` and `/manage-billing` open the web pages. Missing credentials produce
  "your credentials are missing or invalid. Run `oz login` (or set `WARP_API_KEY`) and try
  again." Exact credit-exhaustion text is UNVERIFIED.
- **Platforms + install**: macOS and Linux for the Agent CLI (including over SSH). Windows
  support is UNVERIFIED for the CLI (the app historically was macOS/Linux).
- **ToS / automation risk**: BYOK is limited to individuals and organisations with **10 or
  fewer employees**, subject to Warp's ToS. Larger orgs need Business or Enterprise. That is
  a real constraint for a company-internal deployment.
- **Gotchas**:
  - There are **two CLIs with different auth and different job**: `warp` (interactive) and
    `oz` (headless). Do not assume `warp -p`.
  - `warp` owning its own PTY is a double-edged sword. It means it can run interactive
    commands, but it also means a naive supervisor sees a PTY, not clean pipes.
  - Conversations sync to the Warp account, which means cloud-side state and possible
    cross-machine leakage of repo content.
  - "Warp credit fallback" toggle: a failed BYOK request can be retried with Warp inference,
    silently spending your credits. Turn it off if you want strict BYOK.
- **Sources**: https://www.warp.dev/pricing , https://docs.warp.dev/agents/cli/models-and-usage ,
  https://docs.warp.dev/_llms-txt/warp-agent-cli.txt (2026-12-12).

---

## 15. Sourcegraph Amp (`amp`)

- **Name / URL / repo**: Amp (Sourcegraph). https://ampcode.com , npm `@sourcegraph/amp`.
  Closed source.
- **Kind**: CLI agent (plus editor extension, "Orbs" cloud computers, Puck meta-agent).
- **Signup tier**: **T1** (Amp account). "Hobby" is $0 with no monthly fee.
- **Free quota**: **Amp Free is paused and effectively gone.** The news post reads:
  "(Update 4: Amp Free is paused. We don't intend to bring it back, but you never know.)"
  Hobby now means: use your own ChatGPT/Claude subscription, BYOK, or pay-as-you-go for
  Amp-hosted Orbs. There is **no $0 token allowance** today. Verified 2026-12-12.
- **Free models**: None on the house. Amp Free historically mixed "top OSS models, frontier
  models with limited context windows, and pre-release frontier models in testing", with
  provider names sometimes obfuscated.
- **Claude access**: Via **your own** Claude subscription or key only. Amp Free once ran the
  "smart agent powered by Opus 4.5", and that is exactly what is paused.
- **Integration surface**: CLI with headless mode (`amp -x` / `--execute` historically), and
  the editor extension. ACP support is UNVERIFIED.
- **Headless invocation**: `amp -x "prompt"` (UNVERIFIED for the current build; check
  `amp --help`). `amp` also has `--stream-json` in some builds.
- **Auth storage**: `amp login`, tokens under `~/.amp/` (UNVERIFIED).
- **Quota-exhausted signal**: UNVERIFIED.
- **Platforms + install**: macOS, Linux, Windows. `npm i -g @sourcegraph/amp@latest`.
- **ToS / automation risk**: Low, but note the ads history: Amp Free was ad-funded and
  codebase-targeted. Ads are gone now because the mode is paused.
- **Gotchas**: Treat Amp as a **BYOK harness**, not a free source. If freecode lists Amp as a
  free provider, that is wrong today. It is still a good harness (lane 06/12 territory).
- **Sources**: https://ampcode.com/free , https://ampcode.com/news/amp-free ,
  https://ampcode.com/pricing (2026-12-12).

---

## 16. Augment Auggie CLI (`auggie`)

- **Name / URL / repo**: Auggie (Augment Code). https://github.com/augmentcode/auggie ,
  docs https://docs.augmentcode.com/cli/overview . npm `@augmentcode/auggie` at **1.2.3**.
- **Kind**: CLI agent (plus IDE extensions, Cosmos platform, Agent SDK).
- **Signup tier**: **T3 (paid only).** Augment's pricing page lists **Standard $20/month**
  and Business $100/month, then Enterprise. There is **no free plan** on the page any more.
  Historically there was a free tier; it is gone. Verified 2026-12-12.
- **Free quota**: None. $20/month Standard includes $20/mo of usage across LLM, Context
  Engine and compute, up to 50 seats, with top-ups.
- **Free models**: N/A on free. Paid: whatever the plan serves.
- **Claude access**: Not as a free path.
- **Integration surface**: **ACP via adapter/native**: the docs nav has "Cosmos ACP" and an
  "ACP" page under Auggie CLI. **Headless**: `auggie --print`, `--quiet`, plus
  `auggie token print` for session tokens and service accounts for automation.
- **Headless invocation**:
  ```
  auggie --print "prompt"
  auggie --print --quiet "prompt"
  auggie auth login
  auggie token print
  ```
- **Auth storage**: `auggie auth login` stores a session; `auggie token print` emits the
  session JSON for injection into CI. Service accounts exist for non-human identities.
- **Quota-exhausted signal**: UNVERIFIED.
- **Platforms + install**: Node 22+ (the README badge says 22+, the automation doc says Node
  20+). `npm install -g @augmentcode/auggie@latest`. Runs on VMs, serverless and containers.
- **ToS / automation risk**: Note the caveat in the automation doc: "Non-interactive mode is
  an additional feature that may be disabled if it is not included in your agreement
  (enterprise)." So an enterprise seat may have `--print` turned off contractually.
- **Gotchas**: No free tier means this should be near the bottom of the freecode ranking.
  The one reason to keep it is that Auggie is a strong ACP agent with a clean token model
  (service accounts), which is useful once a user pays.
- **Sources**: https://raw.githubusercontent.com/augmentcode/auggie/main/README.md ,
  https://augmentcode.com/pricing , https://docs.augmentcode.com/cli/automation ,
  `npm view` (2026-12-12).

---

## 17. Tencent CodeBuddy Code (`codebuddy`)

- **Name / URL / repo**: CodeBuddy Code (Tencent Cloud). https://www.codebuddy.ai (intl),
  https://copilot.tencent.com (CN), source at https://cnb.cool/codebuddy/codebuddy-code
  (MIT, 158 stars, 2.1k commits). npm `@tencent-ai/codebuddy-code` at **2.191.0**.
- **Kind**: CLI agent (plus IDE and plugin).
- **Signup tier**: **T1**. Tencent / CodeBuddy account. The international product uses
  email/OAuth; the CN product may require WeChat. No card for the free tier.
- **Free quota**: CodeBuddy has a free tier and a credit ("积分") system, plus time-limited
  promotions. **The exact free allowance is UNVERIFIED.** The international pricing page is
  a JS-only shell (1 byte of server-rendered content), so I could not read numbers. The CN
  ecosystem strongly implies daily sign-in credits; third-party account-switcher tools track
  "积分" expiry, which is consistent with a small recurring grant.
- **Free models**: The CLI takes `--model`, and the ecosystem around it uses GLM, Kimi and
  DeepSeek models through CodeBuddy. Free-tier model list is UNVERIFIED.
- **Claude access**: No.
- **Integration surface**: **Headless text** via `-p`/`--print`. No ACP and no documented
  JSON output format on the README. UNVERIFIED whether `--output-format` exists (it is a
  Claude-Code-shaped harness, so it may).
- **Headless invocation**:
  ```
  codebuddy "prompt"            # single task
  codebuddy -p "prompt"         # print and exit
  codebuddy -c / -r [session]   # continue / resume
  codebuddy --model <model>
  codebuddy mcp ...             # MCP management
  codebuddy doctor / update
  ```
- **Auth storage**: First run prompts for login. Config via `codebuddy config set -g ...`.
  Exact path UNVERIFIED (likely `~/.codebuddy`).
- **Quota-exhausted signal**: UNVERIFIED. In Chinese ecosystem tooling the usual failure is a
  credit-exhausted message in Chinese.
- **Platforms + install**: macOS, Linux, Windows. `npm install -g @tencent-ai/codebuddy-code`.
- **ToS / automation risk**: The whole Chinese ecosystem around it (codebuddy2api,
  workbuddy2api, account switchers) exists precisely because multi-account rotation is
  attractive. Expect that to be against ToS. Single-account automation through the CLI is
  the safe path.
- **Gotchas**:
  - The repo README is Chinese-only. Plan for translation.
  - The README's own note: "some subcommands may not be supported yet".
  - Very high release cadence (multiple dev builds per day). Pin a version.
  - The product is split: international `codebuddy.ai` vs CN `copilot.tencent.com`, with
    different sign-in and possibly different quotas.
- **Sources**: https://cnb.cool/codebuddy/codebuddy-code ,
  https://cnb.cool/codebuddy/codebuddy-code/-/blob/main/README.md ,
  https://cnb.cool/codebuddy , `npm view @tencent-ai/codebuddy-code` (2026-12-12).

---

## 18. Alibaba Qoder CLI (`qoder`)

- **Name / URL / repo**: Qoder (Alibaba). https://qoder.com/cli , docs https://docs.qoder.com .
  Closed source.
- **Kind**: CLI agent (plus IDE, JetBrains plugin, mobile, web, cloud agents, Agent SDK).
- **Signup tier**: **T1 for the trial, T2 after.** Qoder account by browser OAuth or
  `QODER_PERSONAL_ACCESS_TOKEN`. The free plan gives a **2-week Pro trial**.
- **Free quota**: Free plan: "2-week Pro trial", "Limited completions and next edits",
  "BYOK", and "Basic models for limited user messages". The Pro trial itself includes 300
  credits. Paid: Lite $10/mo (1,000 credits), Pro $20 (2,000), Pro+ $60 (6,000), Ultra $200
  (20,000). The former **daily 100 free credits** promotion was **restricted to trial and
  paid users from 2025-11-19**, so free users can no longer claim it. Verified 2026-12-12.
- **Free models**: "Basic models for limited user messages" on Free, plus BYOK. Paid Lite is
  "curated models"; Pro and above get the full lineup. Model names include MiniMax M4
  (promoted as free for a limited time) and stealth models. Free-tier model list is
  UNVERIFIED.
- **Claude access**: No free path. Qoder's lineup is Alibaba plus third-party Chinese
  models. No Anthropic.
- **Integration surface**: **Headless JSON stream** with `--output-format
  text|json|stream-json` and `--input-format text|stream-json`. ACP is **not documented**;
  the Agent SDK is the embedding surface.
- **Headless invocation**:
  ```
  qoder -p "prompt"
  echo "prompt" | qoder -p
  qoder -p "prompt" --output-format json
  qoder -p "prompt" --output-format stream-json
  qoder -p "prompt" --max-turns 5 --permission-mode <mode> -m <model>
  qoder wiki            # repo wiki generation
  ```
- **Auth storage**: `QODER_PERSONAL_ACCESS_TOKEN` env var (highest precedence), otherwise
  browser OAuth cached with automatic background refresh. Tokens are created at
  qoder.com/account/integrations. Config under `~/.qoder` (UNVERIFIED exact file).
- **Quota-exhausted signal**: UNVERIFIED. Note the **permission trap**: in headless plain
  text mode, any operation that would need a popup confirmation is **automatically denied**.
  The run still completes. Use `--permission-mode` and `--allowed-tools` deliberately.
- **Platforms + install**: macOS, Linux, Windows.
  `curl -fsSL https://qoder.com/install | bash`, `irm https://qoder.com/install.ps1 | iex`,
  or `install.cmd` on Windows CMD. Claims sub-70ms startup.
- **ToS / automation risk**: Automation is documented (`Run in Scripts`). Multi-account
  enterprise is a known grey area in the ecosystem (qoder2api projects exist and are
  explicitly "for learning only").
- **Gotchas**:
  - In headless mode the CLI auto-detects "no GUI" from `CI`, `BROWSER=www-browser`,
    `DEBIAN_FRONTEND=noninteractive`, `SSH_CONNECTION`, or missing `DISPLAY` on Linux, and
    prints a sign-in URL instead of opening a browser. Useful for a supervisor.
  - The free plan is a **trial**, not a standing allowance. Tier it as T3 for planning.
  - Qoder now has multiple surfaces (CLI, Cloud Agents, QoderWake) that share one credit
    pool.
- **Sources**: https://docs.qoder.com/account/pricing.md ,
  https://docs.qoder.com/cli/run-in-scripts.md , https://docs.qoder.com/cli/authentication.md ,
  https://docs.qoder.com/events/100credits.md , https://qoder.com/cli (2026-12-12).

---

## 19. ByteDance TRAE

- **Name / URL / repo**: TRAE. https://www.trae.ai , https://www.trae.cn . Closed source.
- **Kind**: IDE/desktop agent (Agent mode, SOLO mode, TraeWork cloud tasks). **No CLI.**
- **Signup tier**: **T1** (email/OAuth). In China, likely phone verification, so T2 there.
- **Free quota**: Free plan ($0): "Auto mode only", "Limited usage", "5000 autocompletions /
  month", "2 concurrent cloud tasks", "Standard queue", "Limited model early access". Paid:
  Pro $20/mo with $20 usage and unlimited autocomplete; Pro+ $60; Ultra $200. Verified
  2026-12-12.
- **Free models**: Auto mode only on Free, which routes among included models. Earlier Trae
  versions leaned on Claude Sonnet for agent work, but the 2026 pricing page does not
  promise a Claude model on Free. Treat "free Claude via Trae" as UNVERIFIED and probably
  false now.
- **Claude access**: Not documented for Free. Paid "Auto + all models" may include Anthropic
  models, but the page does not name them.
- **Integration surface**: **None usable by a load balancer.** There is no CLI, no headless
  mode, no ACP. docs.trae.ai now returns only a merge notice: "Important update: TraeCode
  and TraeWork is merged into the all-new TRAE". `www.trae.ai/cli` serves an empty shell.
  Driving it would require GUI automation, which is out of scope and fragile.
- **Headless invocation**: None.
- **Auth storage**: App-local session. N/A for automation.
- **Quota-exhausted signal**: N/A (GUI).
- **Platforms + install**: macOS, Windows desktop app; web app.
- **ToS / automation risk**: High. GUI automation of a consumer IDE is both against typical
  ToS and technically brittle.
- **Gotchas**: **Do not put Trae in the subprocess scheduler.** If the product wants ByteDance
  models, get them through an API provider (lane 04) instead. Note that the merge of
  TraeCode and TraeWork may bring a CLI later; recheck in a quarter.
- **Sources**: https://www.trae.ai/pricing , https://www.trae.ai/ , https://www.trae.cn/ ,
  https://docs.trae.ai/ (2026-12-12).

---

## 20. Zhipu / Z.ai (GLM Coding Plan, ZCode)

- **Name / URL / repo**: Z.ai (Zhipu AI). https://z.ai , plan docs
  https://docs.z.ai/devpack/overview . Closed source service; ZCode is their CLI/client.
- **Kind**: paid model subscription + agent tools (ZCode CLI, plus Claude Code, Codex,
  Cline, OpenCode, AutoClaw, OpenClaw as clients).
- **Signup tier**: **T2/T3 for coding use.** Email account, but the coding plan is paid.
- **Free quota**: **No free coding plan.** GLM Coding Plan starts at **18 USD/month** (Lite),
  then Pro and Max. Lite gets 2,000 credits per 5 hours and 10,000 per week; Pro 12,000 /
  60,000; Max 28,000 / 140,000. Off-peak (outside Mon-Fri 14:00-18:00 SGT) is charged at 50%
  of the standard credit rate. Verified 2026-12-12. Z.ai also publishes free Flash-class
  models on the open API, but those belong to lane 04, not to the coding plan.
- **Free models**: None inside the plan. Plan models are **GLM-5.4, GLM-5.3 and
  GLM-5.3-Flash**.
- **Claude access**: No, but the plan is *designed* to be used **from** Claude Code via an
  Anthropic-compatible endpoint. That is the lane 05 story: cheap Claude-Code-shaped work
  on GLM, not Claude models.
- **Integration surface**: The plan is an **Anthropic/OpenAI-compatible endpoint**, so any
  harness works. ZCode is their own CLI. No ACP documented for ZCode here.
- **Headless invocation**: Use the endpoint from your harness, e.g. Claude Code with
  `ANTHROPIC_BASE_URL` pointed at Z.ai. ZCode's own headless flags are UNVERIFIED.
- **Auth storage**: API key from the Z.ai console; harness-specific env vars.
- **Quota-exhausted signal**: 5-hour and weekly credit windows per the table above. HTTP
  error text is UNVERIFIED.
- **Platforms + install**: Web console plus whatever client you use.
- **ToS / automation risk**: Low for single-account API use. Sharing a plan across many
  users is explicitly not the model (credit pooling is a separate Team plan).
- **Gotchas**: The price moved a lot (it was $3/mo at launch, now $18). Do not encode old
  numbers. The 50%-off off-peak rule makes scheduling matter: run bulk jobs outside
  14:00-18:00 SGT.
- **Sources**: https://docs.z.ai/devpack/overview (2026-12-12).

---

## 21. MiniMax CLI (`mmx`)

- **Name / URL / repo**: MiniMax CLI. https://github.com/MiniMax-AI/cli , npm `mmx-cli`.
  MIT.
- **Kind**: **API CLI, not a coding agent.** Text, image, video, speech, vision, search.
- **Signup tier**: **T2.** "**Requires a MiniMax Token Plan**" (Global or CN). OAuth or API
  key both need the paid plan.
- **Free quota**: None. Token Plan subscription required.
- **Free models**: N/A. Default text model `MiniMax-M3.1-Flash`; images `MiniMax-H3-Image`.
- **Claude access**: No.
- **Integration surface**: Plain CLI with `--output json`. No ACP, no agent loop.
- **Headless invocation**:
  ```
  mmx text chat --message "prompt" --output json
  mmx text chat --messages-file - --output json
  mmx quota
  mmx auth login --api-key sk-...
  ```
- **Auth storage**: `mmx auth login` (OAuth or key). Dual region: `api.minimax.io` (global)
  and `api.minimaxi.com` (CN).
- **Quota-exhausted signal**: `mmx quota` reports it. Exact strings UNVERIFIED.
- **Platforms + install**: Node 18+. `npm install -g mmx-cli`, or
  `npx skills add MiniMax-AI/cli -y -g` to install it as an agent skill.
- **ToS / automation risk**: Low. It is built for agents.
- **Gotchas**: This entry exists to **close a false lead**. The lane brief lists "MiniMax
  CLI" as a coding agent. It is not one. MiniMax M2.5 as a *model* is available inside Kiro
  Free, and MiniMax's Anthropic-compatible endpoint is a lane 05 item. Those are the real
  MiniMax angles.
- **Sources**: https://raw.githubusercontent.com/MiniMax-AI/cli/main/README.md (2026-12-12).

---

## 22. Community Grok CLI (`grok-cli`, `@vibe-kit/grok-cli`)

- **Name / URL / repo**: https://github.com/superagent-ai/grok-cli , npm
  `@vibe-kit/grok-cli` at **0.0.34**.
- **Kind**: CLI agent (open source, xAI API client).
- **Signup tier**: **T2.** Needs `XAI_API_KEY` from console.x.ai, which is paid per token.
  No free tier.
- **Free quota**: None. xAI API is pay-per-token. Grok 4.x API pricing applies.
- **Free models**: None.
- **Claude access**: No.
- **Integration surface**: CLI with headless/non-interactive modes and a basic agent loop.
  No ACP.
- **Headless invocation**: `grok-cli -p "prompt"` (see README; exact flags UNVERIFIED).
- **Auth storage**: `XAI_API_KEY` env var, `~/.grok-cli/` config.
- **Quota-exhausted signal**: xAI API 429. UNVERIFIED.
- **Platforms + install**: Node. `npm i -g @vibe-kit/grok-cli`.
- **ToS / automation risk**: Low.
- **Gotchas**: This is now **redundant**. xAI ships its own first-party `grok` (Grok Build)
  with a real free tier. Use the first-party CLI. Keep this entry only as a fallback for
  people who already hold an xAI API key.
- **Sources**: https://raw.githubusercontent.com/superagent-ai/grok-cli/main/README.md ,
  `npm view` (2026-12-12).

---

## 23. Atlassian Rovo Dev CLI, no verifiable live product

- **Name / URL / repo**: Rovo Dev CLI. Historical entry point
  https://developer.atlassian.com/platform/rovo-dev-cli/ . npm `@atlassian/rovo-dev` does
  not resolve.
- **Kind**: was a CLI agent (Atlassian ecosystem aware, Bitbucket/Jira/Confluence).
- **Signup tier**: was T1 with an Atlassian account, with a free daily token allowance
  (20M tokens/day was the 2025 figure).
- **Free quota**: **UNVERIFIED / likely withdrawn.** I fetched five candidate official URLs
  today and every one returned 404 or a generic Atlassian error page:
  `developer.atlassian.com/platform/rovo-dev-cli/`,
  `.../rovo-dev/`, `www.atlassian.com/platform/rovo-dev`,
  `support.atlassian.com/rovo/docs/rovo-dev-cli/`, `community.atlassian.com/forums/rovo-dev`.
  The npm package is absent. Verified 2026-12-12.
- **Free models**: UNVERIFIED. Historically Anthropic Claude Sonnet via Atlassian's own
  gateway, which made it one of the few "free Claude" CLIs.
- **Claude access**: Historically yes, via Atlassian. Cannot confirm today.
- **Integration surface**: was headless (`acli rovodev run`) plus a TUI.
- **Headless invocation**: was `acli rovodev run "prompt"` / `acli rovodev serve`.
- **Auth storage**: was `~/.atlassian/` via `acli auth login`.
- **Quota-exhausted signal**: UNVERIFIED.
- **Platforms + install**: was `acli` (Atlassian CLI) plus the rovodev plugin.
- **ToS / automation risk**: UNVERIFIED.
- **Gotchas**: **Two possibilities.** Either the product was retired or renamed, or its
  documentation moved behind authentication. Ask the user or check an Atlassian account
  before planning around it. Do not ship a probe that assumes it exists.
- **Sources**: the five URLs above, plus `npm view @atlassian/rovo-dev` (all 2026-12-12).

---

## Cross-cutting notes for freecode

### Which of these can freecode actually spawn today

| Tool | Best surface | Why |
|---|---|---|
| Antigravity CLI | `agy acp` | Native ACP, sessions, fork, model picker, and an explicit ToS blessing for headless use from another harness |
| Copilot CLI | `copilot --acp` | Native ACP plus JSONL prompt mode, but ACP settings are fixed at launch |
| Kiro CLI | `kiro-cli acp` | Native ACP with engine selection and documented exit codes |
| Kimi Code CLI | `kimi acp` | Native ACP, rich capability matrix, background-turn updates |
| Grok Build | `grok agent stdio` | Native ACP plus `streaming-json` |
| Factory Droid | `droid exec -o acp` | ACP through an output format, which is unusual and convenient |
| Mistral Vibe | `vibe --prompt` | Headless with **local** budget guards (`--max-price`, `--max-tokens`) |
| Qoder CLI | `qoder -p --output-format stream-json` | Clean stream JSON, PAT auth |
| CodeBuddy | `codebuddy -p` | Text only as far as documented |
| Warp | `oz agent run --prompt` | Separate headless binary from the TUI |
| Auggie | `auggie --print` | Paired with service accounts for CI |
| Amp | `amp -x` (verify) | No free tokens |
| Gemini CLI | `gemini --acp` | Enterprise only |
| Qwen Code | `qwen --acp` / `qwen serve` | Paid only |
| Codex CLI | `codex exec --json` | Paid only, or app server |
| Claude Code | `claude -p --output-format stream-json` | Paid only |
| Trae | none | GUI only |
| Amazon Q | none | Dead |
| iFlow | none | Dead |

### The permissions trap is the biggest reliability risk in this lane

Four of the strongest tools **soft-deny** tool calls in headless mode and still exit 0:

- Antigravity: "Any tool action that requires approval it can't obtain in headless mode is
  soft-denied: the run continues, exits 0, and prints a notice to stderr."
- Qoder: "any operation that would normally require a pop-up confirmation will be
  automatically denied in plain text Headless mode."
- Mistral Vibe: without `--auto-approve`, "a tool call that would ask for approval is
  denied, and the agent is told so."
- Factory Droid: read-only by default, so a run "succeeds" having changed nothing.

A supervisor that only checks the exit code will report success on a no-op. freecode must
parse for denial notices on stderr, and must assert the expected side effect (a file
changed, a test ran) rather than trusting the exit status.

### The ToS line that shapes the whole design

Antigravity is the only vendor in the lane that writes down both halves of the rule. Do not
touch credentials, do not proxy the harness, do not pool or resell entitlements. **Do** run
the unmodified harness, **do** call it headless from another harness, **do** wrap it over
ACP. freecode's architecture (spawn subprocesses, keep credentials in each tool's own store)
is exactly the permitted shape. Any "extract the OAuth token and point Claude Code at it"
shortcut is both against ToS and the thing most likely to get a user suspended. That pattern
belongs only to services that explicitly provide an API endpoint (lane 05).

### The free-Claude reality

Only two entries give free Claude today:

1. **Kiro Free**: 50 credits/month, Claude Sonnet 4.5 at 1.3x. A real, documented, perpetual
   grant.
2. **Copilot Free**: auto model selection only, and the underlying allowance is an
   undisclosed number of AI credits. Claude may be picked, but cannot be pinned.

Everything else is either paid (Antigravity Pro, Grok Build Premium, Augment, Qoder, Z.ai),
dead (Amp Free, Rovo Dev unverified, iFlow), or a BYO shell (Factory, Warp, Vibe).
Antigravity Free explicitly excludes Claude, which is the most counter-intuitive result of
this research: the successor to the Gemini CLI free tier gives no Claude at all.

### Weekly vs monthly vs 5-hour windows

The reset windows are now heterogeneous, which the scheduler must model:

- **Weekly**: Antigravity Free (weekly refresh plus a weekly rate limit).
- **5-hour + weekly**: Antigravity paid, Z.ai, ChatGPT/Codex, Claude Pro, Grok Build paid.
- **Monthly, fixed UTC boundary**: Copilot AI credits (00:00:00 UTC on the 1st), Kiro
  credits (monthly), Qoder plan credits, Trae usage.
- **Per-conversation / per-task**: Warp credits.
- **Trial-only**: Qoder (2 weeks), Gemini CLI legacy.

A single global "reset at midnight" assumption is wrong for almost every entry.

### Two structural recommendations

1. **Model the quota owner, not the vendor.** Factory Free and Warp Free spend someone
   else's quota (ChatGPT, Copilot, OpenRouter, Vercel, BYOK keys). If freecode counts both
   the underlying provider and the wrapper as separate buckets, it will double-spend and
   then be confused by correlated exhaustion. Give each *credential* one bucket, and let
   multiple tools attach to it.
2. **Prefer ACP, and prefer tools that publish a usage command.** `agy usage --json` is the
   only machine-readable remaining-quota endpoint I found on a *coding agent* in this lane.
   (MiniMax's `mmx quota` also exists, but `mmx` is not an agent.) Everything else is
   reactive: you learn the quota is gone when a call fails. That argues for a
   *probe-then-dispatch* step for Antigravity and a *reactive-then-cooldown* step for the
   rest, with per-tool cooldown durations derived from the reset windows above.

---

## Summary table

| # | Tool | Tier | Free quota (verified 2026-12-12) | Claude? | Best surface |
|---|---|---|---|---|---|
| 1 | Antigravity CLI (`agy`) | T1 | Weekly-refresh "meaningful quota", no published number; Gemini 4 Hydrogen only | No (Pro+ only) | ACP `agy acp` + `agy usage --json` |
| 2 | Gemini CLI (`gemini`) | T2/T3 | None for individuals; enterprise licences only | No | ACP `gemini --acp` |
| 3 | Qwen Code (`qwen`) | T2 | None documented; Qwen Plus/Pro or API key | No | `qwen -p` / `qwen serve` |
| 4 | Copilot CLI (`copilot`) | T1 | Undisclosed AI-credit allowance + 2,000 completions/mo; auto model only | Indirect (auto-select) | ACP `copilot --acp` |
| 5 | Codex CLI (`codex`) | T2 | Free plan = desktop app only; CLI needs Plus $20 | No | `codex exec --json` |
| 6 | Claude Code (`claude`) | T3 | None; Pro $20 and up | Is Claude, but paid | `claude -p --output-format stream-json` |
| 7 | Grok Build (`grok`) | T1 | "Limited Grok Build agent requests" on Free; weekly pool on paid | No (Premium+, paid) | ACP `grok agent stdio` |
| 8 | Kiro CLI (`kiro-cli`) | T1 | **50 credits/month, perpetual** | **Yes: Sonnet 4.5 @1.3x** | ACP `kiro-cli acp` |
| 9 | Amazon Q CLI (`q`) | T1 | Deprecated; free tier historical | Was via Bedrock | None (superseded by Kiro) |
| 10 | Mistral Vibe (`vibe`) | T1 | Mistral free API quota (lane 04); local `--max-price`/`--max-tokens` | No | `vibe --prompt` + ACP setup doc |
| 11 | Kimi Code CLI (`kimi`) | T1 | Free allowance UNVERIFIED; OAuth device login; API pay-per-token | No | ACP `kimi acp` |
| 12 | iFlow CLI (`iflow`) | dead | Shut down 2026-04-17; last publish 2026-04-25 | No | none |
| 13 | Factory Droid (`droid`) | T1+BYO | Zero Factory inference on Free; BYO ChatGPT/Copilot/OpenRouter/Vercel/keys | Only via BYO | `droid exec -o acp` |
| 14 | Warp (`warp`, `oz`) | T1 | Free plan includes agent CLI; unpub credit allowance; BYO/SuperGrok/ChatGPT | Only via BYOK | `oz agent run --prompt` |
| 15 | Sourcegraph Amp (`amp`) | T1 | **Amp Free paused, not returning**; BYOK only | Only via own sub/key | `amp` CLI (headless flags unverified) |
| 16 | Auggie (`auggie`) | T3 | None; $20/mo minimum | No | `auggie --print`, ACP page |
| 17 | CodeBuddy Code (`codebuddy`) | T1 | Free tier with credits; number UNVERIFIED | No | `codebuddy -p` (text) |
| 18 | Qoder CLI (`qoder`) | T1→T3 | 2-week Pro trial (300 credits) then BYOK; daily 100 credits now paid-only | No | `qoder -p --output-format stream-json` |
| 19 | TRAE | T1 | Free = Auto mode only, limited usage, 5,000 completions/mo, 2 cloud tasks | Not documented | **None (GUI only)** |
| 20 | Z.ai GLM Coding Plan / ZCode | T2/T3 | No free plan; $18/mo Lite, 2,000/5h + 10,000/week credits | No (Claude Code *client*) | Anthropic-compatible endpoint |
| 21 | MiniMax CLI (`mmx`) | T2 | None; requires Token Plan | No | `mmx text chat --output json` (not an agent) |
| 22 | Community `grok-cli` | T2 | None; `XAI_API_KEY` pay-per-token | No | `grok-cli -p` (superseded by Grok Build) |
| 23 | Rovo Dev CLI | ? | **No live docs found**; npm package absent; 20M tokens/day was the 2025 claim | Was yes | Was `acli rovodev run` |

---

## Leads not chased

These appeared during research and are worth a follow-up, but I did not verify them.

- **WorkBuddy (Tencent)**. A sibling product to CodeBuddy with daily point-earning tasks. The
  account-switcher and gateway ecosystem treats it as a distinct quota source. Likely T1 with
  a small recurring grant. Belongs partly to lane 11.
- **QoderWake, Qoder Cloud Agents, Qoder Bot**. Separate credit-consuming surfaces under the
  Qoder account. Qoder Bot had a "limited-time free trial" promotion.
- **CodeBuddy international vs CN split**. Different sign-in and possibly different quotas.
  The international pricing page is client-rendered and I could not read it.
- **ZCode CLI**. Z.ai's own CLI. Its headless flags, ACP support and auth path are
  unchased. It may be a better Z.ai surface than Claude Code + endpoint.
- **GLM-5.3-Flash promotions**. A limited-time 50%-off credit rate from 2025-11-24 to
  2025-12-24 was still published on the docs page. Check whether it was extended.
- **Antigravity free-tier quota numbers**. The docs refuse to publish them. A community
  measurement (how many `agy -p` calls before the weekly wall) would be valuable. I did not
  run the tool, per the brief.
- **Antigravity quota error string**. I could not find it in docs. Someone with a free
  account and an exhausted week could capture it in one call.
- **Kiro Free real-world credit burn**. 50 credits at 1.3x for Sonnet is roughly 38
  Sonnet-weight units. Actual prompt counts depend on context size. Worth measuring.
- **Copilot Free AI-credit number**. GitHub withholds it. Possible sources: the GitHub
  changelog, or a `copilot -p` run that prints `/usage` on a fresh Free account.
- **Grok Build Free request count**. "Limited" only. The changelog for `grok` may state it.
- **Warp Free credit number**. Not on the pricing page. The `oz` CLI has usage output; a
  single run with `/status` would reveal it.
- **Kimi Code free allowance**. The Kimi Code subscription page is client-rendered. The
  Moonshot console or a fresh OAuth login would answer it.
- **Rovo Dev CLI revival**. Atlassian may have moved it behind authentication or renamed it
  under "Rovo Dev Agents". Needs an Atlassian account to check.
- **`droid exec -o acp` stability**. Factory exposes ACP as an *output format*, not as a
  dedicated server mode. Whether it handles multi-turn, permissions and cancel correctly is
  untested. This is the single most promising cheap ACP win in the lane and deserves a spike.
- **Codex `app-server` protocol**. It replaced the removed MCP server. A freecode integration
  through app-server may be cleaner than `codex exec`, but only matters for paid users.
- **Mistral Vibe free-model routing**. `--max-price 0` "runs free models only". Which models
  are priced at zero in a default Mistral config is unclear.
- **Qwen Code 1.0 preview**. It merges the Qoder harness into Qwen Code and exposes
  `qwen serve` with HTTP + SSE. If Qwen's paid plans become interesting, that daemon is the
  integration point, not the legacy CLI.
- **Amazon Q free-tier sunset date**. The README says maintenance-only. Whether existing
  free Q accounts keep working, and until when, is unknown.
- **Chinese "2api" gateways** (qoder2api, codebuddy2api, workbuddy2api, trae account
  switchers). These convert vendor subscriptions into OpenAI-compatible endpoints. They are
  a lane 05/12 topic and a clear ToS risk, but they are strong evidence of where real free
  quota still sits.



