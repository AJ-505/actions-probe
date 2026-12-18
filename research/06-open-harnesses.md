# Lane 06 - Open-source coding agent harnesses (the engines freecode spawns)

Checked live: **2026-12-12**. Every version, license, star count and repository state below
comes from `gh api repos/OWNER/REPO`, `gh api repos/OWNER/REPO/releases/latest`,
`npm view <pkg> version`, `https://pypi.org/pypi/<pkg>/json`, or the project's own docs/README
fetched today. Nothing here was installed or executed. Where I could not verify a claim, it is
marked **UNVERIFIED**.

Two things to hold in mind while reading this lane:

- These are **engines, not quotas**. An open harness gives you nothing for free by itself. Its
  value to freecode is: (a) does it accept any OpenAI-compatible `base_url`, so I can point it at
  a free provider; (b) does it expose a machine surface (ACP, JSON stream, RPC) I can supervise;
  (c) does it isolate credentials per project.
- The "Signup tier" field therefore describes **the harness plus its default model path**. A tool
  that ships its own free hosted models (Freebuff, Kilo, Cline, OpenCode) is tiered on that. A pure
  BYO-key harness is tiered on "needs one provider account" = T1, because freecode always has to
  put a key or endpoint behind it.

---

## 1. Aider

- **Name / URL / repo**: Aider - https://aider.chat - https://github.com/Aider-AI/aider
- **Kind**: CLI agent
- **Signup tier**: T1. Install is anonymous (pip). You need one provider key or a local model.
- **Free quota**: Not applicable, there is no hosted quota. Cost of running = token cost of
  whatever endpoint you point it at (freecode would point it at a free provider). Latest PyPI
  `aider-chat` **0.86.2, uploaded 2026-02-12**; latest GitHub release **v0.86.0, 2025-08-09**;
  repo last pushed **2026-05-22**, 50,447 stars. Release cadence has stalled: the last GitHub
  release is 16 months old and the last PyPI upload is 10 months old. Checked 2026-12-12.
- **Free models**: Anything the key reaches. First-class presets for DeepSeek, OpenRouter, Ollama,
  LM Studio, Azure, Bedrock, Vertex, GitHub Copilot.
- **Claude access**: Only with your own Anthropic key or Copilot/Bedrock/Vertex credentials. No
  bundled free Claude.
- **Integration surface**: **PTY/text only.** No ACP, no JSON event stream, no server mode.
  Headless is a one-shot text run. OpenAI-compatible base URL: **yes** -
  `--openai-api-base` / `OPENAI_API_BASE` and `--openai-api-key` (confirmed in `aider/args.py`,
  lines 69 and 77).
- **Headless invocation**: `aider --message "fix the failing test" --yes path/to/file.py`
  (equivalently `-m`, or `-f/-message-file`). Exits when the edit is applied. `--dry-run`,
  `--auto-test`, `--no-auto-commits` and `--commit` are also useful for a supervisor.
- **Auth storage**: `~/.aider.conf.yml`, project `.env`, or env vars (`OPENAI_API_KEY`,
  `ANTHROPIC_API_KEY`, `OPENROUTER_API_KEY`). `--openai-api-key` and friends override per-run,
  which is good for credential isolation.
- **Quota-exhausted signal**: None of its own. A provider 429 surfaces as a Python exception on
  stderr and a non-zero exit (`sys.exit(1)` on config errors, status propagated otherwise). A
  supervisor has to match provider text ("rate limit", "insufficient_quota", "429").
- **Platforms + install**: macOS, Linux, Windows (native, with caveats). `python -m pip install
  aider-install && aider-install` (also `uv tool install aider-chat`, Docker image). Python
  `<3.13,>=3.10`.
- **ToS / automation risk**: Low. It is a local client; no account, no telemetry-driven quota.
  The only risk is the provider whose key you feed it.
- **Gotchas**: No session store or session IDs, so no true resume; `--restore-chat-history` will
  replay the last chat but there is no addressing by id. Aider auto-commits every change by
  default, which is destructive in a shared worktree - pass `--no-auto-commits` for a load
  balancer. Repo map building is expensive on cold start (adds latency per spawn). Effectively
  feature-frozen: treat as a stable, boring engine, not a moving target.
- **Sources**: https://github.com/Aider-AI/aider (README, `aider/args.py`),
  https://pypi.org/pypi/aider-chat/json, https://aider.chat/docs/scripting.html,
  https://api.github.com/repos/Aider-AI/aider/releases/latest

## 2. Goose (Block / Agentic AI Foundation)

- **Name / URL / repo**: Goose - https://goose-docs.ai - **https://github.com/aaif-goose/goose**
  (the old `block/goose` path now redirects here; Block donated it to the Agentic AI Foundation at
  the Linux Foundation).
- **Kind**: CLI agent (+ desktop app)
- **Signup tier**: T1 (BYO provider key). No account with Block.
- **Free quota**: None of its own. Harness is free; you pay the model. Version **v1.63.0,
  2026-12-10**; 57,563 stars; pushed 2026-12-12. Checked 2026-12-12.
- **Free models**: 85+ providers including OpenRouter `:free` models, Ollama, and any
  OpenAI-compatible endpoint. Also runs local models in-process via oi-kit (no Ollama needed).
- **Claude access**: Only via your own Anthropic key / Bedrock / Vertex. No free Claude.
- **Integration surface**: **ACP native** - `goose acp` (verified in README; this is literally how
  Goose Desktop talks to its own backend, so ACP is its production path). Also **headless JSON
  stream**: `goose run --output-format stream-json`.
- **Headless invocation**:
  `goose run -t "fix the bug" --output-format stream-json --no-session --max-turns 20`
  (`-i FILE` or `-` for stdin; `--recipe` for YAML recipes; `-q/--quiet` for raw text only).
- **Auth storage**: `~/.config/goose/config.yaml` (provider, model, extensions) and
  `~/.config/goose/secrets.yaml` (or OS keyring). Windows: `%APPDATA%\Block\goose\config\`.
  Env overrides: `GOOSE_PROVIDER`, `GOOSE_MODEL`.
- **Quota-exhausted signal**: Provider error propagates through the stream-json event stream and a
  non-zero exit. `GOOSE_MAX_TURNS` (default 1000) and `--max-tool-repetitions` are your runaway
  guards. Exact provider error strings are not normalised by Goose - **UNVERIFIED** whether they
  are wrapped.
- **Platforms + install**: macOS, Linux, Windows. `curl -fsSL
  https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh | bash`; desktop
  app downloads; packaging status on repology (`goose-cli`).
- **ToS / automation risk**: Low. Apache-2.0, Linux Foundation governance, local execution.
- **Gotchas**: The repo now ships two products, `oi-kit` (alpha) and `goose`; docs are split and
  paths moved from `block/goose` to `aaif-goose/goose`, so hard-coded URLs in a supervisor will
  rot. ACP is stable but goose-specific extension methods exist. `goose run` creates a SQLite
  session DB (`sessions.db`) since 1.10.0 - `--no-session` keeps one-shot runs out of it.
- **Sources**: https://github.com/aaif-goose/goose (README),
  https://goose-docs.ai/docs/guides/goose-cli-commands.md,
  https://goose-docs.ai/docs/guides/config-files.md,
  https://api.github.com/repos/aaif-goose/goose/releases/latest

## 3. OpenHands (formerly OpenDevin)

- **Name / URL / repo**: OpenHands - https://docs.openhands.dev -
  https://github.com/OpenHands/OpenHands (repo moved from `All-Hands-AI/OpenHands`)
- **Kind**: CLI agent (deprecated) + local app ("Agent Canvas") + Python SDK
- **Signup tier**: T1 (BYO key for local). T2 if you use OpenHands Cloud.
- **Free quota**: None. MIT, 95,413 stars, **v1.53.0 (2026-12-11)**, pushed 2026-12-12. Checked
  2026-12-12.
- **Free models**: Any LiteLLM-supported provider, including OpenRouter free models and local
  endpoints (`~/.openhands/agent_settings.json`).
- **Claude access**: No. You supply Anthropic/Bedrock/Vertex credentials.
- **Integration surface**: **ACP client, not ACP agent.** The docs are explicit that Agent Canvas
  can *run* Claude Code, Codex, Gemini CLI, Pi and OpenCode "through the Agent Client Protocol".
  For freecode that matters: OpenHands is a competitor client, not a spawnable agent. Its own
  spawnable surfaces are the **Python SDK** (`openhands.sdk`, `openhands-ai` 1.11.0 on PyPI,
  uploaded 2026-07-09) and the legacy TUI.
- **Headless invocation**: Legacy `openhands` is an interactive TUI. A `--headless` flag is not in
  the current docs - **UNVERIFIED**. The supported automation path is the SDK /
  `docker run ... ghcr.io/openhands/agent-server`, or the Cloud REST API.
- **Auth storage**: `~/.openhands/agent_settings.json` (LLM config),
  `~/.openhands/cli_config.json`, `~/.openhands/mcp.json`, conversations in
  `~/.openhands/conversations`.
- **Quota-exhausted signal**: Cloud API returns standard HTTP errors. Local runs bubble LiteLLM
  exceptions. Nothing standardised.
- **Platforms + install**: macOS, Linux (Windows via WSL only). Legacy:
  `uv tool install openhands --python 3.12` or `curl -fsSL https://install.openhands.dev/install.sh
  | sh`. Current: Agent Canvas via npm/npx or Docker.
- **ToS / automation risk**: Low for self-host; Cloud has its own terms.
- **Gotchas**: **The CLI is officially "no longer actively maintained"** - the install page says so
  in a warning box and points at Agent Canvas. Building a load balancer on the OpenHands CLI today
  means building on a page the team says will be removed. Also every task runs in a Docker sandbox
  by default, so cold start is seconds, not milliseconds.
- **Sources**: https://docs.openhands.dev/openhands/usage/cli.md,
  https://docs.openhands.dev/openhands/usage/agent-canvas/acp-agents.md,
  https://github.com/OpenHands/OpenHands (README), https://pypi.org/pypi/openhands-ai/json

## 4. Crush (Charm)

- **Name / URL / repo**: Crush - https://crush.charm.land - https://github.com/charmbracelet/crush
- **Kind**: CLI agent
- **Signup tier**: T1. T0 for the binary (brew/npm/go), but you need a provider.
- **Free quota**: None. **v1.0.0 released 2026-12-10**, 29,592 stars, pushed 2026-12-12.
  Checked 2026-12-12.
- **Free models**: Hyper (Charm's own provider, paid subscription/prepaid), plus Anthropic, OpenAI,
  Gemini, OpenRouter (including `:free`), Bedrock, Vertex, Ollama, llama.cpp, LM Studio, LiteLLM.
- **Claude access**: No free Claude. Claude via your key, Bedrock or Vertex.
- **Integration surface**: **No ACP.** Grepping `crush.charm.land/llms-full.txt` (289 KB) for "acp"
  returns six hits, all of which are the substring inside `llamacpp`; "agent client protocol"
  returns zero. Headless: `crush run` (text). Machine interface is the **client/server HTTP API with
  SSE events** (`crush server`), documented endpoint by endpoint.
- **Headless invocation**: `crush run "tidy up the changelog"` with `-y` (yolo), `-C` (continue
  last session), `-s <id>` (specific session), `-c <dir>`, `--prompt name=path`.
- **Auth storage**: `~/.config/crush/crushrc` (executable bash config), project `.crush/` data dir,
  `CRUSH_DATA_DIR`, `CRUSH_CACHE_DIR` (`~/.cache/crush`), keys via env vars or the model picker.
- **Quota-exhausted signal**: Provider error rendered in the TUI / on stderr; `crush run` exits
  non-zero. Structured events are available only through the HTTP server's SSE stream. No
  documented error taxonomy - **UNVERIFIED**.
- **Platforms + install**: macOS, Linux, Windows (PowerShell + WSL), Android, FreeBSD, OpenBSD,
  NetBSD. `brew install charmbracelet/tap/crush` ·
  `npm install -g @charmland/crush` · `winget install charmbracelet.crush` ·
  `go install github.com/charmbracelet/crush@latest`. npm package `@charmland/crush` is at 1.0.0.
- **ToS / automation risk**: **License is FSL-1.1-MIT, not OSI open source.** It is "fair source":
  you may not use it to build a competing product, and each release converts to MIT after two
  years. Shipping Crush inside a commercial load balancer is a legal question, not a technical one.
- **Gotchas**: The default onboarding pushes Hyper (Charm's paid provider), so a naive spawn will
  land on a paid model. Provider catalogue is external (charmbracelet/catwalk) and auto-updates,
  which means model ids can change under you. `crush run` silently uses a running server if one is
  up (0.5s probe), so two concurrent runs in one directory share a workspace and can contend on the
  project lock (`CRUSH_SKIP_DATADIR_LOCK` exists but is footgun-shaped).
- **Sources**: https://github.com/charmbracelet/crush (README, LICENSE),
  https://crush.charm.land/llms-full.txt, https://crush.charm.land/reference/cli-reference,
  https://crush.charm.land/server/api

## 5. Plandex

- **Name / URL / repo**: Plandex - https://github.com/plandex-ai/plandex (docs host
  `docs.plandex.ai` did not resolve today)
- **Kind**: CLI agent
- **Signup tier**: T1 self-hosted. Cloud is closed to new users.
- **Free quota**: None. MIT, 15,940 stars, latest release **`cli/v2.2.1` on 2025-07-16**, repo last
  pushed **2025-10-03**. Checked 2026-12-12.
- **Free models**: Anything OpenRouter reaches (`OPENROUTER_API_KEY`), plus Anthropic/OpenAI/Google
  keys. Also accepts a Claude Pro/Max subscription.
- **Claude access**: Yes, via your own Claude Pro/Max subscription or Anthropic key. Not free.
- **Integration surface**: **PTY only.** No ACP, no JSON stream found in the README or docs index.
  `plandex tell` is the non-interactive-ish entry point.
- **Headless invocation**: `plandex tell "implement the plan"` (add `--stop`/`-f planfile` -
  **UNVERIFIED** for v2 flag names; CLI reference is in `docs/docs/cli-reference.md` in the repo).
- **Auth storage**: Local mode keeps state in Docker/PG plus `~/.plandex-home` (**UNVERIFIED** exact
  path); API keys via env (`OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY`, ...).
- **Quota-exhausted signal**: Provider errors surfaced in the REPL. Nothing parseable.
- **Platforms + install**: macOS, Linux; **Windows only through WSL** (README says CMD/PowerShell do
  not work). `curl -sL https://plandex.ai/install.sh | bash`; self-host with Docker.
- **ToS / automation risk**: Low, but the hosted service is winding down, so plan for local only.
- **Gotchas**: **Plandex Cloud is winding down as of 2025-10-03 and no longer accepts new users**
  (their own blog link). No release in over a year, no push since Oct 2025. Treat as
  maintenance-mode; a load balancer should rank it last or drop it.
- **Sources**: https://github.com/plandex-ai/plandex (README, `docs/` listing),
  https://api.github.com/repos/plandex-ai/plandex/releases/latest

## 6. gptme

- **Name / URL / repo**: gptme - https://gptme.org - https://github.com/gptme/gptme
- **Kind**: CLI agent
- **Signup tier**: T1 (BYO key). T0 to install.
- **Free quota**: None. MIT, 4,510 stars, **v0.39.0 released 2026-12-02**, PyPI 0.39.0 uploaded
  2026-12-02, pushed 2026-12-12. Checked 2026-12-12.
- **Free models**: Any OpenAI-compatible endpoint via `OPENAI_BASE_URL` (Ollama example in the
  README: `OPENAI_BASE_URL="http://127.0.0.1:11434/v1" gptme 'hello' -m local/llama3.2:3b`),
  OpenRouter (`-m openrouter/openrouter/free`), Anthropic, subscription-backed providers
  (`gptme-auth grok-subscription`).
- **Claude access**: Via your Anthropic key or a Claude subscription bridge. Not free.
- **Integration surface**: **Headless JSON stream + ACP.** `gptme -n --output-format json` emits
  JSONL. ACP via the `gptme[acp]` extra (`pipx install 'gptme[acp]'`), which makes it a drop-in
  agent in Zed and JetBrains. The exact ACP entrypoint binary name is **UNVERIFIED** (likely
  `gptme-acp`). MCP in both directions (`gptme-mcp-server`).
- **Headless invocation**:
  `gptme -n --output-format json 'summarize the failing tests'` (JSONL on stdout)
  `git diff | gptme -n 'review this diff for bugs'`
  `gptme -r` resumes the most recent conversation.
- **Auth storage**: `~/.config/gptme/config.toml`, plugins in `~/.config/gptme/plugins`, env vars
  for keys.
- **Quota-exhausted signal**: Non-interactive **exit taxonomy** was added in v0.33.0 ("non-interactive
  exit taxonomy") - distinct exit codes for failure classes, which is exactly what a supervisor
  wants. The specific code table is **UNVERIFIED**; read `gptme --help` / docs before relying on it.
- **Platforms + install**: macOS, Linux, Windows; desktop app (AppImage/dmg/exe) since v0.32. `pipx
  install gptme`, `uv tool install gptme`, or Docker. Python `>=3.11.5,<3.16`.
- **ToS / automation risk**: Very low. Local-first, MIT, no account, no telemetry quota.
- **Gotchas**: Very fast release cadence (three minor releases in four months, with config and CLI
  churn), so pin a version. It is a general agent with a shell/Python REPL, not a repo-diff
  specialist; it will happily run commands. `gptme service init` scaffolds a systemd-driven
  autonomous loop, which is a different product shape than one-shot task execution.
- **Sources**: https://github.com/gptme/gptme (README), https://pypi.org/pypi/gptme/json

## 7. Freebuff (the Codebuff team)

- **Name / URL / repo**: Freebuff - https://freebuff.com / https://freebuff.com/cli -
  https://github.com/CodebuffAI/freebuff (Codebuff proper is https://codebuff.com,
  https://github.com/CodebuffAI/codebuff)
- **Kind**: CLI agent + desktop + browser workspace
- **Signup tier**: **T1** - free account with email/OAuth only. No credit card, no API key, no
  subscription (their words, and the site's schema.org metadata declares `price: 0 USD`).
- **Free quota**: Advertised as **free and unlimited in every country**, funded by in-app ads, "no
  monthly cap". Regions that are not supported, and VPN connections, get a **"limited mode"** that
  is still free. Checked 2026-12-12.
- **Free models**: DeepSeek V4.1 Flash (+ Fast / Efficient variants, 1M context), Solar Pro 4,
  Solar Mini 4.5, Beam 1.0, Glyph Cluster, Nemotron 3.5 Lightning, and Gemini 3.1 Flash Lite behind
  the scenes for file finding. Paid plans add GPT-6 Luna, Muse Spark 1.3, Muse Ember, Claude Haiku
  5.5 (100k), GPT-6.1 Terra.
- **Claude access**: **Claude Haiku 5.5 with 100k context on optional paid plans only.** No free
  Claude.
- **Integration surface**: **PTY/TUI only.** I read the actual argument parser
  (`cli/src/cli-args.ts`) on 2026-12-12: the CLI accepts only `--continue [id]`, `--cwd`, `--trust-agents`,
  `login`, `doctor`, `/import`. **There is no `-p`, no `--print`, no `--json`, no ACP.**
- **Headless invocation**: None. `freebuff` opens an Ink React TUI. The only automation affordance
  is `--trust-agents` (loads `.agents` and `mcp.json` without the trust prompt, explicitly "for
  CI") plus `--continue <conversation-id>`, which implies you can resume a conversation
  non-interactively but still must drive the TUI to submit a prompt. **Driving this safely needs a
  PTY.**
- **Auth storage**: config dir overridable with `FREEBUFF_CONFIG_DIR`; tokens handled by
  `cli/src/utils/auth-token-store.ts` (JSON on disk under that dir). Default path **UNVERIFIED**
  (likely `~/.freebuff` or the XDG config dir).
- **Quota-exhausted signal**: No documented error. The observable proxy is the **mode shown in the
  picker**: "full access" vs "limited access", with limited access defaulting to *DeepSeek V4.1
  Flash Efficient*. When a premium model is busy, it "answers on DeepSeek V4.1 Flash rather than
  making you wait" - i.e. **silent model downgrade**, which freecode must detect by reading the
  transcript or the picker state.
- **Platforms + install**: macOS, Windows, Linux (CLI + desktop), iOS, Android, web.
  `npm install -g freebuff` (npm `freebuff` 0.2.39; the `codebuff` package is 1.0.689).
- **ToS / automation risk**: **High, but non-obvious.** The product is ad-funded: their own data
  notice says "Some models and features collect limited data for advertising, AI training, and
  sharing or selling with third parties." Driving it as a headless worker is not forbidden by
  anything I could find, but it is monetised by ads rendered *in the app*, so a PTY-driven
  headless workload earns them nothing. Expect this to be clamped down. **UNVERIFIED** whether the
  ToS forbids scripted use.
- **Gotchas**: This is the single most generous free coding agent found in this lane, and the least
  automatable. It is 9 specialised subagents behind one account, model choice is server-side, and
  it will downgrade models without telling you. Claude Haiku 5.5 is the only Claude path and it is
  paid. The open-source part (Apache-2.0, 14,661 stars) is the **client/agent framework**; the
  model service is proprietary and the repo `freebuff-private` is referenced in the npm metadata.
- **Sources**: https://github.com/CodebuffAI/freebuff (README,
  `cli/src/cli-args.ts`, `cli/src/utils/env.ts`), https://freebuff.com/cli, https://freebuff.com/,
  https://freebuff.com/llms.txt, `npm view freebuff`

## 8. Kode CLI (shareAI-lab)

- **Name / URL / repo**: Kode CLI - https://github.com/shareAI-lab/Kode-CLI
- **Kind**: CLI agent
- **Signup tier**: T1 (BYO key). T0 to install.
- **Free quota**: None. Apache-2.0, 5,239 stars, npm `@shareai-lab/kode` **2.2.1**, pushed
  2026-11-02. No GitHub releases (npm-only distribution). Checked 2026-12-12.
- **Free models**: Claude, GPT, Gemini, DeepSeek, OpenRouter, plus "OpenAI-compatible" custom
  providers (README lists this explicitly) and Groq-style endpoints.
- **Claude access**: Your own Anthropic key. No free Claude.
- **Integration surface**: **ACP native, and unusually complete.** Two entrypoints: `kode-acp` and
  `kode --acp`. Supports `initialize`, `session/new`, `session/prompt`, `session/cancel`,
  `session/update`, **`session/load` with history replay**, `session/set_mode` mapped to Kode
  permission modes (`default`, `acceptEdits`, `plan`, `dontAsk`, `bypassPermissions`), resource
  blocks, and MCP servers supplied by the client over stdio/HTTP/SSE. Emits proper
  `ToolCallContent.type="diff"` for Write/Edit/MultiEdit, so a client can render diffs.
- **Headless invocation**: `kode -p "explain this function" path/to/file.js` (print mode);
  `kode-acp` for ACP; `toad acp "kode-acp"` as a worked example.
- **Auth storage**: `~/.kode/` (config, agents, skills, and
  `~/.kode/<project-slug>/acp-sessions/<sessionId>.json` for ACP sessions). Override with
  `KODE_CONFIG_DIR` - ideal for per-engine credential isolation.
- **Quota-exhausted signal**: Provider error comes back as an ACP prompt error or a non-zero exit
  from `-p`. ACP defines `auth_required` for credential problems; quota is not distinguished from
  other provider failures - **UNVERIFIED** exact strings.
- **Platforms + install**: macOS, Linux, Windows. `npm install -g @shareai-lab/kode`; aliases
  `kwa`, `kd`.
- **ToS / automation risk**: Low. Apache-2.0, local execution, no hosted quota.
- **Gotchas**: Small team, npm-only releases, and the README's own framing ("post-human
  workflows") is marketing, not engineering. The ACP implementation is the best-documented of any
  small harness here - including `session/load` replay and diff content - which makes it a strong
  freecode target. stdout is protocol-only in ACP mode (logs go to stderr), as required.
- **Sources**: https://github.com/shareAI-lab/Kode-CLI (README, `docs/acp.md`),
  `npm view @shareai-lab/kode`

## 9. Pi (badlogic / earendil-works)

- **Name / URL / repo**: Pi - https://pi.dev - **https://github.com/earendil-works/pi** (formerly
  `badlogic/pi-mono`; the monorepo now contains `@earendil-works/pi-coding-agent`, `pi-ai`,
  `pi-agent-core`, `pi-tui`, `chord`)
- **Kind**: CLI agent + SDK
- **Signup tier**: T1 (BYO key or subscription login).
- **Free quota**: None. MIT, **126,883 stars** (largest in this lane after OpenCode and Codex),
  **v1.10.0 on 2026-12-11**, npm `@earendil-works/pi-coding-agent` **1.10.0**, pushed 2026-12-12.
  Checked 2026-12-12.
- **Free models**: Any provider through `pi-ai` (OpenAI, Anthropic, Google, etc.), plus custom
  OpenAI-compatible endpoints via `models.json` `baseUrl` + `api: "openai-completions"`. Includes
  Azure/Foundry wiring and OpenRouter regional endpoints.
- **Claude access**: Your own Anthropic key/subscription. No free Claude.
- **Integration surface**: **Three machine surfaces, no ACP.** (a) `--mode json` = JSONL events on
  stdout. (b) **`--mode rpc` = a JSONL JSON-RPC-ish protocol over stdin/stdout** - a client can
  send commands and receive events until shutdown. (c) A TypeScript SDK (`pi-coding-agent` as a
  library) and `pi-ai`. There is no ACP anywhere in the docs.
- **Headless invocation**:
  `pi -p "Summarize this repository"` (final text only)
  `pi --mode json "Inspect this repository" > events.jsonl`
  `pi --mode rpc` (drive it as a long-lived process)
  `pi --model sonnet:high --tools read,grep,find,ls -p "Review this project"`
- **Auth storage**: `~/.pi/agent` (settings, auth, models, sessions); override with
  `--agent-dir <dir>` or `PI_CODING_AGENT_DIR` - excellent for isolation. `pi auth login <provider>`,
  `pi auth print-api-key`, `pi auth print-bearer-token` (useful for probing credentials without
  running a task).
- **Quota-exhausted signal**: In `--mode json` every failure is a stream event; in `-p` it is a
  non-zero exit. Exact event/exit vocabulary is **UNVERIFIED**; read `docs/json.md` and
  `docs/cli-integration.md` before wiring failover.
- **Platforms + install**: macOS, Linux, Windows (and ARM64/x86-64 on Nix). `curl -fsSL
  https://pi.dev/install.sh | sh`; Windows `powershell -c "irm https://pi.dev/install.ps1 | iex"`;
  `npm install -g --ignore-scripts @earendil-works/pi-coding-agent`; `nix run
  github:earendil-works/pi/stable`. Requires Node 22.19+.
- **ToS / automation risk**: Low. MIT, local, no account.
- **Gotchas**: **No permission system.** The README states plainly that Pi runs with the
  permissions of the launching user and suggests containers/`Gondolin`. A load balancer spawning Pi
  unattended is therefore a sandboxing problem for freecode to solve. It also deliberately omits
  subagents and plan mode, so it is a lean engine that needs more prompting discipline than most.
  Session IDs are per-directory and must start/end alphanumeric.
- **Sources**: https://github.com/earendil-works/pi (README),
  `packages/coding-agent/docs/cli.md`, `docs/rpc.md`, `docs/providers.md`, `npm view`

## 10. Letta Code

- **Name / URL / repo**: Letta Code - https://docs.letta.com - https://github.com/letta-ai/letta-code
- **Kind**: CLI agent (+ cloud agents, messaging channels)
- **Signup tier**: T1, and **T0 possible**: on first launch you choose "sign in with Letta" or
  "proceed locally". Local backend needs no Letta account, just a model key.
- **Free quota**: None. Apache-2.0, 4,004 stars, **v0.34.98 (2026-12-08)**, npm
  `@letta-ai/letta-code` **1.0.0**, pushed 2026-12-12. Checked 2026-12-12.
- **Free models**: Whatever you `/connect`: OpenAI/ChatGPT, Anthropic, Z.ai coding plan, etc.
- **Claude access**: Your own key / Claude subscription. No free Claude.
- **Integration surface**: **Headless print mode, no ACP.** Documented as "headless message"
  (`letta -p`). No ACP server mode found in the README or command docs.
- **Headless invocation**:
  `letta -p "fix the failing test"`
  `letta -p --agent <agent-id> --computer "work-laptop" "hello from that machine"`
  `letta --backend local` (one-off override; `letta backend local` persists it).
- **Auth storage**: `~/.letta` (agents, skills, memory repo). Local backend keeps state on disk;
  Cloud keeps agent memory/identity server-side. `LETTA_CODE_PRESERVE_CLOUD_SYSTEM_PROMPT=1`.
- **Quota-exhausted signal**: Provider error surfaces in print mode as a non-zero exit; Cloud
  returns HTTP errors. MemFS/context operations can fail independently of the model - a supervisor
  should not read every failure as quota.
- **Platforms + install**: macOS, Linux, Windows. `npm install -g @letta-ai/letta-code`, or
  `uv tool install letta` / `pipx install letta`. Do not use `sudo` (breaks self-update).
- **ToS / automation risk**: Low for local backend. Cloud backend is a hosted product with its own
  terms; also note the GitHub Action (`letta-code-action`) exists, so CI automation is sanctioned.
- **Gotchas**: The default is **Letta Cloud**, and cloud-managed system prompts are rewritten on
  resume, which makes runs non-reproducible across machines unless you force `--backend local`.
  Memory blocks and "self-improvement" mean two identical prompts can behave differently over time
  - bad for benchmarking, fine for long-lived assistants. AgentFile import/export was removed, so
  old export/import flows in docs are stale.
- **Sources**: https://github.com/letta-ai/letta-code (README), `npm view @letta-ai/letta-code`,
  https://api.github.com/repos/letta-ai/letta-code/releases/latest

## 11. Every Code (just-every/code)

- **Name / URL / repo**: Every Code - https://github.com/just-every/code
- **Kind**: CLI agent (fork of OpenAI Codex CLI)
- **Signup tier**: T1 (BYO key or ChatGPT login inherited from Codex).
- **Free quota**: None. Apache-2.0, 4,061 stars, **v0.6.196 (2026-09-29)**, npm `@just-every/code`
  **0.6.196**, pushed 2026-10-29. Checked 2026-12-12.
- **Free models**: `OPENAI_BASE_URL` accepts any OpenAI-compatible chat **or** Responses endpoint
  (`OPENAI_WIRE_API=chat|responses`). The README's pitch is "Orchestrate agents from OpenAI,
  Claude, Gemini or any provider."
- **Claude access**: Only via your own Anthropic credentials through a compatible gateway. No free
  Claude.
- **Integration surface**: **Headless text + JSON config output, no ACP.** Codex's `exec` shape is
  inherited but the docs only show the flag form below.
- **Headless invocation**:
  `code --no-approval "run tests and fix any failures"`
  `code --read-only "analyze code quality and generate report"`
  `code --config output_format=json "list all TODO comments"`
- **Auth storage**: `~/.code/config.toml` (and `~/.code/auth.json`); `CODE_HOME` overrides the
  directory. **Also reads `~/.codex/`** for backwards compatibility.
- **Quota-exhausted signal**: Inherited from Codex: API error text on stderr and non-zero exit.
  **UNVERIFIED** exact strings for this fork.
- **Platforms + install**: macOS, Linux, Windows. Distribution is via npm
  `@just-every/code` (binary `code`); release tarballs on GitHub.
- **ToS / automation risk**: Low, but it reuses ChatGPT/Codex OAuth if present, so account terms of
  the *upstream* provider apply.
- **Gotchas**: **Name collision.** It installs a binary called `code`, which clashes with VS Code's
  `code` on PATH. It also reads `~/.codex/`, so it will silently pick up a real Codex install's
  credentials and config - good for convenience, terrible for credential isolation. The README
  warns that if Codex breaks after using Every Code, delete `~/.codex/config.toml`: this fork
  writes state that the original cannot read.
- **Sources**: https://github.com/just-every/code (README),
  https://api.github.com/repos/just-every/code/releases/latest, `npm view @just-every/code`

## 12. Cline

- **Name / URL / repo**: Cline - https://cline.bot - https://github.com/cline/cline
- **Kind**: IDE/editor agent + CLI + SDK
- **Signup tier**: T1 for the free model promos; T0/BYO otherwise.
- **Free quota**: Cline sells its own inference ("Cline (usage-billing)", ClinePass) and runs
  **limited-time free model promotions for users with a Cline account** (docs page "Cline Free
  Models"). No permanent free tier documented. Apache-2.0, 72,203 stars, **v4.1.28 (2026-11-26)**,
  npm `cline` **3.0.76**, pushed 2026-12-12. Checked 2026-12-12.
- **Free models**: Depends on the running promotion; the docs index confirms the page but not the
  list - **UNVERIFIED** which models are free today (lane 01 territory).
- **Claude access**: Via your own Anthropic key or a **Claude Code subscription** (Cline explicitly
  supports "Anthropic API keys or Claude Code subscription"). That is the cheapest official Claude
  path in this lane, but it is not free.
- **Integration surface**: **ACP native (`cline --acp`) + NDJSON headless (`--json`).** The ACP page
  lists exactly what survives over ACP: sign-in from the client, Plan/Act modes, model+provider
  switching, permission prompts, **session resume** (persisted conversations, `session/load`),
  images, org switching, and an auto-approve toggle.
- **Headless invocation**:
  `cline --json "List all TODO comments" | jq -r 'select(.type == "run_result") | .text'`
  `cline "prompt"` runs in **yolo mode by default**; `--auto-approve false` or `--act/--plan` opts
  out.
  `cline --acp` for ACP; `cline --acp --auto-approve true` starts every session auto-approved.
- **Auth storage**: `~/.cline/` (`data/`, logs at `~/.cline/data/logs/cline.log`); `CLINE_DIR` and
  `CLINE_DATA_DIR` override. `cline auth`; env `CLINE_API_KEY`, `CLINE_PROVIDER`, `CLINE_MODEL`.
- **Quota-exhausted signal**: JSON mode emits `{"type":"error","message":...}` **on stderr**, and
  `run_result` carries `finishReason` (`completed`, `aborted`, ...) plus `usage`. That is a clean,
  documented failover signal. Exit code is non-zero on error; `--timeout` stops the run and is
  reported as an error object.
- **Platforms + install**: macOS, Linux, Windows. `npm i -g cline`; IDE extension; SDK; Cline
  Desktop; cloud agents.
- **ToS / automation risk**: Medium. Free-model promotions are account-bound and time-limited, so
  rotating accounts is the obvious abuse path and is presumably policed. Headless CI use is
  explicitly supported (docs ship GitHub Actions samples), so single-account automation is fine.
- **Gotchas**: **`CLINE_TRUST_WORKSPACE=1` is mandatory for non-interactive runs in a folder that
  is not on the trusted list** - the CLI refuses otherwise. That single variable will break a
  naive supervisor on every fresh checkout. There is no allow/deny list for shell commands; the
  only blocking mechanism is a `PreToolUse` hook. Default yolo with a prompt means a bare
  `cline "..."` is unguarded.
- **Sources**: https://docs.cline.bot/cli/cli-reference.md, https://docs.cline.bot/usage/acp.md,
  https://docs.cline.bot/getting-started/free-models.md, https://github.com/cline/cline,
  `npm view cline`

## 13. Roo Code

- **Name / URL / repo**: Roo Code - https://roocode.com - https://github.com/RooCodeInc/Roo-Code
- **Kind**: IDE/editor agent
- **Signup tier**: T1 (BYO key or Roo Code Cloud).
- **Free quota**: Dead. **Repository archived 2026-05-15**; last release **v3.54.0, 2026-05-15**.
  24,224 stars. Checked 2026-12-12.
- **Free models**: n/a.
- **Claude access**: n/a (was BYO key only).
- **Integration surface**: **None usable.** No CLI, no ACP, no headless mode - it is a VS Code
  extension. `@roo-code/cli` **does not exist** on npm (verified: `npm view @roo-code/cli` returns
  404). The task list's "Roo Code (headless?)" resolves to: no.
- **Headless invocation**: None.
- **Auth storage**: VS Code secret storage (extension).
- **Quota-exhausted signal**: n/a.
- **Platforms + install**: VS Code / Open VSX extension (archived).
- **ToS / automation risk**: n/a; unmaintained code is a supply-chain risk.
- **Gotchas**: Do not build against it. It is archived, and its userbase migrated to Cline/Kilo.
- **Sources**: https://api.github.com/repos/RooCodeInc/Roo-Code (archived=true),
  https://api.github.com/repos/RooCodeInc/Roo-Code/releases/latest, `npm view @roo-code/cli`

## 14. Kilo CLI (Kilo Code)

- **Name / URL / repo**: Kilo - https://kilocode.ai - https://github.com/Kilo-Org/kilocode
  (CLI source lives in that monorepo; docs say "Kilo CLI 1.0 is a fork of OpenCode")
- **Kind**: CLI agent + IDE/editor agent
- **Signup tier**: T1. T0 for the binary; Kilo Gateway free models are the hook (lane 01).
- **Free quota**: Kilo Gateway offers free models with an account; the CLI itself has no quota. MIT,
  28,291 stars, npm `@kilocode/cli` **7.8.40**, release **v7.8.40 (2026-11-27)**, pushed
  2026-12-12. Checked 2026-12-12.
- **Free models**: Any of hundreds via `/connect`, plus custom models under
  `provider.<id>.models`, plus Kilo Gateway's free rotation.
- **Claude access**: Yes, through Kilo Gateway if you have credits/promo, or your own Anthropic
  key. No documented free Claude.
- **Integration surface**: **ACP native (`kilo acp start`) + headless with JSON (`kilo run --format
  json`) + HTTP server (`kilo serve`) + export/import JSON.** This is the richest CLI surface in
  the lane.
- **Headless invocation**:
  `kilo run --auto "Implement feature X"`
  `kilo run "msg" --auto --format json`
  `kilo --continue` / `kilo -c`
  Exit codes are documented: **0 success, 124 timeout, 1 error**. A run that ends without an
  assistant message also exits 1 with the stderr text `run ended without an assistant message`.
- **Auth storage**: `~/.config/kilo/kilo.json[c]` (also reads legacy `opencode.json[c]`),
  project `./kilo.json[c]` or `./.kilo/`, `kilo auth` for credentials. Telemetry off via
  `KILO_TELEMETRY_LEVEL=off`.
- **Quota-exhausted signal**: Provider error → exit 1 with the provider message on stderr; with
  `--format json` the error is a final error record. Auto-rejected permission requests also exit 1
  with a diagnostic naming the cause (`pass --auto` in automation). Gateway quota errors are not
  specifically classified - **UNVERIFIED**.
- **Platforms + install**: macOS, Linux, Windows (a `-baseline` build exists for CPUs without AVX;
  without it the CLI dies with `Illegal instruction`). `npm install -g @kilocode/cli`; `kilo upgrade`.
- **ToS / automation risk**: Low for BYO. `--auto` is sanctioned for CI. Gateway free usage will
  have its own terms.
- **Gotchas**: It is an OpenCode fork, so `kilo.jsonc` and OpenCode config share a schema but **Kilo
  no longer falls back to `.opencode` config dirs** - a migration step is required. `{env:VAR}` is
  only resolved in *trusted* config (global, `KILO_CONFIG`, MDM), deliberately, so a project-level
  config cannot exfiltrate secrets to an attacker-controlled `baseURL`; freecode must therefore
  inject provider config globally or via env, not in the repo. Also forks from OpenCode inherit its
  release churn.
- **Sources**: https://kilocode.ai/docs/cli, https://github.com/Kilo-Org/kilocode,
  `npm view @kilocode/cli`

## 15. Continue (CLI `cn`)

- **Name / URL / repo**: Continue - https://docs.continue.dev - https://github.com/continuedev/continue
- **Kind**: CLI agent + IDE/editor agent
- **Signup tier**: T1 (BYO key). **No account required at all** after the 2.0.0 release, which
  removed authentication and anonymous telemetry.
- **Free quota**: None. Apache-2.0, 36,662 stars, npm `@continuedev/cli` **1.5.47**, pushed
  2026-12-09. **The repository is read-only and no longer actively maintained** (README states it
  explicitly); 2.0.0 was the final release of the VS Code extension, CLI and JetBrains plugin.
  Checked 2026-12-12.
- **Free models**: Any OpenAI-compatible provider via `config.yaml` (OpenRouter, Ollama, vLLM,
  LM Studio, etc.).
- **Claude access**: Your own key. No free Claude.
- **Integration surface**: **Headless with JSON output, plus an HTTP server.** No ACP.
  `cn -p` is a real TTY-less mode: the CLI "will not attempt to read stdin or initialize the
  interactive UI when running in headless mode with a supplied prompt" - that is unusually
  well-behaved for a supervisor.
- **Headless invocation**:
  `cn -p "Analyze the code" --format json`
  `cn -p "Write a README" --silent`
  `echo "Review this code" | cn -p`
  `cn ls --json` (session list), `cn --resume`, `cn serve` (HTTP server mode).
- **Auth storage**: `~/.continue/` (config + sessions); `--config <path>` selects an agent config;
  keys via env or `config.yaml`.
- **Quota-exhausted signal**: `--format json` emits a structured result; failures are non-zero
  exits. Exact error object shape **UNVERIFIED**.
- **Platforms + install**: macOS, Linux, Windows. `npm i -g @continuedev/cli`; `cn` on PATH; also
  Docker (`docker run --rm my-image cn -p "..."`).
- **ToS / automation risk**: Lowest in the lane - no auth, no telemetry, Apache-2.0, and the code is
  frozen.
- **Gotchas**: **Unmaintained.** Frozen is good for stability and bad for model support: new
  providers/models need manual config. Its final release deliberately stripped auth, so there is no
  account to be rate-limited on - freecode must always supply a key.
- **Sources**: https://raw.githubusercontent.com/continuedev/continue/main/README.md,
  https://raw.githubusercontent.com/continuedev/continue/main/extensions/cli/README.md,
  `npm view @continuedev/cli`

## 16. OpenCode

- **Name / URL / repo**: OpenCode - https://opencode.ai - **https://github.com/anomalyco/opencode**
  (org renamed from `sst/opencode`; default branch `dev`)
- **Kind**: CLI agent (+ desktop app, web/serve mode)
- **Signup tier**: **T0-T1.** The binary needs no account. Free models come from OpenCode Zen
  (account needed for the free tier - see the observed signal in `00-observed-signals.md`).
- **Free quota**: Zen free models have a per-workspace bucket; a 12-session burst exhausted it in
  ~2 minutes on 2026-12-12. Exact prefixes to match: `Free usage limit reached`. MIT, **232,603
  stars**, **v2.5.1 (2026-12-09)**, npm **`@opencode/cli` 2.5.1**. Note the package rename: the old
  `opencode-ai` npm package is the V1 line, still at 1.19.6. Checked 2026-12-12.
- **Free models**: Whatever Zen exposes free (lane 01 owns the list), plus any provider via
  `/connect`, plus OpenAI-compatible custom endpoints and LiteLLM/Portkey/Kong gateways.
- **Claude access**: Only via your own key or OpenCode Go subscription. Note `/connect` can use a
  **ChatGPT Plus/Pro plan** as a provider.
- **Integration surface**: **ACP native (`opencode acp`) + NDJSON headless (`opencode run --format
  json`) + HTTP server (`opencode serve`, `opencode api`) + session export/import.** ACP docs are a
  full protocol reference (transport, capabilities, sessions, cancellation, additional
  directories, config options, prompt content, permissions, questions, compaction, child sessions,
  retry status). Auth failures return ACP's `auth_required`.
- **Headless invocation**:
  `opencode run --format json "List the TODO comments"`
  `opencode run --model anthropic/claude-sonnet-5-5 --standalone --auto "Fix the failing test"`
  `opencode run --continue "Now handle the expired case"` / `--session ses_4f2a1c`
  `opencode run --archived "Review this diff"` (keeps CI runs out of the inbox)
- **Auth storage**: `opencode auth login` / `opencode auth list --format json`; credentials can be
  exported and imported (`opencode auth export anthropic > credentials.json`). Config in
  `~/.config/opencode/opencode.jsonc` and project `opencode.jsonc`. Exact on-disk credential path in
  V2 is **UNVERIFIED** (V1 used `~/.local/share/opencode/auth.json`).
- **Quota-exhausted signal**: The observed string is
  > `Free usage limit reached. This workspace has OpenCode Go: switch to an OpenCode Go model to keep going...`

  Match the stable prefix `Free usage limit reached`. It arrives as a model/provider error, so in
  `--format json` it appears as an error event; in ACP as a prompt error.
- **Platforms + install**: macOS, Linux, Windows (desktop app too). `curl -fsSL
  https://opencode.ai/v2/install | bash` → `$HOME/.opencode/bin`; `npm i -g @opencode/cli@latest`;
  `brew install anomalyco/tap/opencode-v2`; pacman, mise, nix.
- **ToS / automation risk**: Medium. The free bucket is per workspace/account and explicitly
  upsells a paid plan; parallel fan-out is the thing it throttles. Automated use of your own
  account is fine; account rotation is not.
- **Gotchas**: V1→V2 is a hard break (package name, `opencode.jsonc`, `run --format json`). By
  default every client shares **one background server per user**, which owns sessions and tool
  execution - two spawned `opencode run` processes are not isolated; use `--standalone` for a
  private server per run. That single default is the biggest reproduction bug for a load balancer.
- **Sources**: https://github.com/anomalyco/opencode (README), https://opencode.ai/docs/cli/,
  https://opencode.ai/docs/cli/commands/, https://opencode.ai/docs/cli/acp/,
  https://opencode.ai/docs/providers/, `npm view @opencode/cli`

## 17. Qwen Code

- **Name / URL / repo**: Qwen Code - https://qwenlm.github.io/qwen-code-docs -
  https://github.com/QwenLM/qwen-code
- **Kind**: CLI agent (fork of Gemini CLI)
- **Signup tier**: T1 with Qwen OAuth (free daily requests - lane 02 owns the numbers); T0 for
  install.
- **Free quota**: The harness has none; **Qwen OAuth does**. Apache-2.0, 31,324 stars, npm
  `@qwen-code/qwen-code` **0.29.10**, pushed 2026-12-12. Checked 2026-12-12.
- **Free models**: Qwen3-Coder family via OAuth/DashScope, plus any OpenAI-compatible provider and
  the Model Providers config.
- **Claude access**: No. Anthropic keys can be configured but nothing is free.
- **Integration surface**: **ACP native (`qwen --acp`) + headless JSON/stream-JSON + HTTP/SSE daemon
  (`qwen serve`) with an ACP bridge.** The most supervisor-friendly surface in this lane: run-level
  budgets, structured events, and a typed event schema.
- **Headless invocation**:
  `qwen -p "Review this patch" --output-format stream-json`
  `qwen -p "..." --output-format json` (array of message objects, incl. `session_start`)
  `qwen --resume <session-uuid> -p "Apply the follow-up refactor"` / `qwen --continue -p "..."`
  Budgets: `--max-wall-time`, `--max-tool-calls`, `--max-session-turns`.
  Persistent goal mode: `qwen -p "/goal Finish the release checklist"`.
- **Auth storage**: `~/.qwen/` (settings, OAuth credentials - exact file name **UNVERIFIED**);
  `.env` and provider env vars.
- **Quota-exhausted signal**: `--output-format stream-json` emits an error event; `qwen serve`
  exposes an error taxonomy ("Error Taxonomy & Remediation" in the daemon docs). Qwen's free-tier
  429 text is a lane 02/09 question - **UNVERIFIED** here.
- **Platforms + install**: macOS, Linux, Windows. `npm install -g @qwen-code/qwen-code`; also
  available through the ACP Registry, VS Code, JetBrains, Zed.
- **ToS / automation risk**: Medium. Free OAuth quota is account-bound; the docs ship GitHub Actions
  integration, so single-account CI is expected and fine.
- **Gotchas**: ACP is now the *recommended* Zed integration (`args: ["--acp"]`), so the flag is
  stable, but daemon mode is labelled experimental and has two modes (`qwen serve` headless vs
  `qwen --serve` co-hosted TUI). Goal continuation segments deliberately do **not** count against
  `--max-session-turns`, so a `--max-wall-time` cap is mandatory for a supervisor.
- **Sources**: https://github.com/QwenLM/qwen-code (README),
  https://qwenlm.github.io/qwen-code-docs/en/users/features/headless/,
  https://qwenlm.github.io/qwen-code-docs/en/users/integration-zed/,
  https://qwenlm.github.io/qwen-code-docs/en/users/qwen-serve/, `npm view @qwen-code/qwen-code`

## 18. Nanocoder

- **Name / URL / repo**: Nanocoder - https://github.com/Nano-Collective/nanocoder
- **Kind**: CLI agent
- **Signup tier**: T1 (BYO key). T0 to install.
- **Free quota**: None. **MIT** (LICENSE.md, "Copyright (c) 2026 Nano Collective" - GitHub's
  license detector says NOASSERTION, but the file is plain MIT). 2,605 stars, npm
  `@nanocollective/nanocoder` **1.32.0**, **v1.32.0 (2026-11-04)**, pushed 2026-12-12. Checked
  2026-12-12.
- **Free models**: OpenRouter (incl. free), Ollama, and any OpenAI-compatible provider.
- **Claude access**: Your own key. No free Claude.
- **Integration surface**: **ACP native (`nanocoder --acp`), and the most complete ACP feature list
  I found in a small harness**: `session/new`, `session/load`, `session/resume`, `session/close`,
  `session/set_config_option` (per-session provider+model), modes exposed as ACP session modes
  (`normal`, `auto-accept`, `yolo`, `plan`, `architect`), client-supplied MCP servers scoped to one
  session, `_meta` extensions for approval policy, disabled tools, model fallback, retention, plus
  ACP `ask_user` mapped to selectable buttons.
- **Headless invocation**:
  `nanocoder run "analyze src/app.ts" --provider openrouter --model google/gemini-3.1-flash`
  `nanocoder --mode plan run "audit the auth module"`
  `nanocoder --acp` (JSON-RPC over stdio; the client becomes the UI)
  `nanocoder review 42` / `nanocoder worktree 42` for PR review in an isolated worktree.
- **Auth storage**: `agents.config.json` (project + global), `.mcp.json`, preferences; storage
  diagnostics available in-docs. Exact global dir **UNVERIFIED** (likely `~/.config/nanocoder/`).
- **Quota-exhausted signal**: ACP: prompt error. `run`: non-zero exit. Tool failures settle as
  `failed` tool calls with real status, so a supervisor can distinguish "model failed" from "tool
  failed" - good.
- **Platforms + install**: macOS, Linux, Windows. `npm install -g @nanocollective/nanocoder`;
  Homebrew; Nix flakes.
- **ToS / automation risk**: Very low. Community collective, MIT, local.
- **Gotchas**: Small project (2.6k stars) with very fast doc churn. Its ACP mode is explicitly the
  transport used by its own VS Code sidebar, so it is exercised. The legacy `--vscode` WebSocket
  companion is a *different* mode; do not confuse them.
- **Sources**: https://github.com/Nano-Collective/nanocoder (README, `docs/features/acp.md`,
  `docs/features/commands.md`, `LICENSE.md`), `npm view @nanocollective/nanocoder`

## 19. Open Interpreter

- **Name / URL / repo**: Open Interpreter - https://www.openinterpreter.com -
  https://github.com/openinterpreter/openinterpreter
- **Kind**: CLI agent
- **Signup tier**: T1 (BYO key). T0 to install.
- **Free quota**: None. Apache-2.0, 69,060 stars, **`rust-v0.0.71` (2026-12-07)**, pushed
  2026-12-12. Checked 2026-12-12.
- **Free models**: "Provider agnostic: OpenAI, Anthropic, a local model, or anything else." Also
  **any OpenAI-compatible endpoint via Chat Completions**: `interpreter --chat-completions` or
  `interpreter exec --chat-completions`. That flag is the important one for freecode, because it
  means weak/free providers work without needing the Responses API.
- **Claude access**: Your own key. No free Claude.
- **Integration surface**: **ACP native (`interpreter acp`) + Codex-exec-compatible protocol +
  `interpreter exec`.** It deliberately mirrors Codex: `new Codex({ codexPathOverride:
  "interpreter" })` is a documented one-line swap, and the repo ships
  `scripts/test-codex-sdk-compat.sh`.
- **Headless invocation**:
  `interpreter exec "add a /health endpoint that returns the build sha"` (Codex exec shape)
  `interpreter exec --chat-completions "..."` (any OpenAI-compatible provider)
  `interpreter resume --last`
  `interpreter acp` for ACP clients.
- **Auth storage**: `~/.openinterpreter` (config + runtime/session state - the README is explicit
  that only product-specific state lives there, and shared state stays in `AGENTS.md`,
  `.agents/skills`, MCP, ACP).
- **Quota-exhausted signal**: Codex-compatible exit/stream semantics from `exec`. Exact error
  vocabulary **UNVERIFIED**.
- **Platforms + install**: macOS, Linux, Windows with native sandboxing. Rust binary (install
  script / release artifacts). **The PyPI package `open-interpreter` 0.4.3 is the legacy Python
  version** - do not confuse it with the current Rust product.
- **ToS / automation risk**: Low. Apache-2.0, local, explicit Codex/ACP portability goals.
- **Gotchas**: The project performed a full product pivot (Python code-interpreter → Rust coding
  agent built on Codex). Every blog post or tutorial older than ~2026 describes a different
  product. Ships a "QA skill" that drives a real browser (`agent-browser`, `trycua`), which means a
  spawned session may open windows. Best-in-class portability story for freecode (shared
  `AGENTS.md`, shared `.agents/skills`).
- **Sources**: https://github.com/openinterpreter/openinterpreter (README),
  https://api.github.com/repos/openinterpreter/openinterpreter/releases/latest,
  https://pypi.org/pypi/open-interpreter/json

## 20. SWE-agent / mini-swe-agent

- **Name / URL / repo**: SWE-agent - https://swe-agent.com - https://github.com/SWE-agent/SWE-agent
- **Kind**: CLI agent (benchmark-oriented batch runner)
- **Signup tier**: T1 (BYO key). T0 to install.
- **Free quota**: None. MIT, 20,971 stars, **v1.1.0 (2025-05-22)**, but the repo is still pushed
  (2026-12-08). Checked 2026-12-12.
- **Free models**: Any LiteLLM model string, so OpenRouter free models and local servers work.
- **Claude access**: Your own key. No free Claude.
- **Integration surface**: **Headless batch only. No ACP, no interactive agent.** Trajectories are
  JSON `.traj` files written to an output directory; that is your machine-readable surface.
- **Headless invocation**:
  `sweagent run --agent.model.name=<model> --env.repo.github_url=<url> --problem_statement.text="..."`
  `sweagent run-batch --config <yaml>` (many issues)
  `sweagent run-replay <traj>` (deterministic replay - very useful for regression-testing freecode's
  failover logic)
- **Auth storage**: config YAML (`~/.sweagent/` or repo `config/`), keys via env.
- **Quota-exhausted signal**: LiteLLM exception in the run log; batch runner records per-instance
  failure in the output JSON. Nothing purpose-built.
- **Platforms + install**: macOS, Linux (Docker required for the execution environment). `pip
  install sweagent` (PyPI `sweagent` reports 0.0.1 as `info.version` - the real versions ship via
  git tags), or `uv`/`pipx` from the repo.
- **ToS / automation risk**: Low. MIT, academic provenance (NeurIPS 2024).
- **Gotchas**: It is built for SWE-bench-style issue statements, not "do this task in my repo": the
  problem-statement input and Docker env are mandatory overhead. `mini-swe-agent` is the lighter
  100-line variant in the same repo and is a much better fit for a load-balancer engine. Do not
  expect a chat loop.
- **Sources**: https://github.com/SWE-agent/SWE-agent (README, `docs/usage/cli.md`),
  https://swe-agent.com/latest/, https://api.github.com/repos/SWE-agent/SWE-agent/releases/latest

## 21. Smol developer

- **Name / URL / repo**: smol developer - https://github.com/smol-ai/developer
- **Kind**: CLI agent (Python library)
- **Signup tier**: T1 (BYO key).
- **Free quota**: None. MIT, 12,165 stars, **last pushed 2024-04-07**. Effectively dead. Checked
  2026-12-12.
- **Free models**: OpenAI only by default; forks add others.
- **Claude access**: No.
- **Integration surface**: **Library + one-shot CLI.** `python main.py "<prompt>"` writes a
  `main.py`/project scaffold. No ACP, no JSON stream, no sessions.
- **Headless invocation**: `python main.py "a web app that ..."` (after `pip install -r
  requirements.txt`).
- **Auth storage**: `OPENAI_API_KEY` env only.
- **Quota-exhausted signal**: Python exception, non-zero exit.
- **Platforms + install**: Any OS with Python; no packaging (clone + pip).
- **ToS / automation risk**: Low but unmaintained (2.5 years).
- **Gotchas**: It is a scaffolding experiment, not a coding agent: it cannot read an existing repo
  meaningfully. Historical value only; do not ship it.
- **Sources**: https://api.github.com/repos/smol-ai/developer, https://github.com/smol-ai/developer

## 22. AutoCodeRover

- **Name / URL / repo**: AutoCodeRover - **repository no longer exists**:
  `https://api.github.com/repos/AutoCodeRover/AutoCodeRover` returns **404** (checked 2026-12-12).
  The GitHub search API surfaces only forks and paper-replication repos (e.g.
  `seekayel/auto-code-rover-action`, archived; `ushadadi/AutoCodeRover`). It was a research project
  from NUS (Apache-2.0 at the time).
- **Kind**: CLI agent (research)
- **Signup tier**: T1.
- **Free quota**: None.
- **Free models**: n/a.
- **Claude access**: n/a.
- **Integration surface**: Was Python CLI + Docker; **cannot be verified because the source is
  gone.**
- **Headless invocation**: UNVERIFIED (upstream deleted).
- **Auth storage**: UNVERIFIED.
- **Quota-exhausted signal**: UNVERIFIED.
- **Platforms + install**: UNVERIFIED.
- **ToS / automation risk**: Fork-only; unknown provenance. Do not vendor.
- **Gotchas**: Treat as removed from the landscape. If freecode needs SWE-bench-style fixing, use
  SWE-agent/mini-swe-agent instead.
- **Sources**: https://api.github.com/repos/AutoCodeRover/AutoCodeRover (404),
  `gh api search/repositories?q=autocoderover`

## 23. Devon

- **Name / URL / repo**: Devon - https://github.com/entropy-research/Devon
- **Kind**: CLI agent (TUI + web UI)
- **Signup tier**: T1 (BYO OpenAI/Anthropic key).
- **Free quota**: None. **AGPL-3.0**, 3,449 stars, **last pushed 2025-05-26**. Checked 2026-12-12.
- **Free models**: OpenAI, Anthropic, OpenRouter, Ollama (per README links).
- **Claude access**: Your own key.
- **Integration surface**: **PTY only** (`devon-tui`, or `npx devon-ui` for the browser UI). No
  ACP, no headless JSON.
- **Headless invocation**: Non-interactive agent mode shipped 2024-03-17 per the changelog;
  exact command **UNVERIFIED** (docs are thin and stale).
- **Auth storage**: `~/.devon/` (**UNVERIFIED**).
- **Quota-exhausted signal**: Provider errors in the TUI.
- **Platforms + install**: macOS, Linux. `pipx install devon_agent`; `npm install -g devon-tui`.
- **ToS / automation risk**: **AGPL-3.0** - if freecode links to or embeds Devon, the copyleft
  reaches your distribution. Spawning it as a separate process is the safer reading, but this is a
  legal call.
- **Gotchas**: 18 months without a push, AGPL, and a web UI that expects a browser. Rank last.
- **Sources**: https://github.com/entropy-research/Devon (README, changelog),
  https://api.github.com/repos/entropy-research/Devon

## 24. Refact

- **Name / URL / repo**: Refact - https://github.com/smallcloudai/refact
- **Kind**: IDE/editor agent + self-hosted server
- **Signup tier**: T1.
- **Free quota**: **Archived 2026-05-30.** BSD-3-Clause, 3,530 stars, last push 2026-05-30.
  Checked 2026-12-12.
- **Free models**: n/a.
- **Claude access**: n/a.
- **Integration surface**: Was a VS Code/JetBrains extension plus a self-hosted inference server.
  No CLI, no ACP.
- **Headless invocation**: None documented.
- **Auth storage**: Server config.
- **Quota-exhausted signal**: n/a.
- **Platforms + install**: Extension + Docker server (archived).
- **ToS / automation risk**: Unmaintained.
- **Gotchas**: Dead. Excluded from the engine list.
- **Sources**: https://api.github.com/repos/smallcloudai/refact (archived=true)

## 25. Tabby

- **Name / URL / repo**: Tabby - https://tabby.tabbyml.com - https://github.com/TabbyML/tabby
- **Kind**: Self-hosted completion server / IDE assistant
- **Signup tier**: T0 (self-host, no account).
- **Free quota**: **Archived 2026-06-30.** 33,941 stars. Checked 2026-12-12.
- **Free models**: Runs local models (your own GPU).
- **Claude access**: No.
- **Integration surface**: **HTTP API only** (completion/chat endpoints), plus IDE plugins. No
  agent loop, no ACP, no tool use.
- **Headless invocation**: `tabby serve` (server), then plain HTTP calls.
- **Auth storage**: `~/.tabby/` config + DB.
- **Quota-exhausted signal**: n/a (self-hosted).
- **Platforms + install**: macOS, Linux, Windows; Docker; `tabby` binary.
- **ToS / automation risk**: **License is split**: core is Apache-2.0, everything under `ee/` is
  under a separate commercial license (verified in the LICENSE file: "Content outside of the above
  mentioned directories ... is available under the Apache 2.0 license"). Archived, so moot.
- **Gotchas**: It is a code-completion server, not a coding agent. Wrong shape for freecode, and
  now unmaintained.
- **Sources**: https://api.github.com/repos/TabbyML/tabby (archived=true),
  https://raw.githubusercontent.com/TabbyML/tabby/main/LICENSE

## 26. Void

- **Name / URL / repo**: Void - https://voideditor.com - https://github.com/voideditor/void
- **Kind**: IDE/editor agent (open-source Cursor alternative, VS Code fork)
- **Signup tier**: T1 (BYO key).
- **Free quota**: None. Apache-2.0, 28,684 stars, pushed **2026-12-11** (alive). Checked
  2026-12-12.
- **Free models**: Any OpenAI/Anthropic/OpenRouter/Ollama endpoint configured in the editor.
- **Claude access**: Your own key.
- **Integration surface**: **None for a CLI supervisor.** Used as a desktop application; it can
  send requests over its own local HTTP endpoint for the desktop app, but there is no documented
  headless CLI. It also exposes `void` CLI inside the app for launching the editor.
  **UNVERIFIED**: whether that helper accepts a prompt. Treat as not headless.
- **Headless invocation**: Not available (**UNVERIFIED** negative).
- **Auth storage**: Editor settings / OS keychain.
- **Quota-exhausted signal**: n/a.
- **Platforms + install**: macOS, Windows, Linux desktop builds.
- **ToS / automation risk**: Low but not automatable.
- **Gotchas**: Listed here because the task list names it, but it is an IDE: it belongs to lane 03.
  It cannot be spawned as an engine.
- **Sources**: https://api.github.com/repos/voideditor/void

## 27. Mentat

- **Name / URL / repo**: Mentat - **repository removed.** `AbanteAI/mentat` returns 404; only
  **`AbanteAI/archive-old-cli-mentat`** survives (archived, 2,533 stars). Checked 2026-12-12.
- **Kind**: CLI agent (historical)
- **Signup tier**: T1.
- **Free quota**: None. Archived.
- **Free models**: Was OpenAI/Anthropic configurable.
- **Claude access**: No.
- **Integration surface**: Was a `mentat` CLI with `--auto` flags. **UNVERIFIED** details; the
  archived repo is the only source.
- **Headless invocation**: UNVERIFIED.
- **Auth storage**: `~/.mentat/` (**UNVERIFIED**).
- **Quota-exhausted signal**: UNVERIFIED.
- **Platforms + install**: `pip install mentat` (now unmaintained).
- **ToS / automation risk**: Abandoned code.
- **Gotchas**: Dead. Do not include.
- **Sources**: https://api.github.com/repos/AbanteAI/archive-old-cli-mentat (archived=true),
  `gh api search/repositories?q=mentat`

## 28. Sweep

- **Name / URL / repo**: Sweep - https://github.com/sweepai/sweep
- **Kind**: IDE/editor agent (pivoted to a JetBrains assistant)
- **Signup tier**: T2 (hosted product).
- **Free quota**: None documented. **License is "Sweep Enterprise Edition"** (source-available, not
  open source: the LICENSE file begins "Sweep Enterprise Edition (EE) license"). 7,698 stars, last
  push 2025-09-18. Checked 2026-12-12.
- **Free models**: n/a.
- **Claude access**: n/a.
- **Integration surface**: Hosted GitHub/JetBrains integration. No CLI, no ACP.
- **Headless invocation**: None.
- **Auth storage**: SaaS.
- **Quota-exhausted signal**: n/a.
- **Platforms + install**: SaaS / JetBrains plugin.
- **ToS / automation risk**: Source-available license restricts reuse; hosted terms apply.
- **Gotchas**: Not an engine. It is no longer the "AI GitHub issue fixer" it was in 2024.
- **Sources**: https://api.github.com/repos/sweepai/sweep,
  https://raw.githubusercontent.com/sweepai/sweep/main/LICENSE

## 29. Groq Code CLI

- **Name / URL / repo**: Groq Code CLI - https://github.com/build-with-groq/groq-code-cli
- **Kind**: CLI agent
- **Signup tier**: T1 (Groq API key). Groq's own free tier exists (lane 04).
- **Free quota**: None of its own. **MIT**, npm `groq-code-cli` **1.0.2**, binary `groq`. No GitHub
  releases. Checked 2026-12-12.
- **Free models**: Whatever your Groq key reaches (`/models` in-app); the design is Groq-only.
- **Claude access**: No.
- **Integration surface**: **PTY only.** The documented options are `-t/--temperature`,
  `-s/--system`, `-d/--debug`, `-h/--help`. There is no print mode, no JSON, no ACP.
  `npx groq-code-cli@latest`.
- **Headless invocation**: None.
- **Auth storage**: `GROQ_API_KEY` env (and a settings file for the chosen model -
  **UNVERIFIED** path).
- **Quota-exhausted signal**: Groq HTTP 429 surfaced as a TUI error. Groq's response includes
  `x-ratelimit-*` headers and `retry-after` (lane 09 owns the exact values).
- **Platforms + install**: Cross-platform Node. `npx groq-code-cli@latest`, or clone + `npm run
  build && npm link`.
- **ToS / automation risk**: Low. MIT, BYO key.
- **Gotchas**: Explicitly a **blueprint for forking**, not a product: "a project for developers
  looking to dive in". Small feature surface (no MCP config docs, no session resume in the README).
  Good hackable base, weak off-the-shelf engine.
- **Sources**: `npm view groq-code-cli` (README, license, bin), https://github.com/build-with-groq/groq-code-cli

## 30. RA.Aid

- **Name / URL / repo**: RA.Aid - https://docs.ra-aid.ai - https://github.com/ai-christianson/RA.Aid
- **Kind**: CLI agent (LangGraph, optional Aider backend)
- **Signup tier**: T1 (BYO key).
- **Free quota**: None. Apache-2.0, 2,222 stars, **v0.30.2 (2025-05-07)**, pushed 2026-01-30.
  Checked 2026-12-12.
- **Free models**: `OPENAI_API_BASE` accepts any OpenAI-compatible endpoint; separate
  `--research-provider/--research-model` and `--provider/--model` so you can put a cheap model on
  research and a strong one on edits.
- **Claude access**: Your own key. No free Claude.
- **Integration surface**: **Headless text only.** `ra-aid -m "task"` with `--research-only`,
  `--log-mode file|console`, `--log-level`, `--use-aider`, `--experimental-fallback-handler`. No
  ACP, no JSON contract documented.
- **Auth storage**: `OPENAI_API_KEY` / `OPENAI_API_BASE` env; `~/.ra-aid/` for memory
  (**UNVERIFIED** exact path).
- **Quota-exhausted signal**: LangGraph exception, non-zero exit. `--experimental-fallback-handler`
  retries after 3 consecutive identical tool failures - note this is *tool* failure, not quota, so
  it will not recover from a 429.
- **Platforms + install**: macOS, Linux, Windows (`pip install ra-aid`; `pywin32` on Windows).
- **ToS / automation risk**: Low. Apache-2.0.
- **Gotchas**: 19 months since last release. Its value is the **research→plan→implement** pipeline
  with per-stage model choice, which is genuinely useful for freecode's routing (cheap model plans,
  strong model edits). But it is stale and its Aider integration pins an old Aider.
- **Sources**: https://github.com/ai-christianson/RA.Aid (README),
  https://api.github.com/repos/ai-christianson/RA.Aid/releases/latest

## 31. Forge (tailcallhq/forgecode)

- **Name / URL / repo**: Forge - https://forgecode.dev - https://github.com/tailcallhq/forgecode
- **Kind**: CLI agent
- **Signup tier**: T1 (BYO key).
- **Free quota**: None. Apache-2.0, 7,643 stars, **v2.14.0 (2026-10-01)**, pushed 2026-12-12.
  Checked 2026-12-12.
- **Free models**: "Claude, GPT, O Series, Grok, Deepseek, Gemini and 300+ models"; any
  OpenAI-compatible provider via `OPENAI_URL` + `OPENAI_API_KEY` (the README shows Groq as a worked
  example: `OPENAI_URL=https://api.groq.com/openai/v1`).
- **Claude access**: Your own key. No free Claude.
- **Integration surface**: **Headless text only (`-p`).** No ACP, no JSON stream documented.
  Includes a ZSH plugin mode (`:` prefix) for shell integration.
- **Headless invocation**: `forge -p "Add error handling to the parse() function in lib.rs"`
- **Auth storage**: `~/.forge` (plus `forge provider` / `forge setup`). Env `OPENAI_API_KEY`,
  `OPENAI_URL`.
- **Quota-exhausted signal**: Non-zero exit; provider error text. **UNVERIFIED** specifics.
- **Platforms + install**: macOS, Linux, Windows. `curl -fsSL https://forgecode.dev/cli | sh`; npm
  and Homebrew also exist per the README.
- **ToS / automation risk**: Low. Apache-2.0, Rust binary, no account.
- **Gotchas**: Rust single-binary makes it the cheapest engine to ship and the fastest to spawn. Its
  provider config is env-var-driven and simple (`OPENAI_URL`), which is exactly what a load balancer
  wants. It is opinionated about shell integration (ZSH rc edits at `forge setup`) - skip that in a
  managed environment.
- **Sources**: https://github.com/tailcallhq/forgecode (README),
  https://api.github.com/repos/tailcallhq/forgecode/releases/latest

## 32. aichat

- **Name / URL / repo**: aichat (AIChat) - https://github.com/sigoden/aichat
- **Kind**: CLI (LLM chat + agent mode) / local OpenAI-compatible server
- **Signup tier**: T1 (BYO key). T0 to install.
- **Free quota**: None. **Dual license Apache-2.0 / MIT** (LICENSE-APACHE + LICENSE-MIT), 10,656
  stars, **v0.30.0 (2025-07-06)**, pushed 2026-02-23. Checked 2026-12-12.
- **Free models**: OpenAI, Claude, Gemini, Ollama, Groq and any OpenAI-compatible endpoint.
- **Claude access**: Your own key.
- **Integration surface**: **Headless one-shot + a local HTTP server.** `aichat -e` executes a shell
  command; `aichat --serve` exposes `POST /v1/chat/completions`, `/v1/embeddings`, `/v1/rerank` -
  i.e. aichat can act as an **OpenAI-compatible proxy in front of any provider**, which is directly
  reusable by freecode.
- **Headless invocation**: `aichat -e "list the TODO comments"` (**UNVERIFIED** whether `-e` is the
  current flag for execute; the README does not list the flags, and the docs are in `--help`), or
  drive the server: `curl localhost:8000/v1/chat/completions`.
- **Auth storage**: `~/.config/aichat/config.yaml`, `.env`/env vars per provider.
- **Quota-exhausted signal**: Provider HTTP error surfaced as an error message; the server returns
  the upstream status verbatim.
- **Platforms + install**: macOS, Linux, Windows. `brew install aichat`, `cargo install aichat`,
  `scoop`, prebuilt binaries.
- **ToS / automation risk**: Low. Local, dual-licensed.
- **Gotchas**: It is a chat CLI with function-calling "AI Agents", not a repo-editing agent: no
  diff/apply loop, no repo map. Its real value to freecode is the **built-in OpenAI-compatible
  server**, which turns any provider into a local endpoint. No release in 17 months.
- **Sources**: https://github.com/sigoden/aichat (README), `gh api repos/sigoden/aichat`

## 33. Trae Agent (ByteDance)

- **Name / URL / repo**: Trae Agent - https://github.com/bytedance/trae-agent
- **Kind**: CLI agent (research/OSS counterpart of the Trae IDE)
- **Signup tier**: T1 (BYO key).
- **Free quota**: None. **MIT**, 12,245 stars, **no GitHub releases**, pushed **2026-02-05**.
  Checked 2026-12-12.
- **Free models**: OpenAI, Anthropic, Google, OpenRouter, Doubao, plus custom `base_url` per
  provider (YAML config, `base_url: https://openrouter.ai/api/v1` shown in the README).
- **Claude access**: Your own key.
- **Integration surface**: **Headless one-shot text (`trae-cli run`) + interactive mode.** No ACP,
  no JSON stream.
- **Headless invocation**:
  `trae-cli run "Fix the bug in main.py" --provider openai --model gpt-4o`
  `trae-cli run "Add unit tests" --provider anthropic --model claude-sonnet-4-20250514`
  `trae-cli interactive`, `trae-cli show-config`
- **Auth storage**: YAML config file (project or `~/.trae`), plus env: `OPENAI_API_KEY`,
  `OPENAI_BASE_URL`, `ANTHROPIC_BASE_URL`, `GOOGLE_BASE_URL`.
- **Quota-exhausted signal**: Python exception, non-zero exit. **UNVERIFIED** structured output.
- **Platforms + install**: macOS, Linux, Windows. `pip install trae-agent`; Python 3.12+.
- **ToS / automation risk**: Low. MIT.
- **Gotchas**: Model list in the README is stale (claude-sonnet-4, gpt-4o). No release ever cut, no
  push since February. It is a research artifact; ByteDance's actual product is the closed Trae
  IDE (lane 03).
- **Sources**: https://github.com/bytedance/trae-agent (README),
  https://api.github.com/repos/bytedance/trae-agent

## 34. OpenAI Codex CLI (as an engine)

- **Name / URL / repo**: Codex CLI - https://developers.openai.com/codex -
  https://github.com/openai/codex
- **Kind**: CLI agent
- **Signup tier**: T1 (ChatGPT login or API key). Lane 02 owns the free-path question.
- **Free quota**: None from the harness. Apache-2.0, **138,059 stars**, **`rust-v0.177.3`
  (2026-12-11)**, npm `@openai/codex` **0.177.3**, pushed 2026-12-12. Checked 2026-12-12.
- **Free models**: Any OpenAI-compatible provider via `model_provider` + `OPENAI_BASE_URL` in
  `~/.codex/config.toml` (chat or Responses wire API).
- **Claude access**: No.
- **Integration surface**: **Headless JSON (`codex exec --json`) + session resume (`codex resume
  --last|<id>`) + `--output-schema`/`--output-last-message`.** No ACP in the Rust CLI itself
  (`codex-acp` is a separate Zed adapter - lane 07).
- **Headless invocation**:
  `codex exec --json "fix the failing test"`
  `codex exec --json --output-last-message out.txt "..."`
  `codex resume --last "now handle the empty case"`
  (verified in `codex-rs/exec/src/cli.rs`: `--json` with alias `--experimental-json`,
  `--output-schema`, `--output-last-message`, and `resume --last`).
- **Auth storage**: `~/.codex/` (`auth.json`, `config.toml`, `sessions/`); `CODEX_HOME` overrides.
- **Quota-exhausted signal**: API error in the JSON event stream and a non-zero exit; ChatGPT-plan
  limits surface as a 429 with plan-specific text. Exact strings are lane 09's job.
- **Platforms + install**: macOS, Linux, Windows. `npm i -g @openai/codex`; also Homebrew and
  release binaries (Rust).
- **ToS / automation risk**: Low-medium: it is your own account, and `exec` is a first-class
  automation mode.
- **Gotchas**: Two independent things are called "Codex CLI": the Rust binary and the
  `@openai/codex` npm wrapper. The fork ecosystem (Every Code, Open Interpreter) reads
  `~/.codex/`, so running several "Codex-shaped" engines on one machine causes credential and
  config collisions unless each gets its own `CODEX_HOME`.
- **Sources**: https://github.com/openai/codex (README, `codex-rs/exec/src/cli.rs`),
  https://developers.openai.com/codex/noninteractive,
  https://api.github.com/repos/openai/codex/releases/latest

## 35. kuuzuki (OpenCode fork) and the fork landscape

- **Name / URL / repo**: kuuzuki - https://github.com/moikas-code/kuuzuki. Also
  `opencode-ai/opencode` (the original OpenCode by Kujtim Hoxha, **archived 2025-09-18**, 13,954
  stars) which became **Crush** when the author joined Charm.
- **Kind**: CLI agent (fork)
- **Signup tier**: n/a - dead.
- **Free quota**: None. kuuzuki has **1 star**, no npm package (`@kuuzuki/cli` → 404). Checked
  2026-12-12.
- **Free models**: n/a.
- **Claude access**: n/a.
- **Integration surface**: Was an OpenCode fork (so ACP inherited in principle), but nothing is
  published.
- **Headless invocation**: n/a.
- **Auth storage**: n/a.
- **Quota-exhausted signal**: n/a.
- **Platforms + install**: n/a.
- **ToS / automation risk**: Unmaintained forks of fast-moving upstreams are a supply-chain risk.
- **Gotchas**: **The only OpenCode fork that matters is Kilo CLI** (entry 14), which is actively
  maintained, renames the config to `kilo.jsonc`, and reimplements the CLI surface. Everything else
  named "opencode-*" is either the archived V1 line (`opencode-ai` npm, 1.19.6) or a dead fork.
  Also: OpenCode's own README requires forks to state they are unaffiliated, so name collisions are
  expected and must not be resolved by name.
- **Sources**: https://api.github.com/repos/moikas-code/kuuzuki,
  https://api.github.com/repos/opencode-ai/opencode (archived=true), `npm view @kuuzuki/cli` (404)

---

## What this lane implies for freecode

These are the cross-cutting conclusions, not per-tool facts.

1. **ACP is now the default machine surface, not a niche.** Eight engines here speak ACP natively:
   `goose acp`, `kode-acp`, `cline --acp`, `kilo acp start`, `opencode acp`, `qwen --acp`,
   `nanocoder --acp`, `interpreter acp`. Two more get it via an extra (`gptme[acp]`). Adapters are
   no longer the main path; the "ACP via adapter" fallback in the brief is now the exception.
2. **Three different JSON shapes, so do not build one parser.** NDJSON events (Cline, OpenCode,
   Pi `--mode json`, Kilo `--format json`), a message array (Qwen `--output-format json`), and
   Codex's own JSONL (`codex exec --json`).
3. **Pi's `--mode rpc` is the sleeper.** A long-lived JSONL command/event process is strictly better
   than respawning for latency, and it needs no ACP client implementation.
4. **Two engines have no machine surface at all and the two most valuable ones are among them.**
   Freebuff (the most generous free models in the market) and Groq Code CLI are TUI-only. Freebuff's
   arg parser proves it: `--continue`, `--cwd`, `--trust-agents` and nothing else. Driving those
   means a PTY, which is the fragile path the brief wants last.
5. **The landscape consolidated in 2026 and the graveyard is large.** Archived or deleted today:
   Roo Code, Continue (read-only), Refact, Tabby, `opencode-ai/opencode`, AutoCodeRover (deleted),
   Mentat (deleted), Smol developer (2024), Sweep (license pivot), kuuzuki. Plandex's cloud is
   winding down. OpenHands' CLI is deprecated in favour of an app that is an ACP *client*.
   A "list every harness" strategy must not assume last year's list is still alive.
6. **Credential isolation is a per-engine problem, and several engines fight you.** Every Code and
   Open Interpreter read `~/.codex/`; Crush, Kilo-led OpenCode forks and Every Code all share
   `~/.config` conventions. The engines that give you a clean override are Pi (`--agent-dir`,
   `PI_CODING_AGENT_DIR`), Kode (`KODE_CONFIG_DIR`), Cline (`CLINE_DIR`), Freebuff
   (`FREEBUFF_CONFIG_DIR`), Codex (`CODEX_HOME`), and OpenCode (`--standalone`).
7. **Licenses are not uniform.** Apache-2.0/MIT for almost everything, but Crush is **FSL-1.1-MIT**
   (fair source, no competing product), Devon is **AGPL-3.0**, Tabby is Apache-2.0 + a commercial
   `ee/` directory, and Sweep is a source-available enterprise license. Shipping all of them inside
   one commercial CLI needs a license review, not a `package.json` scan.

---

## Summary table

| # | Tool | Signup tier | Free quota | Claude? | Primary surface |
|---|------|-------------|------------|---------|-----------------|
| 1 | Aider | T1 | none (BYO) | no | headless text |
| 2 | Goose | T1 | none (BYO) | no | **ACP** + stream-json |
| 3 | OpenHands | T1 (T2 cloud) | none | no | ACP **client** + Python SDK |
| 4 | Crush | T1 | none | no | headless text + HTTP/SSE |
| 5 | Plandex | T1 self-host | none | no (BYO sub) | PTY only |
| 6 | gptme | T1 | none | no | **ACP** + JSONL |
| 7 | **Freebuff** | **T1, free unlimited** | ad-funded, "unlimited", limited mode by region | paid only (Haiku 5.5) | **PTY only** |
| 8 | Kode CLI | T1 | none | no | **ACP** (full) + `-p` |
| 9 | Pi | T1 | none | no | **JSONL + RPC** + `-p` |
| 10 | Letta Code | T1 (T0 local) | none | no | headless print |
| 11 | Every Code | T1 | none | no | headless text/JSON config |
| 12 | Cline | T1 (+free promos) | promo only | via Claude Code sub | **ACP** + NDJSON |
| 13 | Roo Code | - | - | - | **archived, none** |
| 14 | Kilo CLI | T1 (+Gateway free) | Gateway free models | Gateway/own key | **ACP** + JSON + HTTP |
| 15 | Continue (`cn`) | T1 | none | no | headless JSON + HTTP |
| 16 | OpenCode | T0-T1 | Zen free bucket (observed limit) | no (BYO/ChatGPT plan) | **ACP** + NDJSON + HTTP |
| 17 | Qwen Code | T1 OAuth | Qwen OAuth daily | no | **ACP** + stream-json + daemon |
| 18 | Nanocoder | T1 | none | no | **ACP** (richest) + `run` |
| 19 | Open Interpreter | T1 | none | no | **ACP** + Codex-exec |
| 20 | SWE-agent | T1 | none | no | batch headless (`.traj`) |
| 21 | Smol developer | T1 | none | no | one-shot CLI (dead 2024) |
| 22 | AutoCodeRover | - | - | - | **repo deleted** |
| 23 | Devon | T1 | none | no | PTY (AGPL) |
| 24 | Refact | - | - | - | **archived** |
| 25 | Tabby | T0 | self-host | no | HTTP only (archived) |
| 26 | Void | T1 | none | no | IDE, not automatable |
| 27 | Mentat | - | - | - | **repo deleted** |
| 28 | Sweep | T2 | - | - | SaaS, EE license |
| 29 | Groq Code CLI | T1 (Groq free tier) | none | no | **PTY only** |
| 30 | RA.Aid | T1 | none | no | headless text |
| 31 | Forge | T1 | none | no | headless `-p` |
| 32 | aichat | T1 | none | no | one-shot + **OpenAI-compatible server** |
| 33 | Trae Agent | T1 | none | no | `run` (stale) |
| 34 | Codex CLI | T1 | none | no | **`exec --json`** + resume |
| 35 | kuuzuki | - | - | - | **dead fork** |

## Leads not chased

- **OpenCode Zen free model list and limits today.** Owned by lane 01; I only reused the observed
  `Free usage limit reached` signal from `research/00-observed-signals.md`. Whether Zen free is truly
  T0 (no account) or T1 is lane 01's call.
- **Kilo Gateway free model list.** The CLI docs confirm the gateway exists and free models rotate,
  but I did not verify which models are free on 2026-12-12.
- **Cline's current free-model promotion.** The docs page exists ("Cline Free Models: limited-time
  free model promotions for users with a Cline account") but I did not confirm which models.
- **Qwen Code's free OAuth daily request count.** Lane 02.
- **Exact exit-code table for gptme's "non-interactive exit taxonomy"** (added v0.33.0). High value
  for failover; needs `--help` output or the source, which I did not read.
- **Exact JSON event schemas** for Pi `--mode json`/`--mode rpc` (docs `json.md`, `rpc.md`
  referenced but not read in full), OpenCode `run --format json`, Goose `stream-json`, Kilo
  `--format json`.
- **Plandex v2 CLI flag names** (`tell`, `--stop`, resume). Docs host `docs.plandex.ai` did not
  resolve; the repo has `docs/docs/cli-reference.md` which I did not read.
- **Freebuff's default config directory and its exact quota/limit error strings.** Likely in
  `freebuff-private`, which is not public. I verified only the absence of headless flags and the
  existence of `FREEBUFF_CONFIG_DIR`.
- **OpenHands legacy CLI headless flag.** I could not confirm a `--headless` flag on the deprecated
  CLI; the maintained path is the SDK/Agent Canvas.
- **Void's internal CLI capabilities.** Whether the `void` launcher can take a prompt.
- **Devon's non-interactive command.** Changelog says it shipped 2024-03-17; command not documented.
- **More engines not in the task list that may matter**: Cursor's `cursor-agent` (lane 02), Amp
  (closed), Codebuff proper (as distinct from Freebuff), `Claude Squad`/`vibe-kanban` style
  orchestrators (lane 12), `OpenClaw`/`acpx` (lane 07), and `Trae` IDE agents (lane 03).
- **Chinese-ecosystem harnesses** (iFlow CLI, Qoder, CodeBuddy, Kimi CLI) are lane 02; several are
  closed but publish OpenAI-compatible endpoints that these harnesses could consume.
