# Lane 11: Long-tail and newest entrants (2026-03 to 2026-12)

Researched 2026-12-12. Every claim below was fetched live today unless marked `UNVERIFIED`.
Sources are at the end of each entry. The brief's exclusion list was applied: OpenCode, Gemini
CLI, Qwen Code, Copilot, Codex, Claude Code, Cursor, Windsurf, Kiro, Aider, Goose, Cline, Roo,
Kilo, Amp, Warp and Crush do not get their own entries. Where one of them matters as a channel
or a contrast, it appears inside another entry and is named as excluded.

Primary discovery surfaces used: Hacker News Algolia (Show HN, 2026-02-01 onward), GitHub Search
API (repos created after 2026-02-01, sorted by stars), the awesome lists
`bradAGI/awesome-cli-coding-agents`, `mvalentsev/awesome-free-ai-coding`, `tabtabtabai/awesome-acp`,
`Ebony-Vinyl/dsh-our-free-model`, `techysy/CreditDaddy`, plus vendor docs and pricing pages.
Product Hunt blocked automated fetches with Cloudflare (403), so it is not a source here.

Where a vendor prices in JavaScript only, quota numbers come from the `awesome-free-ai-coding`
provider pages. That project probes every row against the vendor's API or pricing page twice a week
and publishes the vendor's own words plus evidence links, with a last-verified date. Those rows are
marked "verified YYYY-MM-DD" and are secondary sources, not first-hand ones.

## Five structural findings first

1. **A new funding model appeared: ad-funded and offerwall-funded coding agents.** Freebuff pays
   for inference with advertising and reports up to 30 hours of agent time per day in 24 countries.
   Clixad pays with offerwall surveys and gives 60,000 credits of usage per day, including free
   Claude Haiku 5.5. Both need only a GitHub account. This category is absent from all older lists.
2. **The Chinese ecosystem runs on daily check-in credits, and a tooling layer already automates
   the claiming.** Qoder, CodeBuddy/WorkBuddy, ZCode, MiniMax Code, Trae, Baidu Comate, ModelScope,
   iFlytek Loomy, Baidu DuMate, Zhipu AutoClaw, QwenWork and others all hand out daily or monthly
   credits. `techysy/CreditDaddy` (AGPL-3.0) already logs in and claims them for 15+ of these
   services. A load balancer can treat "claim today's credits" as a scheduled job.
3. **Two famous names in this lane are dead or degraded, and a stale list would recommend them.**
   iFlow CLI shut down on 2026-04-17. MiMo Code's free hosted quota was withdrawn on 2026-07-26
   (the CLI itself lives on as MIT code). Both are traps for a cached recommendation.
4. **Zero-account access improved sharply through local inference, not through cloud quotas.**
   Ante ships a ~15 MB Rust binary that runs Qwen3.8-27B offline with no key, speaks ACP and has a
   JSON headless mode. Miniagent is a 26 KB Bash agent with a keyless public fallback. These are
   Tier 0 and need no signup at all.
5. **Free Claude in December 2026 means Haiku-class, not Opus.** The only clean free Claude found
   is Claude Haiku 5.5 on Clixad's daily budget. TheGitAI's free plan excludes the top Claude
   models by name. CodeBuddy runs an "all models open" promotion with unnamed models. No legitimate
   free path to Opus 5.5 or Fable 5.2 exists outside trials, student programmes and proxies.

---

# A. Tier 0: no account at all

## Ante (Antigma Labs)

- **Name / URL / repo**: Ante. https://antigma.ai · https://github.com/AntigmaLabs/ante ·
  docs https://docs.antigma.ai
- **Kind**: CLI agent (single Rust binary), also ACP agent, headless runner, SDK and gateway.
- **Signup tier**: **T0**. No account, no email, no OAuth. Local inference works immediately.
  Cloud providers are optional BYOK.
- **Free quota**: Unlimited when run with built-in local inference, because the cost is your own
  hardware. Cloud models are whatever key you supply. Date checked: 2026-12-12. Latest release
  v0.4.6, published 2026-12-12.
- **Free models**: Built-in local engine. The documented example is `qwen3.8-27b` via
  `--offline-model`. The README states the engine has an embedded llama.cpp path and adaptive
  context down to 32K. Other downloadable models are listed in the docs under "Verified Models".
- **Claude access**: None. Claude is reachable only with an Anthropic key, or through the hosted
  "Antix" provider that the docs show offering Fable 5.2. Antix pricing and free allowance are
  `UNVERIFIED`.
- **Integration surface**: ACP native (separate `ante-acp` crate/binary) · headless JSON
  (`--output-format json`) · headless text (`-p`) · server mode (`ante serve`) · Rust SDK
  (`ante-sdk`).
- **Headless invocation**:
  `ante -p "add error handling" --output-format json`
  `ante --offline-model qwen3.8-27b -p "fix the failing test"`
  `cat src/main.rs | ante -p "review this code"`
  Headless defaults to `--permission-mode yolo`; `strict` and `auto` deny approvals instead of
  blocking forever, which is the right setting for a supervisor.
- **Auth storage**: Profiles in `~/.ante/<name>.settings.json`, selected with `--profile` or
  `ANTE_PROFILE`. Provider keys are configured per profile. No key is needed for offline mode.
- **Quota-exhausted signal**: No free cloud quota exists, so there is no quota error. Local runs
  fail only on missing model files or memory. `UNVERIFIED` for hosted Antix limits.
- **Platforms + install**: macOS, Linux, Windows. `curl -fsSL https://ante.run/install.sh | bash`.
  One binary, zero runtime dependencies.
- **ToS / automation risk**: Low for offline mode. No account exists to rotate. Cloud use is
  normal BYOK.
- **Gotchas**: Terminal-Bench 4.1 numbers are self-published and same-model comparisons:
  65.6% with Gemini 4 Neon (against Antigravity CLI 61.2%) and 40.9% with DeepSeek V4.1 Flash 1017
  (against Claude Code 38.5%). Treat them as vendor claims. The binary is prebuilt, so "open
  source" applies to the crates, not to the shipped agent binary.
- **Sources**: https://github.com/AntigmaLabs/ante (README, fetched 2026-12-12) ·
  https://docs.antigma.ai/llms.txt · https://docs.antigma.ai/usage/headless ·
  https://docs.antigma.ai/usage/models-and-thinking · GitHub releases API (v0.4.6).

## miniagent

- **Name / URL / repo**: miniagent. https://miniagent.sh · https://github.com/mikesoylu/miniagent
- **Kind**: CLI agent (one Bash script).
- **Signup tier**: **T0**. No key, no account. The README says: "If you have not configured a
  provider key, miniagent uses the public fallback."
- **Free quota**: Not published. The public fallback is a shared service with no stated limit.
  Date checked: 2026-12-12.
- **Free models**: The fallback model is not documented in the README. `UNVERIFIED`. With your own
  key the defaults are `gpt-6.1-sol` / `gpt-5.6-terra` (OpenAI), `claude-opus-5-5` /
  `claude-sonnet-5` (Anthropic), `openai/gpt-5.6-sol` / `openai/gpt-5.6-terra` (OpenRouter).
- **Claude access**: None for free. Claude is BYOK only.
- **Integration surface**: headless text · headless JSON (`--json`, one object on stdout) ·
  interactive REPL. No ACP. Tool progress goes to stderr, answers to stdout, so it pipes cleanly.
- **Headless invocation**:
  `curl -fsSL https://miniagent.sh | bash -s -- "Explain this repository"`
  `miniagent "Find and fix the failing tests"`
  `miniagent --json "Summarize the repository"`
  `miniagent -C ./project -n 40 --max-tokens 8192 "Review the current diff"`
- **Auth storage**: Environment variables only: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`,
  `OPENROUTER_API_KEY`, plus `OPENAI_BASE_URL` / `ANTHROPIC_BASE_URL` / `OPENROUTER_BASE_URL`.
  No credential file. The installer writes `~/.local/bin/miniagent`.
- **Quota-exhausted signal**: `UNVERIFIED`. The README says network failures, rate limits,
  overloads and ordinary API errors are returned without switching models, so expect an HTTP
  status and a provider error string rather than a bespoke exit code.
- **Platforms + install**: macOS, Linux, minimal Linux, JSLinux. Needs Bash 3.2+, curl, standard
  Unix tools. `curl -fsSL https://miniagent.sh/install | bash`. No sudo.
- **ToS / automation risk**: The public fallback is an unnamed shared endpoint. Its terms are not
  published. Do not send secrets or proprietary code through it.
- **Gotchas**: 25.70 KiB gzipped, so it is easy to vendor. Implements a small jq subset in Bash/awk
  when jq is absent. Has automatic context compaction using provider-reported token counts. Does
  not stream API responses, so long turns look silent.
- **Sources**: https://github.com/mikesoylu/miniagent (README, fetched 2026-12-12) ·
  https://miniagent.sh (fetched 2026-12-12).

## OpenMonoAgent (OMA)

- **Name / URL / repo**: OpenMonoAgent. https://openmonoagent.ai ·
  https://github.com/StartupHakk/OpenMonoAgent.ai
- **Kind**: CLI agent plus local inference server and desktop.
- **Signup tier**: **T0**. No account. It runs on your hardware.
- **Free quota**: Unlimited on your hardware. Cost is electricity and disk. Date checked:
  2026-12-12.
- **Free models**: Local GGUF models through llama.cpp. The README banner says it now runs
  `Qwen4-35B-A3B`. Models are documented in `docs/MODELS.md`.
- **Claude access**: None.
- **Integration surface**: TUI (`openmono agent`), classic terminal mode (`openmono agent
  --classic`), Docker sandbox. No documented ACP or JSON stream. Assume PTY driving.
- **Headless invocation**: `UNVERIFIED`. The documented entry points are `openmono agent` and
  `openmono agent --classic`.
- **Auth storage**: None for local models. Provider keys optional.
- **Quota-exhausted signal**: None, no quota. Failure modes are out-of-memory, missing GPU and
  model download errors.
- **Platforms + install**: Linux and macOS, with NVIDIA GPU, AMD APU (Ryzen 9 7940HS / Radeon 780M),
  CPU or Apple Silicon. One-line installer:
  `bash <(curl -fsSL https://raw.githubusercontent.com/StartupHakk/OpenMonoAgent.ai/refs/heads/main/get-openmono.sh)`
- **ToS / automation risk**: None. AGPL-3.0.
- **Gotchas**: .NET 10 runtime. Auto-detects hardware. 21 built-in tools. 1.9k stars. Best treated
  as an offline fallback, not a primary engine, because quality depends on the local model.
- **Sources**: https://github.com/StartupHakk/OpenMonoAgent.ai (README, fetched 2026-12-12).

## mac code

- **Name / URL / repo**: mac code. https://github.com/walter-grace/mac-code
- **Kind**: CLI agent (Python) plus local llama.cpp server.
- **Signup tier**: **T0**. No account, no key.
- **Free quota**: Unlimited locally, bounded by Mac RAM and disk. Date checked: 2026-12-12.
- **Free models**: Qwen3.5-35B-A3B (IQ2_M, 10.6 GB, about 30 tok/s on a 16 GB M4), Qwen3.5-9B
  (Q4_K_M, 16 to 20 tok/s), plus larger models through "Flash Streaming" from SSD.
- **Claude access**: None.
- **Integration surface**: PTY only. `python3 agent.py` after starting `llama-server` on port 8000.
- **Headless invocation**: `UNVERIFIED`. No documented one-shot flag.
- **Auth storage**: None.
- **Quota-exhausted signal**: None.
- **Platforms + install**: macOS on Apple Silicon only. `brew install llama.cpp`, download GGUF from
  Hugging Face, run `llama-server`, then `python3 agent.py`.
- **ToS / automation risk**: None.
- **Gotchas**: The interesting claim is "Flash Streaming": streaming FFN weights from SSD lets a
  16 GB Mac run a 27B model at 0.18 tok/s, which is far too slow for agent loops. Only the 35B
  MoE at IQ2_M is usable. Treat as a curiosity and a last-resort offline path.
- **Sources**: https://github.com/walter-grace/mac-code (README, fetched 2026-12-12).

## Destiny

- **Name / URL / repo**: Destiny. https://nandai.org/ai
- **Kind**: IDE/workspace agent with bundled local models (native Apple Silicon).
- **Signup tier**: **T0 for the starter model**. The starter model works without sign-in. A free
  account unlocks specialist models.
- **Free quota**: Local chat is unmetered. Free plan allows 1 task at a time. A separate no-card
  14-day trial exists. Date checked: 2026-12-12 via the verified list page.
- **Free models**: Bundled local models, names not published.
- **Claude access**: None found.
- **Integration surface**: GUI only. No CLI or headless surface documented.
- **Headless invocation**: None.
- **Auth storage**: Local app data.
- **Quota-exhausted signal**: None for local chat.
- **Platforms + install**: macOS 15.0+ on Apple Silicon.
- **ToS / automation risk**: Low. The starter model licence permits commercial use below
  USD 10,000,000 combined annual revenue.
- **Gotchas**: GUI only, so a CLI load balancer cannot drive it. Listed for completeness because it
  is a genuine no-sign-in path.
- **Sources**: https://mvalentsev.github.io/awesome-free-ai-coding/providers/destiny/ (verified
  2026-12-11).

## locally-uncensored

- **Name / URL / repo**: locally-uncensored. https://github.com/PurpleDoubleD/locally-uncensored
- **Kind**: Desktop local AI studio with a coding agent.
- **Signup tier**: **T0**. Local, no account.
- **Free quota**: Unlimited locally. Date checked: 2026-12-12 (repo metadata).
- **Free models**: Local models bundled or downloaded by the app. Names `UNVERIFIED`.
- **Claude access**: None.
- **Integration surface**: Desktop GUI. No CLI documented.
- **Headless invocation**: None.
- **Auth storage**: Local.
- **Quota-exhausted signal**: None.
- **Platforms + install**: Windows and Linux installers per the repo description. AGPL-3.0.
- **ToS / automation risk**: None.
- **Gotchas**: 8.1k stars. It is a general local studio, not a coding-first tool. Include only if
  you want a GUI fallback for users with no account.
- **Sources**: GitHub Search API (fetched 2026-12-12).

## dsh-our-free-model (OFM)

- **Name / URL / repo**: dsh-our-free-model. https://github.com/Ebony-Vinyl/dsh-our-free-model ·
  npm `@ebony-vinyl/dsh-our-free-model`
- **Kind**: Plugin and standalone local gateway for DeepSeek Harness. Not an agent by itself.
- **Signup tier**: **T0 for its free lanes**. The README says: install in dsh and use the free lane
  "without signing in, creating an account, or entering an API key". The account lanes reuse
  accounts you already have.
- **Free quota**: Set by upstreams, not by OFM. Free lane 1 is the "OpenCode keyless gateway". Free
  lane 2 is the "Kilo free pool" through Kilo's public gateway. No numbers are published. Date
  checked: 2026-12-12.
- **Free models**: Pulled live from upstream on each refresh; the README names DeepSeek V4.1 Flash
  and Kimi K3 among the free models. The picker is dynamic, so do not hard-code model IDs.
- **Claude access**: Only through account lanes or your own key. No free Claude lane.
- **Integration surface**: HTTP locally. The standalone service listens on port 18900 and exposes
  Chat Completions, Responses and Anthropic Messages wire protocols. That makes it usable as a
  provider behind Claude Code or any OpenAI-compatible harness.
- **Headless invocation**: `npm run start:standalone` inside a full checkout, or
  `dsh plugin --profile web add @ebony-vinyl/dsh-our-free-model`. Data dir `~/.our-free-model`,
  port 18900, one-time admin link printed at start.
- **Auth storage**: `~/.our-free-model` for the standalone service. As a plugin it stores in the
  dsh profile. A local API key is generated for the gateway.
- **Quota-exhausted signal**: Not published. Expect HTTP 429 from the upstream behind the gateway.
  `UNVERIFIED`.
- **Platforms + install**: Windows desktop build, macOS community build (unsigned), and npm for
  the plugin. Node runtime required for the standalone service.
- **ToS / automation risk**: **High and worth flagging in the product.** The free lanes repackage
  OpenCode's keyless gateway and Kilo's public gateway. Those upstreams can rate-limit, charge or
  withdraw access at any time, and Kilo's model cards say prompts may be recorded to improve the
  service. A load balancer that depends on this lane is depending on somebody else's unmetered tier.
- **Gotchas**: 97.5k stars and Trendshift number 1, so it is popular and fast-moving. The README
  warns that the bare npm name `dsh-our-free-model` is a third-party repack with modified
  `index.js` and `client.js`; only the scoped package is the real one. It also lists ten account
  channels it can drive: LobsterAI, Qoder, Qoder CN, TRAE, Cline, Loomy, Raccoon, MiniMax Code,
  ZCode and Gemini. That channel list is the best single map of the Chinese free-credit economy
  found in this lane.
- **Sources**: https://github.com/Ebony-Vinyl/dsh-our-free-model (README, fetched 2026-12-12) ·
  GitHub Search API (97,575 stars).

---

# B. Ad-funded and offerwall-funded (Tier 1)

## Freebuff

- **Name / URL / repo**: Freebuff. https://freebuff.com · docs https://freebuff.com/docs · npm
  `freebuff` (v0.2.39).
- **Kind**: CLI agent, desktop app, web app, phone apps. Code mode plus a general assistant.
- **Signup tier**: **T1**. An account is required ("Sign in with the same account everywhere").
  No card. Ads pay for inference.
- **Free quota**: The vendor publishes a **daily hour allowance** that resets at midnight in your
  local timezone. For the United States, Canada, the United Kingdom, Australia, New Zealand,
  Ireland, Norway, Sweden, Denmark, Finland, the Netherlands, Austria, Luxembourg, Iceland, Germany,
  Switzerland, France, Spain, Italy, Portugal, Belgium, Liechtenstein, Malta and South Korea it is
  **30 hours per day**. Every other country is "amount not published". VPN or proxy use is also
  unpublished and presumably penalised. Some models carry separate unmetered offers. Date checked:
  2026-12-12.
- **Free models**: DeepSeek V4.1 Flash (15 hours of the allowance), DeepSeek V4.1 Flash Fast (10 h),
  DeepSeek V4.1 Flash Efficient (30 h), MiMo v2.6 Flash and MiMo v2.6 Flash Fast (shared daily
  hours), plus unmetered offers on Solar Pro 4, Solar Mini 4.5, Beam 1.0, Nemotron 3.5 Lightning,
  Muse Ember 1.1 and Glyph Cluster. GPT-6 Luna and Muse Spark 1.3 are paid-plan only.
- **Claude access**: **No free Claude.** Claude Haiku 5.5 with 100k context is a paid-plan model.
- **Integration surface**: PTY/TUI for the CLI. `npm install -g freebuff`, then run `freebuff` in a
  project. The desktop, web and phone apps are GUI. No ACP, no documented JSON stream.
- **Headless invocation**: `UNVERIFIED`, none documented. Treat the CLI as a TUI.
- **Auth storage**: Account sign-in through the app; the CLI uses the same account. Exact on-disk
  token location is `UNVERIFIED` (docs pages are client-rendered).
- **Quota-exhausted signal**: `UNVERIFIED`. Expect the model picker to stop offering free models
  and the run to be refused when the daily hours are gone. Because the reset is local midnight,
  a supervisor should store the timezone alongside the quota state.
- **Platforms + install**: macOS 13+, Windows, Linux for the desktop app. Node for the CLI:
  `npm install -g freebuff`. Web and mobile also exist.
- **ToS / automation risk**: **High data cost.** The privacy text says Freebuff collects prompts,
  messages, code, files, repository data and agent traces, and shares a hashed form of a verified
  number with advertising and measurement providers unless you opt out or send Global Privacy
  Control. The vendor does not say whether that number is a phone number, but the flow implies phone
  verification. Automated multi-account use would attack the ad economics directly, so expect enforcement.
- **Gotchas**: This is the largest published free allowance found in this lane, and the only one
  measured in hours rather than tokens. The allowance is "displayed" and accounts created before
  2026-11-03 keep older model lists. Ad personalisation and phone verification mean account
  creation is stickier than a normal email signup.
- **Sources**: https://freebuff.com (fetched 2026-12-12) · https://freebuff.com/docs/install ·
  https://freebuff.com/docs/models · https://freebuff.com/docs/rewards ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/freebuff/ (verified 2026-12-10,
  quotes the vendor's pricing and privacy text) · npm registry (`freebuff@0.2.39`).

## Clixad

- **Name / URL / repo**: Clixad. https://clixad.io · docs https://clixad.io/docs · CLI source
  https://github.com/clixad/cli (Apache-2.0) · npm `clixad` (0.0.1-beta.56).
- **Kind**: CLI agent (terminal) plus web chat at app.clixad.io.
- **Signup tier**: **T1**. GitHub device-code sign-in (`clixad login`). No card, no API key, no
  model-provider account. The gateway holds the provider keys.
- **Free quota**: **60,000 credits of usage per account per day**, reset at 00:00 UTC, shared by
  the seven budget models. That is about 102 turns on DeepSeek V4.1 Flash, 145 on Claude Haiku 5.5,
  250 on GPT-5 Nano, 106 on GLM 5.3 Flash, 41 on Gemini 3.5 Flash-Lite, 24 on Kimi K2.5. The pool
  also sits inside a global daily budget, so on a busy day free turns can end before your own limit
  does. Surveys raise the limit by 10,000 credits each, up to six a day, and a login streak adds
  200 to 1,000. Past the limit you spend credits earned on the offerwall or bought in one-time
  packs. Date checked: 2026-12-12.
- **Free models**: GPT-5 Nano, GPT-6 Luna, **Claude Haiku 5.5** (24k context), GLM 5.3 Flash,
  DeepSeek V4.1 Flash, Gemini 3.5 Flash-Lite, Kimi K2.5. Gemini 3.8 Flash is free until
  2027-01-15, then premium. Premium: Kimi K2.7 Code, Gemini 4 Hydrogen, Claude Sonnet 5.5,
  GPT-6 Sol, Kimi K3, Claude Opus 5.5, Claude Fable 5.2.
- **Claude access**: **Yes, Claude Haiku 5.5, about 145 turns a day inside the 60k credit pool.**
  Sonnet 5.5 and Opus 5.5 exist but cost credits.
- **Integration surface**: headless text (`clixad -p "<task>"`, read-only tools only) · one-shot
  answer with no tools (`clixad ask "<prompt>"`) · TUI · HTTP gateway that is **OpenAI-compatible
  only**. The FAQ states plainly that it cannot back Claude Code, because Claude Code needs the
  Anthropic Messages API.
- **Headless invocation**:
  `clixad -p "find out why the date test fails"`
  `clixad ask "explain this stack trace"`
  `clixad --continue`, `clixad --resume [id]`, `clixad models`, `clixad wallet`
- **Auth storage**: `~/.clixad/config.json` (confirmed by the FAQ's mention of the `sponsor` flag
  there). Sign-in token stored by the CLI; `clixad logout` forgets it. `CLIXAD_SPONSOR=0` disables
  the ad line.
- **Quota-exhausted signal**: **Exact strings, from the troubleshooting page:**
  - `"Out of credits (this needs about …)."`
  - `"Not enough credits for this turn"`
  - `"Not signed in, or the stored token isn't valid for this gateway."`
  - `"The gateway did not answer that request (503), so it never reached Clixad."`
  - `"Clixad is currently down due to high demand. Please check again later."`
  The out-of-credits message offers a free model with turns left, or `/earn`, `/buy`, `/key`,
  `/local`.
- **Platforms + install**: macOS, Linux, Windows; Node 20+.
  `npm install -g clixad` or `npx clixad@latest`.
- **ToS / automation risk**: The offerwall is the business model, so scripted survey completion or
  account rotation is fraud, not a grey area. Automated turns through the CLI are the intended use,
  but a supervisor that burns the shared pool in minutes will hurt every user.
- **Gotchas**: Beta numbering (`0.0.1-beta.56`). It can launch Kimi CLI on your Clixad account with
  `clixad code`, which is a neat cross-tool bridge. `/key` lets you point it at an OpenRouter key
  instead of credits, and `/local` sends requests to a local model. The gateway is not Anthropic
  compatible, so it cannot serve as a Claude Code backend. The daily limit is per account and
  shared globally, so treat it as a scarce resource, not a pool.
- **Sources**: https://clixad.io (fetched 2026-12-12) · https://clixad.io/docs ·
  https://clixad.io/docs/credits · https://clixad.io/docs/models ·
  https://clixad.io/docs/troubleshooting · https://clixad.io/docs/commands ·
  https://clixad.io/docs/install · https://clixad.io/docs/faq · npm registry
  (`clixad@0.0.1-beta.56`, description "Free AI coding agent in your terminal, funded by rewarded
  ads").

---

# C. Hosted free tiers that are not in the mainstream lists

## OmniRush

- **Name / URL / repo**: OmniRush. https://omnirush.ai · https://github.com/omnirush-ai/omnirush-gui
  (MIT, 5.2k stars) · npm `omnirush` (3.0.9).
- **Kind**: Desktop coding agent plus CLI.
- **Signup tier**: **T1**. Device-code sign-in to omnirush.ai. A GitHub account at least 7 days old
  is required; most sign-ups are approved immediately, some by the team. No card.
- **Free quota**: "Free. Frontier models at no cost, with an allowance that refills every day. No
  card, no paid tier." The site also advertises "181,000+ tokens/day" but does not label it as the
  free cap. Treat the number as marketing, not a spec. Date checked: 2026-12-12.
- **Free models**: GPT 6 Astra (default), GPT 6.1 Sol, GPT 6 Sol. Every account gets these three.
  The model list comes from the account catalog. There is no BYOK at all: "Your own provider keys
  are not supported."
- **Claude access**: No Claude found in the free catalog.
- **Integration surface**: Desktop GUI · CLI (`omnirush`) on Node 22.19+ · swarm/sub-agents inside
  the app. No ACP, no documented JSON stream.
- **Headless invocation**: `UNVERIFIED`. The docs describe the CLI as a terminal workspace, not a
  one-shot runner.
- **Auth storage**: Device-code approval; the desktop app stores sign-in in the system keyring
  (macOS Keychain, gnome-keyring/KWallet/Secret Service on Linux), with an owner-only file fallback.
- **Quota-exhausted signal**: `UNVERIFIED`. No published error text.
- **Platforms + install**: Windows x64, macOS Apple Silicon, Linux x64/arm64 (.deb, .rpm, .pacman,
  AppImage, tar.gz). CLI through npm. No Intel Mac build.
- **ToS / automation risk**: Approval is manual for some accounts and tied to a 7-day-old GitHub
  account, which suggests anti-abuse checks. One free account covers desktop and CLI.
- **Gotchas**: This is the most aggressive claim in the lane: frontier GPT-6 models for free with no
  paid tier. The business model is unclear, so treat availability as fragile. Also note the app is
  not notarised on macOS yet. The CLI npm package description literally reads "free daily tokens for
  the most powerful coding models".
- **Sources**: https://omnirush.ai (fetched 2026-12-12) · https://omnirush.ai/docs ·
  https://github.com/omnirush-ai/omnirush-gui (README, fetched 2026-12-12) · npm registry
  (`omnirush@3.0.9`).

## CCode

- **Name / URL / repo**: CCode. https://ccode.si · npm `@ccode-si/cli` (1.12.4).
- **Kind**: CLI agent.
- **Signup tier**: **T1**. "Free with GitHub". Link a GitHub account to activate Free. No card.
- **Free quota**: **$2 per 5 hours, $5 per week, $10 per month of model usage**, 4 concurrent
  requests. Credits are shared across eligible models at their token prices. API use by other tools
  needs a paid plan. Date checked: 2026-12-12.
- **Free models**: Seven open models on Free. The full catalog is 27 models. The free seven are not
  named on the pricing page; the paid catalog includes Claude Opus 5.5, Sonnet 5.5, Fable 5.2,
  Haiku 4.5, GPT-6.2 Sol/Astra, GPT-6 Luna, GLM 5.4/5.3, Kimi K3.1 Pro, DeepSeek V4.1 Flash,
  Qwen 3.8 Max. Free rows are described as "seven open models".
- **Claude access**: Not on Free. Claude models are paid. The landing page screenshot shows Fable
  5.2 because that is a paid session.
- **Integration surface**: TUI · background sessions · command sandbox · diff previews. No ACP
  documented. "Other tools need a paid plan" for the API, so no usable HTTP surface on Free.
- **Headless invocation**: `UNVERIFIED`. No one-shot flag found in public pages.
- **Auth storage**: GitHub link. Exact path `UNVERIFIED`.
- **Quota-exhausted signal**: `UNVERIFIED`. Expect a refusal when the 5-hour, weekly or monthly
  bucket is empty.
- **Platforms + install**: macOS, Linux, Windows. `npm i -g @ccode-si/cli`.
- **ToS / automation risk**: Standard SaaS terms. The multi-window quota ($2/5h, $5/wk, $10/mo)
  implies anti-burst design.
- **Gotchas**: Prices are passed through at the maker's rate ("Every model, at its maker's price"),
  so the free $10 is really $10 of tokens, not 10 dollars of credit. DeepSeek is 2x at peak
  (Mon-Fri 09:00-12:00 and 14:00-18:00 Beijing time), and Kimi K3.1 Pro is 3x, which quietly shrinks
  the free allowance.
- **Sources**: https://ccode.si (fetched 2026-12-12) · https://ccode.si/pricing ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/ccode/ (verified 2026-12-10) ·
  npm registry (`@ccode-si/cli@1.12.4`).

## Autohand Code

- **Name / URL / repo**: Autohand Code. https://www.autohand.ai/code/
- **Kind**: CLI agent, VS Code, JetBrains and desktop. Open source.
- **Signup tier**: **T1, with friction**. Free requires a linked GitHub account at least 30 days
  old, or an invite, or an Autohand grant, or an optional card on file that is not charged.
- **Free quota**: **15 credits per rolling 5 hours, 100 credits per month, 10 requests/minute,
  500,000 input tokens/minute, 40,000 output tokens/minute per account.** One credit is one
  successful hosted model response. BYOK and local models do not consume credits. Limits are shared
  across all product surfaces. Date checked: 2026-12-12 via the verified list page.
- **Free models**: `fantail`, Autohand's own latency-first coding model.
- **Claude access**: None free.
- **Integration surface**: TUI, IDE extensions, desktop. No ACP or JSON stream documented.
- **Headless invocation**: `UNVERIFIED`.
- **Auth storage**: GitHub link plus app sign-in. `UNVERIFIED` path.
- **Quota-exhausted signal**: `UNVERIFIED`. Expect a refusal after 15 credits in 5 hours.
- **Platforms + install**: macOS, Linux, Windows. Installer from the site; npm path `UNVERIFIED`.
- **ToS / automation risk**: The 30-day-old GitHub account requirement is an anti-farm control.
- **Gotchas**: 100 hosted responses a month is small, roughly 3 a day. Good for evaluation, not for
  a load balancer's main pool. The paid tiers start at $6 (Lite) and $20 (Pro).
- **Sources**: https://www.autohand.ai/code/ · https://www.autohand.ai/pricing ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/autohand-code/ (verified
  2026-12-10).

## TheGitAI

- **Name / URL / repo**: TheGitAI. https://thegit.ai · npm `@thegitai/cli` (1.12.0). Client is
  source-visible; the server is proprietary.
- **Kind**: CLI agent, desktop app, browser control, computer control.
- **Signup tier**: **T1, with possible T2**. Browser sign-in with device approval. Free covers one
  account per person and "may require phone verification".
- **Free quota**: Usage resets on 5-hour, weekly and monthly windows. The desktop app and `/usage`
  show the remaining amount. No numeric allowance is published. Date checked: 2026-12-12.
- **Free models**: "Every model in the picker" except GPT-6.2 Astra, Claude Sonnet 5.5,
  Claude Opus 5.5, Claude Fable 5.2, Gemini 4 Neon and Gemini 4 Hydrogen. That leaves the cheaper
  Claude tiers, GPT-6 Sol/Luna class models and the open models on Free.
- **Claude access**: **Partial.** Free excludes the flagship Claude models by name, but cheaper
  Claude models appear to be included. Exact free Claude model IDs are `UNVERIFIED`.
- **Integration surface**: CLI · desktop · browser control in your signed-in Chrome · OS-level
  computer control. No ACP documented.
- **Headless invocation**: `UNVERIFIED`.
- **Auth storage**: Device approval, browser session. Path `UNVERIFIED`.
- **Quota-exhausted signal**: `/usage` in the CLI and Settings → Usage in the desktop app show the
  windows. Error text `UNVERIFIED`.
- **Platforms + install**: macOS, Linux, Windows. `npm i -g @thegitai/cli`.
- **ToS / automation risk**: One account per person, phone verification possible. Do not rotate.
- **Gotchas**: "No API keys or provider account of your own" is the selling point, which makes it a
  direct peer of CCode and Clixad. The free tier is explicitly "generous frontier usage", so expect
  it to shrink.
- **Sources**: https://thegit.ai · https://thegit.ai/pricing ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/thegitai/ (verified 2026-12-10) ·
  npm registry (`@thegitai/cli@1.12.0`).

## Evot

- **Name / URL / repo**: Evot. https://evot.ai · https://github.com/ (repo linked from the site)
- **Kind**: CLI agent.
- **Signup tier**: **T1 for hosted inference**. "Start without an API key." Sign in with GitHub or
  Google for the hosted models.
- **Free quota**: Not published. "The provider sets rate and concurrency limits and can rotate the
  catalog." Date checked: 2026-12-12 via the verified list page.
- **Free models**: Not published.
- **Claude access**: Unknown. `UNVERIFIED`.
- **Integration surface**: TUI plus install script. No ACP documented.
- **Headless invocation**: `curl -fsSL https://evot.ai/install | sh`, then `evot`. One-shot flags
  `UNVERIFIED`.
- **Auth storage**: Local config after GitHub or Google sign-in. Path `UNVERIFIED`.
- **Quota-exhausted signal**: `UNVERIFIED`.
- **Platforms + install**: macOS and Linux. Apache-2.0.
- **ToS / automation risk**: Low information. Treat as experimental.
- **Gotchas**: The site says "Free model usage supported by" a sponsor that is cut off in the text
  render. The design goal is a 1,000-token system prompt and four tools, which makes it a good
  cheap-tier citizen. No published numbers makes it hard to rank.
- **Sources**: https://evot.ai (fetched 2026-12-12) ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/evot/ (verified 2026-12-10).

## CodeGPT

- **Name / URL / repo**: CodeGPT. https://www.codegpt.co
- **Kind**: IDE agent for VS Code, JetBrains and Visual Studio.
- **Signup tier**: **T1**.
- **Free quota**: **10 interactions per day on Economy models, free forever**, plus a one-time $1
  welcome credit for premium models. No card. Date checked: 2026-12-12.
- **Free models**: Economy tier, model names unpublished. BYOK covers 15+ providers and local
  models through Ollama or LM Studio.
- **Claude access**: Only through your own key or the $1 credit.
- **Integration surface**: IDE extension only. No CLI, no ACP, no headless mode.
- **Headless invocation**: None.
- **Auth storage**: CodeGPT account in the IDE extension.
- **Quota-exhausted signal**: `UNVERIFIED`. Expect an in-IDE refusal after 10 interactions.
- **Platforms + install**: VS Code Marketplace, JetBrains Marketplace, Visual Studio.
- **ToS / automation risk**: Low. Daily cap is small.
- **Gotchas**: 10 interactions a day is not enough for agentic work. It is included because it is a
  rare "free model usage, not BYOK" plan and because a desktop supervisor could in principle drive
  the IDE, though that is fragile.
- **Sources**: https://www.codegpt.co · https://www.codegpt.co/pricing ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/codegpt/ (verified 2026-12-10).

## Google Jules

- **Name / URL / repo**: Google Jules. https://jules.google/
- **Kind**: Async cloud coding agent (web, GitHub integration).
- **Signup tier**: **T1**. Google account, individual @gmail.com for AI upgrades.
- **Free quota**: **15 tasks per rolling day, 3 tasks at a time.** Date checked: 2026-12-12 via the
  verified list page.
- **Free models**: Gemini. The limits table still names Gemini 2.5 Pro for Free, while the
  2026-01-30 changelog says Gemini 3 Flash became the base model for all tiers. Expect Gemini 3
  Flash.
- **Claude access**: None.
- **Integration surface**: Web only, plus GitHub. No CLI, no ACP. A load balancer cannot spawn it
  as a subprocess; it can only drive it through the browser or an unofficial API.
- **Headless invocation**: None official. `UNVERIFIED` whether any HTTP API exists for tasks.
- **Auth storage**: Google session in the browser.
- **Quota-exhausted signal**: Task creation refused after 15 tasks; exact text `UNVERIFIED`.
- **Platforms + install**: Browser.
- **ToS / automation risk**: Browser automation of a Google product is risky. Google may adjust
  limits and features.
- **Gotchas**: Family-plan task limits are not pooled. This is the only mainstream vendor in this
  lane that is neither excluded nor a CLI, so it matters mainly as a "cannot spawn" data point.
- **Sources**: https://jules.google/ ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/google-jules/ (verified
  2026-12-10).

## Hermes Agent (Nous Research)

- **Name / URL / repo**: Hermes Agent. https://hermes-agent.nousresearch.com ·
  https://github.com/NousResearch/hermes-agent (MIT, 269k stars, v1.0.2 released 2026-12-11).
- **Kind**: CLI agent plus desktop, gateway to Telegram/Discord/Slack/WhatsApp/Signal.
- **Signup tier**: **T1**. A Nous Portal account gives a $0 Free plan covering the portal's free
  models. No card.
- **Free quota**: "Free models: usage allowance, amount not published". No monthly credits on
  Free. Date checked: 2026-12-12 via the verified list page.
- **Free models**: The `:free` variants on Nous Portal. Pick the `:free` variant explicitly in
  `hermes model`. Names rotate.
- **Claude access**: None free.
- **Integration surface**: TUI · CLI · gateway process · subagents · six terminal backends (local,
  Docker, SSH, Modal, Daytona, Vercel Sandbox). ACP is not documented in the README, so assume no
  ACP.
- **Headless invocation**: `hermes model` to switch, then the CLI. One-shot flags `UNVERIFIED`.
- **Auth storage**: Nous Portal key plus per-provider keys, configured through `hermes model`.
- **Quota-exhausted signal**: `UNVERIFIED`. Expect HTTP 429 from the portal.
- **Platforms + install**: macOS, Linux, Windows; `$5 VPS` class hardware. Installer documented at
  hermes-agent.nousresearch.com.
- **ToS / automation risk**: Normal portal terms. The agent is designed for automation, so
  unattended use is expected.
- **Gotchas**: This is the largest open agent repo in the lane (269k stars) and it is explicitly
  multi-provider. Its free path depends on Nous Portal, which is a small provider with unpublished
  limits. Good secondary engine, not a primary.
- **Sources**: https://github.com/NousResearch/hermes-agent (README, fetched 2026-12-12) ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/nous-portal/ (verified 2026-12-04).

## MiniMax Code

- **Name / URL / repo**: MiniMax Code. https://code.minimax.io/about · CLI and desktop, macOS and
  Windows.
- **Kind**: CLI agent and desktop app. Coding plus office tasks.
- **Signup tier**: **T1**. Account sign-in; global and mainland accounts use separate sites. Users
  must be at least 16.
- **Free quota**: **Daily check-in credits.** The amount is not published and there is no fixed
  point-to-token rate. `/checkin` in the terminal shows the reward and its expiry. Date checked:
  2026-12-12.
- **Free models**: The free offer is a budget across the catalog, which includes MiniMax M4,
  M3.1 Flash and M3. Model routing on free is unpublished.
- **Claude access**: None.
- **Integration surface**: TUI and desktop. No ACP documented.
- **Headless invocation**: `UNVERIFIED`. The CLI supports a separate account plan and BYOK.
- **Auth storage**: Account sign-in; desktop shows balance in Settings.
- **Quota-exhausted signal**: `/checkin` and the balance display. Error text `UNVERIFIED`.
- **Platforms + install**: macOS and Windows desktop; CLI through the docs.
- **ToS / automation risk**: Daily check-in is a retention mechanic. Automating check-ins across
  accounts is what CreditDaddy does; treat that as a terms risk, not a feature.
- **Gotchas**: The model list is strong (M4, 2.74T total parameters, 66B active, 1M context) but the
  free allowance is opaque. The desktop app is the primary surface.
- **Sources**: https://code.minimax.io/about · https://code.minimax.io/pricing ·
  https://www.minimax.io/ · https://mvalentsev.github.io/awesome-free-ai-coding/providers/minimax-code/
  (verified 2026-12-10).

---

# D. Chinese ecosystem

The pattern here is daily or monthly credits claimed by hand, often on a mobile app or web console.
Quotas are frequently "100 credits" or "X points" with no published token exchange rate. Treat all
numbers as unstable and re-check weekly.

## Qoder (Alibaba)

- **Name / URL / repo**: Qoder. https://qoder.com · CLI docs https://docs.qoder.com · install
  `curl -fsSL https://qoder.com/install | bash` (Windows PowerShell and CMD also documented).
- **Kind**: Desktop, mobile, IDE, JetBrains plugin, **CLI**, and an Agent SDK.
- **Signup tier**: **T1**.
- **Free quota**: Free plan keeps "access to basic models under daily and monthly limits". The Pro
  trial gives 300 credits once, valid 2 weeks, plus unmetered completions and next edits for 2
  weeks. The "Claim 100 Credits Every Day" offer applies during a Pro trial or on an eligible paid
  plan, and each claim lasts 30 days. Date checked: 2026-12-12.
- **Free models**: Basic models only on Free. Names unpublished. Promotions have included MiniMax
  M4 free for a limited time and a Qoder Bot free trial.
- **Claude access**: None on Free. Paid tiers include Claude-class models.
- **Integration surface**: CLI plus Agent SDK that streams responses, controls tool permissions and
  connects MCP servers. No ACP documented.
- **Headless invocation**: `UNVERIFIED`. The CLI is documented as terminal-native with sub-70ms
  startup.
- **Auth storage**: Qoder account; CLI sign-in. Path `UNVERIFIED`.
- **Quota-exhausted signal**: `/usage` style displays in the app; error text `UNVERIFIED`.
- **Platforms + install**: macOS, Linux, Windows.
- **ToS / automation risk**: The daily 100-credit claim is gated to trial or paid users, which is an
  anti-farm control designed after the first wave of farming.
- **Gotchas**: Qoder retired its Lite model tier and several preview models during 2026, so model
  IDs churn. The CLI has an Agent SDK, which is the most useful surface for a load balancer.
- **Sources**: https://qoder.com · https://qoder.com/cli · https://qoder.com/pricing ·
  https://docs.qoder.com/ (release notes and events) ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/qoder/ (verified 2026-12-10).

## Qoder CN (formerly Tongyi Lingma)

- **Name / URL / repo**: Qoder CN. https://qoder.cn
- **Kind**: IDE agent, CLI and plugins for the China market.
- **Signup tier**: **T2 in practice**. Chinese phone number and real-name conventions apply.
- **Free quota**: Limited free usage plus an introductory Pro trial. Numbers `UNVERIFIED`.
- **Free models**: Qwen-family models, names unpublished.
- **Claude access**: None.
- **Integration surface**: IDE, JetBrains plugin, CLI. No ACP documented.
- **Headless invocation**: `UNVERIFIED`.
- **Auth storage**: Alibaba Cloud account.
- **Quota-exhausted signal**: `UNVERIFIED`.
- **Platforms + install**: macOS, Windows, Linux.
- **ToS / automation risk**: Real-name identity makes multi-account use impractical.
- **Gotchas**: Separate product and separate quotas from qoder.com. A load balancer must not treat
  them as one provider.
- **Sources**: https://qoder.cn ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/qoder-cn/ (verified 2026-12-10).

## CodeBuddy / WorkBuddy (Tencent)

- **Name / URL / repo**: CodeBuddy. https://www.codebuddy.ai · docs and account pages at
  https://www.workbuddy.ai · China endpoint https://copilot.tencent.com
- **Kind**: VS Code, JetBrains, CLI, and its own IDE.
- **Signup tier**: **T1**, but **not offered in the United States, India or Russia**. The
  international site, login and extension endpoint were unreachable from US, Indian and Russian
  networks in a 2026-09-25 DNS measurement. Users must be 18+.
- **Free quota**: **100 credits per month per account, plus a 30-credit-per-day activity bonus, plus
  250 welcome credits valid 14 days.** Standard completion allowance is 5,000 completions/month;
  the current promotion makes completions unmetered and enables auto routing across all available
  models. Base and bonus credits expire in their month with no rollover. Pro trial needs a card.
  Date checked: 2026-12-12.
- **Free models**: The vendor does not name them. "Every model open while the promotion runs."
- **Claude access**: **Possible during the promotion**, because all models are open, but the vendor
  does not name models. `UNVERIFIED` whether Claude is included.
- **Integration surface**: CLI exists. No ACP documented. Endpoint geo-blocking means a supervisor
  must detect network failure separately from quota failure.
- **Headless invocation**: `UNVERIFIED`.
- **Auth storage**: Tencent account. Path `UNVERIFIED`.
- **Quota-exhausted signal**: `UNVERIFIED`. The promo end date is unannounced, so quota can change
  without a version bump.
- **Platforms + install**: VS Code, JetBrains, CLI, own IDE. Windows, macOS, Linux.
- **ToS / automation risk**: Geo-restriction plus credit expiry. Multi-account use is the obvious
  abuse and would be easy to detect.
- **Gotchas**: 30 credits/day only pays out if the user is active, which rewards daily use over
  burst use. The site is a JavaScript shell with no server-rendered pricing, so the docs mirror at
  workbuddy.ai is the reliable source.
- **Sources**: https://www.codebuddy.ai · https://www.workbuddy.ai/docs/ide/Account/pricing (as
  cited by the verified list) · https://copilot.tencent.com ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/codebuddy/ (verified 2026-12-10,
  includes the DNS measurement).

## TRAE (ByteDance)

- **Name / URL / repo**: TRAE. https://www.trae.ai · open-source CLI agent at
  https://github.com/bytedance/trae-agent (MIT, 12.2k stars).
- **Kind**: AI IDE (TraeCode), plus a separate open-source CLI agent.
- **Signup tier**: **T1**.
- **Free quota**: **Free $0 plan, Auto mode only.** Limited usage, limited autocomplete,
  5,000 completions/month, 2 concurrent cloud tasks in TraeWork. The Basic usage balance is a
  one-time dollar grant; measurements on different networks read $1 and $3, and one payload listed
  1,000 advanced-model requests without a period. Date checked: 2026-12-12.
- **Free models**: Auto mode routes across models; the routed models are unpublished, so a free
  user cannot choose. Whether Claude is in the Auto pool is `UNVERIFIED`.
- **Claude access**: Unknown on Free. Auto may route to Claude. Do not promise it.
- **Integration surface**: IDE and TraeWork cloud tasks. The open-source `trae-agent` CLI is a
  separate tool with BYOK.
- **Headless invocation**: For the IDE, none. For `trae-agent`, BYOK only.
- **Auth storage**: ByteDance/Trae account.
- **Quota-exhausted signal**: `UNVERIFIED`.
- **Platforms + install**: macOS, Windows, Linux.
- **ToS / automation risk**: Auto-mode routing means the vendor can silently downgrade the model,
  which breaks any quality assumption in a router.
- **Gotchas**: The free plan's "Auto mode only" is the key fact. A load balancer cannot pin a model,
  and cannot detect which model answered except by output style.
- **Sources**: https://www.trae.ai/pricing · https://github.com/bytedance/trae-agent ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/trae/ (verified 2026-12-10).

## Baidu Comate (文心快码)

- **Name / URL / repo**: Baidu Comate. https://comate.baidu.com
- **Kind**: VS Code, JetBrains, Visual Studio, Xcode, its own IDE, and a CLI.
- **Signup tier**: **T2 in practice** (Baidu account, Chinese phone number).
- **Free quota**: Personal Standard includes free code completion with no published amount, plus a
  **one-time 5,000-point grant valid 7 days**. No paid-plan hourly token fallback on Standard.
  Date checked: 2026-12-12 via the verified list page.
- **Free models**: ERNIE-family and unnamed models. Not published.
- **Claude access**: None.
- **Integration surface**: IDE plugins and a CLI. No ACP documented.
- **Headless invocation**: `UNVERIFIED`.
- **Auth storage**: Baidu account.
- **Quota-exhausted signal**: `UNVERIFIED`.
- **Platforms + install**: macOS, Windows, Linux.
- **ToS / automation risk**: Real-name identity. The 7-day grant is explicitly introductory.
- **Gotchas**: The 5,000 points expire in a week, so they are a trial, not a tier. Free completion
  continues indefinitely but is not agentic.
- **Sources**: https://comate.baidu.com ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/baidu-comate/ (verified
  2026-12-10).

## ZCode (Z.ai / Zhipu)

- **Name / URL / repo**: ZCode. https://zcode.z.ai/en · docs and changelog linked from the site.
- **Kind**: Desktop agent harness for GLM-5.4.
- **Signup tier**: **T1**. Z.ai account.
- **Free quota**: **Start Plan: 3,000,000 tokens/day per account per model for the first 5 days**
  (5,000,000/day for glm-5.3-flash). Global Z.ai also offers a Start Plan and shows exact models
  and allowances after sign-in. Date checked: 2026-12-12.
- **Free models**: GLM-5.4, GLM-5.3-Flash, GLM-5-Turbo, GLM-5.3.
- **Claude access**: None.
- **Integration surface**: Desktop GUI. A separate Zhipu coding plan exists for API use. No ACP
  documented.
- **Headless invocation**: `UNVERIFIED`.
- **Auth storage**: Z.ai account in the desktop app.
- **Quota-exhausted signal**: `UNVERIFIED`.
- **Platforms + install**: macOS (Apple Silicon dmg), Windows, Linux per the downloads page.
- **ToS / automation risk**: The Start Plan is a 5-day trial by design. Rotating accounts to extend
  it is abuse.
- **Gotchas**: 3M tokens/day is generous for 5 days and then gone. Good for a burst, useless as a
  steady tier. The desktop app is Electron-class and heavy.
- **Sources**: https://zcode.z.ai/en (fetched 2026-12-12) ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/zcode/ (verified 2026-12-10).

## MiMo Code (Xiaomi)

- **Name / URL / repo**: MiMoCode. https://mimo.xiaomi.com/mimocode ·
  https://github.com/XiaomiMiMo/MiMo-Code (MIT, 13.8k stars, v0.1.18 released 2026-11-27) ·
  npm `@xiaomi-mimo/cli` (0.3.0-alpha.0).
- **Kind**: CLI agent (TUI plus non-interactive mode), desktop app (Xiaomi MiMo Desktop).
- **Signup tier**: **T1**. Xiaomi MiMo Platform OAuth, or import from Claude Code, or Codex OAuth,
  or a provider key, or any OpenAI-compatible endpoint.
- **Free quota**: **The free hosted quota was withdrawn.** The verified list archived MiMo Code on
  2026-07-26 with "vendor-announced shutdown". The GitHub repo is still active and shipping
  releases, so read this as the end of the free Xiaomi-hosted tier, not the end of the CLI. Date
  checked: 2026-12-12. The exact terms of the shutdown were not independently confirmed.
- **Free models**: MiMo-V2.6-Pro and MiMo-V2.6-Flash are the house models. They are also served
  free elsewhere (OpenCode Zen, Freebuff, AIHubMix, Token Harbor, AMD Radeon Cloud Token Factory).
- **Claude access**: None.
- **Integration surface**: TUI · non-interactive mode · `mimo serve` + `mimo attach` over SSH ·
  MCP · skills · hooks · git worktrees · resumable sessions. ACP `UNVERIFIED`.
- **Headless invocation**: `mimo` for TUI. Non-interactive mode exists per the repo description;
  exact flag `UNVERIFIED`.
- **Auth storage**: Xiaomi account OAuth; config in the app data dir. Path `UNVERIFIED`.
- **Quota-exhausted signal**: `UNVERIFIED`.
- **Platforms + install**: macOS, Linux, Windows. `curl -fsSL https://mimo.xiaomi.com/install | bash`
  or PowerShell `irm https://mimo.xiaomi.com/install.ps1 | iex`. TUI does not support Terminal.app;
  use iTerm2 or the VS Code terminal.
- **ToS / automation risk**: Standard. The free tier is gone, so account rotation buys nothing.
- **Gotchas**: The best way to use MiMo models for free now is through OpenCode Zen, Freebuff or
  AIHubMix, not through Xiaomi. Do not ship a recommendation that assumes a free Xiaomi quota.
- **Sources**: https://github.com/XiaomiMiMo/MiMo-Code (README, fetched 2026-12-12) ·
  https://mvalentsev.github.io/awesome-free-ai-coding/ (archive line, fetched 2026-12-12) ·
  GitHub releases API · npm registry.

## ModelScope API-Inference (Alibaba)

- **Name / URL / repo**: ModelScope 魔搭. https://modelscope.cn
- **Kind**: Free model API (OpenAI-style inference) plus community.
- **Signup tier**: **T2**. Requires a bound Alibaba Cloud account with **real-name verification**,
  plus a verified personal email to spend Magicube credits.
- **Free quota**: **200 credits/day on daily login, plus 50 credits/day for binding an Alibaba Cloud
  account.** Calls cost 0.5, 1 or 2 credits by model class, so credits are not a fixed request
  count. Non-commercial, no SLA, concurrency follows platform load. Date checked: 2026-12-12 via the
  verified list page.
- **Free models**: A rotating catalog of open models, including Qwen and DeepSeek families.
- **Claude access**: None.
- **Integration surface**: HTTP API plus an OpenAI-compatible endpoint.
- **Headless invocation**: Any OpenAI-compatible client; `UNVERIFIED` exact base URL and model IDs.
- **Auth storage**: ModelScope token, created in the console.
- **Quota-exhausted signal**: `UNVERIFIED`. Expect an HTTP 429 or a credit-exhausted error.
- **Platforms + install**: HTTP, any OS.
- **ToS / automation risk**: Real-name verification makes multi-account impractical. Non-commercial
  use is a stated condition.
- **Gotchas**: Because credits vary by model class, a load balancer must price each call, not count
  requests.
- **Sources**: https://modelscope.cn ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/modelscope/ (verified 2026-12-10).

## Daily-credit services confirmed to exist, quotas unverified

These were confirmed live on 2026-12-12 as products, and `techysy/CreditDaddy` ships adapters that
claim their daily credits. Numeric quotas were not verified and must not be quoted.

| Service | URL | What was confirmed | Signup tier |
|---|---|---|---|
| QwenWork (千问办公) | https://www.qwenwork.cn | Alibaba office agent with desktop app, pricing page, local task runner. Can build web pages and apps. | T2 likely (Alibaba account) |
| DuMate (百度搭子) | https://dumate.baidu.com | Baidu personal agent. Page is a JavaScript shell. | T2 likely |
| LobsterAI | https://www.lobsterai.com | Site returns an empty document to fetchers; listed as an OFM account channel. | `UNVERIFIED` |
| iFlytek Loomy (讯飞 Loomy) | domain not confirmed | Named as an OFM account channel and in CreditDaddy's list. | `UNVERIFIED` |
| AutoClaw (智谱澳龙) | domain not confirmed | Named in CreditDaddy's list; Zhipu product. | `UNVERIFIED` |
| Raccoon | domain not confirmed | Named as an OFM account channel. | `UNVERIFIED` |
| mirasim | https://mirasim.com | "The live GitHub", a hosted live-repo product with sign-in. CreditDaddy claims daily credits. | `UNVERIFIED` |
| 妙手 (Miaoshou) | domain not confirmed | Named in CreditDaddy's list. | `UNVERIFIED` |
| Doubao (豆包) | https://www.doubao.com | ByteDance assistant, live. CreditDaddy claims daily credits. | T1/T2 |
| 10Router | not fetched | CreditDaddy aggregates quota across it. | `UNVERIFIED` |
| Token Harbor | https://tokenharbor.ai | Named as a free-model gateway by the verified list. | `UNVERIFIED` |
| LongCat (Meituan) | not fetched | Named in CreditDaddy's quota cards. | `UNVERIFIED` |
| River | not fetched | Named in CreditDaddy's quota cards. | `UNVERIFIED` |
| Xiaomi MiMo console | not fetched | Named in CreditDaddy's quota cards. | `UNVERIFIED` |

CreditDaddy itself is worth knowing: AGPL-3.0, local-only (`~/.creditdaddy`, 0600, loopback only),
npm `creditdaddy`, and it handles Qoder, WorkBuddy, ZCode, Trae, MiniMax, ModelScope, Doubao,
Loomy, DuMate, QwenWork, QuWork, AutoClaw, Meoo and Antigravity, plus quota cards for Token Harbor,
MiMo, River, ModelScope and LongCat. It is a maintenance tool, not an agent. Its existence is proof
that this credit economy is large enough to support tooling.

---

# E. New vendor entrants that a router must classify

## DeepSeek Harness (dsh)

- **Name / URL / repo**: DeepSeek Harness. https://www.deepseek.com/harness ·
  https://github.com/deepseek-ai/deepseek-harness (MIT, **293.9k stars**, created 2026-08-13) ·
  docs https://deepseek-harness.github.io/deepseek-harness/
- **Kind**: CLI agent, web UI, desktop app, Python SDK, plugin platform.
- **Signup tier**: **T1**. Install is free. Model calls need a DeepSeek API key, which is paid.
  There is no free monthly grant: the verified free list delisted DeepSeek's promised 5M-token
  signup grant on 2026-07-27 because DeepSeek's own pricing page names no free grant.
- **Free quota**: None from DeepSeek. Free access exists only through community providers and
  plugins, such as OFM's OpenCode and Kilo lanes. Date checked: 2026-12-12.
- **Free models**: Paid DeepSeek V4.1 Flash by default. Free through third parties.
- **Claude access**: No.
- **Integration surface**: `dsh` CLI · web UI · Python SDK · plugins. ACP support is
  `UNVERIFIED`; the plugin model is the intended extension path.
- **Headless invocation**: `dsh` runs the web UI and prints its address. CLI mode exists ("使用其他
  CLI 模式" in the docs). The exact one-shot flag is `UNVERIFIED`.
- **Auth storage**: DeepSeek API key, set in Settings → Models or through the CLI. The web UI
  stores it in the dsh config directory.
- **Quota-exhausted signal**: Standard DeepSeek API errors. `UNVERIFIED` exact text.
- **Platforms + install**: macOS (Apple Silicon), Windows 64-bit desktop builds; Node and pnpm for
  source. MIT.
- **ToS / automation risk**: Standard API terms. The plugin ecosystem is unvetted, and third-party
  plugins can proxy your key.
- **Gotchas**: 293.9k stars in four months makes it the fastest-growing agent platform of 2026 and
  the most likely host for third-party free-model plugins. "Everything is a plugin" means the
  surface a load balancer sees can change without a core release. Treat the plugin index as part of
  the attack surface.
- **Sources**: https://github.com/deepseek-ai/deepseek-harness (fetched 2026-12-12) ·
  https://www.deepseek.com/harness/ · https://deepseek-harness.github.io/deepseek-harness/guide/quickstart ·
  https://mvalentsev.github.io/awesome-free-ai-coding/ (DeepSeek delisting note) · GitHub Search API.

## Kimi Code CLI (Moonshot AI)

- **Name / URL / repo**: Kimi Code. https://www.kimi.com/code · docs
  https://www.kimi.com/code/docs/en/ · CLI docs include a `kimi acp` subcommand.
- **Kind**: CLI agent, desktop app, VS Code extension.
- **Signup tier**: **T2/T3**. Kimi Code is included in Kimi membership. There is no free coding
  quota. An API key is the alternative and is paid per token.
- **Free quota**: None found for the CLI. The consumer Kimi app has a free chat tier, but coding
  runs on membership. Date checked: 2026-12-12.
- **Free models**: K3.1 Pro on top tiers, K3 on eligible plans, K2.7 Code and K2.6 through the API
  platform. K3 is gated by plan tier.
- **Claude access**: None.
- **Integration surface**: **ACP native** (`kimi acp`) · TUI · IDE extension · "Tower" multi-agent
  collaboration (experimental) · remote control. This is one of the few first-party agents with a
  documented ACP subcommand.
- **Headless invocation**: `kimi acp` for ACP. Other headless flags `UNVERIFIED`.
- **Auth storage**: Kimi membership session or `KIMI_API_KEY` style key. Data locations are
  documented in the Kimi Code docs under "Data locations".
- **Quota-exhausted signal**: `UNVERIFIED`.
- **Platforms + install**: macOS, Linux, Windows; npm install per the docs. TypeScript codebase.
- **ToS / automation risk**: Membership terms. ACP use from an editor is intended.
- **Gotchas**: Clixad can launch Kimi CLI on a Clixad account (`clixad code`), which means a free
  Clixad balance can drive a second agent. That is a legitimate cross-tool path worth testing, but
  check both sets of terms.
- **Sources**: https://www.kimi.com/code/docs/en/ (fetched 2026-12-12) ·
  https://www.kimi.com/code/en · https://kimi-cli.github.io/ (independent notes, reviewed
  2026-09-22) · https://github.com/scrape-creators/kimi-code-cli (independent guide) ·
  https://clixad.io/docs/commands.

## Muse Code (Meta)

- **Name / URL / repo**: Muse Code. https://dev.meta.ai/docs/muse-code · Muse consumer at
  https://muse.ai
- **Kind**: CLI agent for terminal and CI, on Muse Spark. Muse consumer is a separate personal agent.
- **Signup tier**: **T3 for Muse Code** (paid subscription only, Meta account required, 18+).
  The **Muse consumer app is free** with a weekly token limit and occasional invite-code bonuses.
- **Free quota**: Muse Code has four paid plans (Everyday, High, Power, Maximum) and no free tier.
  Everyday is "10-50 prompts every 5 hours". Muse consumer: free with a usage limit that refreshes;
  community reports describe invite codes worth up to 1 billion tokens, unverified. Date checked:
  2026-12-12.
- **Free models**: None for Muse Code. Muse consumer uses Muse Spark. Muse Code defaults to
  `muse-spark-1.2`; Muse Wonder and Ember are paid models.
- **Claude access**: None.
- **Integration surface**: CLI (`muse`, headless `muse exec`) · OS sandbox · workflows · session
  messaging · MCP. ACP only through an **unofficial adapter** (`bex-co/muse-code-acp`).
- **Headless invocation**: `muse exec "<task>"` per the awesome list. Auth with `META_API_KEY` in
  CI, or browser sign-in.
- **Auth storage**: `META_API_KEY` environment variable, or the CLI's stored Meta credential.
- **Quota-exhausted signal**: `UNVERIFIED`.
- **Platforms + install**: macOS, Linux, Windows.
  `curl -fsSL https://dev.meta.ai/install.sh | bash` or
  `irm https://dev.meta.ai/install.ps1 | iex`.
- **ToS / automation risk**: Meta's terms apply. Contributor mode changes how prompts and code are
  used.
- **Gotchas**: Muse Code is not free, so it does not belong in a free-tier pool. It is listed
  because other lanes may mistake "Muse is free" for "Muse Code is free". They are different
  products. The invite-code economy is real but unverified and not a stable quota.
- **Sources**: https://dev.meta.ai/docs/muse-code · https://dev.meta.ai/docs/muse-code/subscriptions ·
  https://dev.meta.ai/docs/overview · https://github.com/iamaanahmad/everything-muse
  (docs/07 and docs/17) · https://github.com/bradAGI/awesome-cli-coding-agents.

## Grok Build (xAI)

- **Name / URL / repo**: Grok Build. https://github.com/xai-org/grok-build (Apache-2.0, 28.2k stars) ·
  free plan page https://grok.com/product/build
- **Kind**: CLI agent and TUI, plus a desktop IDE.
- **Signup tier**: **T1** for the "Grok Build (Free)" plan, which the verified list describes as
  "a free coding plan for the desktop IDE formerly known as Cursor". In other words, the free
  Cursor plan was rebranded. Cursor is on the brief's exclusion list, so treat this as the same
  product under a new name.
- **Free quota**: Free plan with `composer-2.5`, `grok-4.5`, `grok-4.6`, `grok-4.7` per the
  verified list. Numbers `UNVERIFIED`.
- **Free models**: Grok 4.5/4.6/4.7 and Composer 2.5 on the free plan.
- **Claude access**: None.
- **Integration surface**: TUI with mouse support, ACP `UNVERIFIED`, headless `UNVERIFIED`.
- **Headless invocation**: `UNVERIFIED`.
- **Auth storage**: xAI/Grok account.
- **Quota-exhausted signal**: `UNVERIFIED`.
- **Platforms + install**: macOS, Linux, Windows per the repo.
- **ToS / automation risk**: Standard.
- **Gotchas**: The naming is a trap. A router that treats "Grok Build free" as a new entitlement
  may double-count the Cursor free plan that other lanes already list.
- **Sources**: https://github.com/xai-org/grok-build ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/cursor-hobby/ (verified
  2026-12-10) · https://github.com/bradAGI/awesome-cli-coding-agents.

---

# F. Student programmes

## GitHub Student Developer Pack

- **Name / URL / repo**: https://education.github.com/pack
- **Kind**: Bundle of offers, including GitHub Copilot.
- **Signup tier**: **T2**. Requires proof of student status (school email, student ID, or enrolment
  documents) and a GitHub account.
- **Free quota**: The Pack itself is bundles. For Copilot, the free individual plan is 2,000
  completions/month plus an unpublished monthly AI-credit allowance and automatic model selection.
  Whether verified students still receive Copilot Pro (unlimited chat) in 2026 is **UNVERIFIED**:
  the docs page I could load now covers teachers and open-source maintainers.
- **Free models**: Copilot Free and Student use automatic model selection. Models are not named.
- **Claude access**: Anthropic models appear in Copilot's model list, but Free and Student tiers
  use automatic selection, so no pinned Claude. `UNVERIFIED` for 2026.
- **Integration surface**: IDE plugins and Copilot CLI. Copilot is on the exclusion list, so it is
  only relevant as a student entitlement, not as a new tool.
- **Headless invocation**: `copilot -p` belongs to lane 02.
- **Auth storage**: GitHub OAuth.
- **Quota-exhausted signal**: Standard Copilot messages.
- **Platforms + install**: Everywhere GitHub runs.
- **ToS / automation risk**: Student verification is identity-bound. Sharing or reselling access is
  a terms violation.
- **Gotchas**: The Pack also includes Azure, DigitalOcean, MongoDB, DataCamp and others. The
  AI-relevant parts are Copilot, Azure credits and JetBrains.
- **Sources**: https://education.github.com/pack (fetched 2026-12-12) ·
  https://docs.github.com/en/copilot/how-tos/manage-your-account/get-free-access-to-copilot-pro ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/github-copilot-free/ (verified
  2026-12-10).

## JetBrains Student Pack and JetBrains AI Free

- **Name / URL / repo**: https://www.jetbrains.com/community/education/ · https://www.jetbrains.com/ai/
- **Kind**: IDE licences plus an AI tier, and the new JetBrains Air agent workspace.
- **Signup tier**: **T2** for the student pack (student verification). **T1** for AI Free with a
  JetBrains account.
- **Free quota**: AI Free gives **3 credits per 30 days** (the window starts at first use of the AI
  licence) plus unmetered code completions. AI Free excludes Android Studio, Community editions of
  IntelliJ IDEA and PyCharm, and unified IDEs without Ultimate or Pro. Date checked: 2026-12-12.
- **Free models**: `mellum` (JetBrains' own model) on AI Free.
- **Claude access**: None on AI Free. Paid AI tiers carry Claude and other providers.
- **Integration surface**: IDE only. **JetBrains Air** is the new agent workspace that runs Claude
  Agent, Codex, Junie, Copilot and OpenCode, and accepts any agent over ACP. Air has its own credit
  system (the demo shows 300/1500 credits used, renewing monthly).
- **Headless invocation**: None for AI Free. Air is a cloud workspace.
- **Auth storage**: JetBrains Account.
- **Quota-exhausted signal**: `UNVERIFIED`.
- **Platforms + install**: JetBrains IDEs, web, CLI and mobile for Air.
- **ToS / automation risk**: Student licences are non-transferable and must be renewed annually.
- **Gotchas**: JetBrains Air is the more interesting signal. It is an ACP-first workspace, which
  means a freecode-style router could appear inside it as an agent. JetBrains also sells Junie CLI,
  which is a separate paid product.
- **Sources**: https://www.jetbrains.com/community/education/ ·
  https://www.jetbrains.com/ai/ (fetched 2026-12-12) ·
  https://mvalentsev.github.io/awesome-free-ai-coding/providers/jetbrains-ai/ (verified
  2026-12-10).

## Azure for Students

- **Name / URL / repo**: https://azure.microsoft.com/en-us/free/students/
- **Kind**: Cloud credits, including Azure OpenAI and Foundry models.
- **Signup tier**: **T2**. Full-time university student verification, no credit card.
- **Free quota**: **$100 credit**, plus free monthly amounts of 20+ services for 12 months (new
  Azure customers), plus 65 always-free services. Renewable annually while enrolled. Date checked:
  2026-12-12.
- **Free models**: Whatever the $100 buys in Azure AI Foundry, including OpenAI models and
  open-weight models. There is no standing free token allowance beyond the credit.
- **Claude access**: None. Anthropic models are available on some clouds but not as an Azure
  student benefit.
- **Integration surface**: HTTP APIs, any OS.
- **Headless invocation**: Any OpenAI-compatible client pointed at the Azure endpoint.
- **Auth storage**: Azure credential plus key or Entra token.
- **Quota-exhausted signal**: HTTP 429 or 403 with Azure error codes.
- **Platforms + install**: Cloud.
- **ToS / automation risk**: Credit is identity-bound. Do not share.
- **Gotchas**: $100 at GPT-6 class prices disappears fast. Treat it as a burst budget for
  evaluation, not a tier.
- **Sources**: https://azure.microsoft.com/en-us/free/students/ (fetched 2026-12-12).

---

# G. "Free Claude" promotions and proxies

## free-claude-code (FCC)

- **Name / URL / repo**: free-claude-code. https://github.com/Alishahryar1/claude-code-free
  (AGPL-3.0)
- **Kind**: Proxy/router that points 12 harnesses at 61 providers, including free ones.
- **Signup tier**: **T0/T1 depending on provider**. The proxy is local and free. Each upstream
  provider has its own tier.
- **Free quota**: The README claims **1.3B+ free tokens per month** across supported free
  providers. That is an aggregate of upstream allowances, not a guaranteed pool. Date checked:
  2026-12-12.
- **Free models**: Whatever the configured providers offer. It supports Anthropic Messages,
  OpenAI Chat Completions, OpenAI Responses and Gemini generateContent wire formats, so Claude Code
  can talk to non-Anthropic models.
- **Claude access**: **No free Claude.** It routes Claude Code's requests to other models. For
  Claude Code it maps Fable, Opus, Sonnet and Haiku roles onto supported models.
- **Integration surface**: Local HTTP proxy. Supported harnesses: Claude Code, Codex, Pi, OpenCode,
  Cline, Hermes, DeepSeek Harness, Grok Build, Muse Code, Aider, Antigravity CLI, VS Code Chat.
- **Headless invocation**: Start the proxy, then launch any harness with its base URL pointed at
  the proxy. Exact command is in the README's Quick Start.
- **Auth storage**: Per-provider keys in the proxy's local config.
- **Quota-exhausted signal**: Passes through upstream errors (429 and provider-specific text).
- **Platforms + install**: Python 3.14 with `uv`. Cross-platform.
- **ToS / automation risk**: **This is the highest-risk category in the lane.** Pointing Claude Code
  at third-party models is a terms grey area for some providers, and the project says it "follows
  provider TOS and removes integrations if they stop being allowed". Verify each provider's terms
  before shipping.
- **Gotchas**: The value is convenience, not new quota. A load balancer should implement the same
  routing natively rather than shelling out to a proxy that may drop providers. The repo is a
  useful catalogue of which providers are considered free.
- **Sources**: https://github.com/Alishahryar1/claude-code-free (README, fetched 2026-12-12).

## Muse invite codes (free Meta tokens)

- **Name / URL / repo**: https://muse.ai · community catalogue
  https://github.com/iamaanahmad/everything-muse/blob/main/docs/17-invite-codes.md
- **Kind**: Consumer personal agent, not a coding CLI.
- **Signup tier**: **T1**. Meta account, US and Canada at launch, 18+.
- **Free quota**: Free with a weekly token limit. Referral codes can add a promotional token bonus;
  community reports describe up to 1 billion tokens, with eligibility and amounts varying.
- **Free models**: Muse Spark.
- **Claude access**: None.
- **Integration surface**: App, web, WhatsApp, Chrome extension. No CLI.
- **Headless invocation**: None.
- **Auth storage**: Meta account.
- **Quota-exhausted signal**: `UNVERIFIED`.
- **Platforms + install**: Apps and web.
- **ToS / automation risk**: Invite codes are single-use or capped, and scams are common. Never pay
  for a code.
- **Gotchas**: Worth knowing because "Muse is free" leaks into "Meta gives free coding". It does
  not. Muse Code is a paid subscription.
- **Sources**: https://github.com/iamaanahmad/everything-muse (docs 01 and 17, fetched 2026-12-12) ·
  https://dev.meta.ai/docs/muse-code/subscriptions.

## Claude Fable free windows (historical, and why it matters)

- **Name / URL / repo**: Anthropic plan promotions. Example coverage:
  https://claude5.ai/en/news/claude-fable-5-free-access-june-9-22-pro-max-team-enterprise
- **Kind**: Promotion on paid Anthropic plans.
- **Signup tier**: **T3**. Requires a Pro, Max, Team or Enterprise plan. Not a free account.
- **Free quota**: Fable 5 was free to paid plans from 2026-06-09 to 2026-06-22. This is a
  time-boxed upgrade for paying users, not a free tier.
- **Free models**: Fable 5 during the window.
- **Claude access**: Yes, but only for existing subscribers.
- **Integration surface**: Same as Claude Code and Claude apps.
- **Headless invocation**: N/A.
- **Auth storage**: N/A.
- **Quota-exhausted signal**: N/A.
- **Platforms + install**: N/A.
- **ToS / automation risk**: N/A.
- **Gotchas**: Several "free Claude" headlines in 2026 were this pattern: temporary access for
  subscribers, or a referral week. A load balancer should classify them as T3 and never as a
  standing free tier. The HN essay "Fable and the end of the free lunch" (2026-08-23) reflects the
  same trend: frontier Claude is moving away from free access, not toward it.
- **Sources**: https://claude5.ai/en/news/claude-fable-5-free-access-june-9-22-pro-max-team-enterprise
  (as linked from HN item 48476085) · https://news.ycombinator.com/item?id=49411468.

---

## Summary table

| # | Tool | Tier | Free quota | Claude? | Surface |
|---|---|---|---|---|---|
| 1 | Ante | T0 | Unlimited local (Qwen3.8-27B); BYOK otherwise | No | ACP native + `-p --output-format json` |
| 2 | miniagent | T0 | Unpublished public fallback | No | `--json`, text |
| 3 | OpenMonoAgent | T0 | Unlimited local | No | TUI / PTY |
| 4 | mac code | T0 | Unlimited local | No | PTY |
| 5 | Destiny | T0 (starter) | Unmetered local chat, 1 task | No | GUI only |
| 6 | locally-uncensored | T0 | Unlimited local | No | GUI only |
| 7 | dsh-our-free-model | T0 (free lanes) | Upstream-defined, no numbers | No | Local HTTP gateway (3 wire formats) |
| 8 | Freebuff | T1 | 30 h/day in 24 countries; other countries unpublished | No (Haiku paid) | TUI + GUI |
| 9 | Clixad | T1 | 60,000 credits/day (145 Haiku turns) | **Haiku 5.5** | `-p`, `ask`, TUI; OpenAI-only gateway |
| 10 | OmniRush | T1 | Daily refill, no cap published | No | Desktop + CLI |
| 11 | CCode | T1 | $2/5h, $5/wk, $10/mo; 4 concurrent | No | TUI |
| 12 | Autohand Code | T1 (GitHub 30d) | 15 credits/5h, 100/mo | No | TUI + IDE |
| 13 | TheGitAI | T1 (phone possible) | 5h/weekly/monthly windows | Cheaper tiers only | CLI + desktop |
| 14 | Evot | T1 | Unpublished | Unknown | TUI |
| 15 | CodeGPT | T1 | 10 interactions/day | BYOK | IDE only |
| 16 | Google Jules | T1 | 15 tasks/day, 3 concurrent | No | Web only |
| 17 | Hermes Agent | T1 | Nous Portal free models, unpublished | No | TUI + gateway |
| 18 | MiniMax Code | T1 | Daily check-in credits | No | TUI + desktop |
| 19 | Qoder | T1 | Basic models; 300 credits trial | No | CLI + Agent SDK |
| 20 | Qoder CN | T2 | Limited + trial | No | IDE + CLI |
| 21 | CodeBuddy | T1 (geo-blocked) | 100/mo + 30/day + 250 welcome | Possible in promo | CLI + IDE |
| 22 | TRAE | T1 | Auto only; 5,000 completions/mo | Unknown | IDE |
| 23 | Baidu Comate | T2 | 5,000 points once, 7 days | No | IDE + CLI |
| 24 | ZCode | T1 | 3M tokens/day for 5 days | No | Desktop |
| 25 | MiMo Code | T1 | Free hosted quota withdrawn | No | TUI + non-interactive |
| 26 | ModelScope | T2 | 200 + 50 credits/day | No | HTTP API |
| 27 | DeepSeek Harness | T1 (paid key) | None from vendor | No | CLI + web + SDK |
| 28 | Kimi Code | T2/T3 | None (membership) | No | **`kimi acp`** |
| 29 | Muse Code | T3 | None (4 paid plans) | No | `muse exec`; unofficial ACP |
| 30 | Grok Build | T1 | Rebranded Cursor free plan | No | TUI |
| 31 | GitHub Student Pack | T2 | Copilot Free limits; Pro `UNVERIFIED` | Auto only | IDE + CLI |
| 32 | JetBrains AI Free | T1/T2 | 3 credits/30 days + completions | No | IDE; Air is ACP-first |
| 33 | Azure for Students | T2 | $100 + 65 always-free services | No | HTTP API |
| 34 | free-claude-code | T0/T1 | Aggregate 1.3B tokens/mo claim | Proxies to others | Local proxy |
| 35 | Muse (consumer) | T1 | Weekly token limit + invite codes | No | App/web only |

## Best fits for freecode, ranked

1. **Ante**: the only tool here with T0, ACP, JSON headless, a 15 MB binary and a real benchmark.
   Spawn it as the offline last resort and as the ACP-native engine.
2. **Clixad**: the only clean free Claude, with a published daily pool, a headless `-p` mode and
   exact quota strings. It is the best T1 cloud worker.
3. **Freebuff**: the largest published allowance (hours, not tokens), but ad-funded and
   data-hungry. Use it for long unattended runs, not for sensitive code.
4. **OmniRush**: frontier GPT-6 for free with a daily refill, if the allowance survives. Verify the
   actual cap before ranking it highly.
5. **CCode and TheGitAI**: transparent dollar-denominated free budgets, easy to model and fail
   over. Both are T1 with GitHub sign-in.
6. **CodeBuddy, Qoder and the daily-check-in group**: high total capacity if you automate claiming,
   but geo-blocks, real-name checks and monthly expiry make them a scheduled job, not a hot pool.
7. **Miniagent**: the no-install fallback. Excellent for a first-run experience before any account
   exists.

## Quota signal cheat sheet (verified strings only)

| Tool | Signal |
|---|---|
| Clixad | `"Out of credits (this needs about …)."` / `"Not enough credits for this turn"` |
| Clixad | `"Not signed in, or the stored token isn't valid for this gateway."` |
| Clixad | `"The gateway did not answer that request (503), so it never reached Clixad."` |
| Clixad | `"Clixad is currently down due to high demand. Please check again later."` |
| OpenCode Zen (context) | `"Free usage limit reached"` prefix, from the shared signals file |
| Everything else | `UNVERIFIED`. Detect via HTTP 429 and the tool's own refusal text. |

---

## GitHub trending and Show HN sweep (what was seen, and why it is or is not an entry)

GitHub Search API, repos created after 2026-02-01, sorted by stars, fetched 2026-12-12. Only the
free-relevant ones became entries above.

| Repo or Show HN | Stars / date | Classification |
|---|---|---|
| `deepseek-ai/deepseek-harness` | 293.9k / 2026-08-13 | Entry 27. Vendor harness, paid key. |
| `NousResearch/hermes-agent` | 269k / v1.0.2 | Entry 17. Free via Nous Portal. |
| `XiaomiMiMo/MiMo-Code` | 13.8k / 2026-06-10 | Entry 25. Free quota withdrawn. |
| `omnirush-ai/omnirush-gui` | 5.2k / 2026-09-21 | Entry 10. Free frontier models. |
| `StartupHakk/OpenMonoAgent.ai` | 1.9k / 2026-04-30 | Entry 3. Local, T0. |
| `Ebony-Vinyl/dsh-our-free-model` | 97.5k / 2026-09-24 | Entry 7. Free-model plugin. |
| `AntigmaLabs/ante` | HN 2026-08-10, 169 points | Entry 1. T0, ACP. |
| `PurpleDoubleD/locally-uncensored` | 8.1k / 2026-03-24 | Entry 6. Local studio. |
| `walter-grace/mac-code` | 1.0k / 2026-03-23 | Entry 4. Local Mac. |
| `Twigpine/openclaude` | 34.8k / 2026-04-01 | "runs anywhere, uses anything". Fork of the leaked Claude Code. Not verified for free models. Lead. |
| `herdrdev/herdr` | 55.3k / 2026-03-27 | Agent runtime and multiplexer. No bundled model. Lane 12. |
| `cheaper-inference/OmniRoute` | 93.6k / 2026-02-13 | "~11.8B free tokens a month, 423 providers, 284 free models". A provider router, lane 04/12. |
| `tashfeenahmed/freellmapi` | 64.8k / 2026-04-21 | "10.1B tokens a month, 87 free providers". Lane 04. |
| `mksglu/context-mode` | 37.5k / 2026-02-23 | Context tool for agents. Not a provider. |
| `garrytan/gstack` | 143.7k / 2026-03-11 | Workflow guardrails for Claude Code. Not a provider. |
| `openclaw/acpx` | 3.5k / 2026-02-17 | Headless ACP client. Belongs to lane 07. |
| `formulahendry/vscode-acp` | 423 / 2026-02-08 | ACP client for VS Code. Lane 07. |
| `bex-co/muse-code-acp` | 14 / 2026-08-26 | Unofficial Muse Code ACP adapter. Lead. |
| `shubzkothekar/antigravity-acp` | 96 / 2026-06-28 | ACP server for Antigravity `agy`. Lane 07. |
| `BrokkAi/mjolnir` | 141 / 2026-05-18 | Manager for Codex, Claude Code, Muse Code, Kimi Code, Grok Build, DeepSeek Harness. Prior art. |
| `richet/bounce-router` | HN 2026-09-08 | TUI failover across Claude, Codex and Muse. Prior art. |
| `saadnvd1/hydra` | HN 2026-04-21 | "Never stop coding when your AI CLI hits a rate limit". Prior art. |

Show HN also surfaced the ad-funded category directly: "A free CLI coding agent, powered by ads"
(Freebuff, 2026-06-17) and "Clixad, free AI coding agent funded by an offerwall" (2026-08-13). Both
were low-point submissions, which is why they are invisible to popularity-ranked lists and why this
lane exists.

## Leads not chased

- **Product Hunt** returned Cloudflare 403 to every automated request. No Product Hunt launches
  could be verified. This is a real gap: the lane was asked for Product Hunt and it is not covered.
- **Poolside `pool`**: headless `pool exec`, ACP client and server, Laguna models. Free plan
  unknown. https://poolside.ai
- **Command Code**: `npm i -g command-code`, taste-1 model, $1/mo entry plan. Not free, so excluded,
  but the free-tier question is open. https://commandcode.ai
- **FetchCoder (Fetch.ai)**: ASI1-powered CLI, TUI plus API server. Free allowance unknown.
- **Junie CLI (JetBrains)**: LLM-agnostic CLI, paid. Free tier unknown.
- **Devin Desktop (formerly Windsurf)**: free plan with `swe-1.6`. Windsurf is excluded, but the
  rename matters for stale lists.
- **Antigravity CLI (`agy`)**: Google's free individual plan with Gemini 4 Hydrogen. Covered by
  other lanes, but it now has an unofficial ACP server (`shubzkothekar/antigravity-acp`) and an
  adapter used by dsh (`weijiafu14/dsh-agy-native`).
- **Claw Code**: 195k stars, a clean-room Claude Code rewrite born from the March 2026 source leak.
  License and free-model support not checked. https://github.com/ultraworkers/claw-code
- **Oh My OpenAgent**: 71.4k stars, multi-harness over OpenCode, Codex and Pi. Source-available
  (SUL-1.0). Free-tier story not checked.
- **Codewhale**: Rust agent, formerly `deepseek-tui`, `codewhale exec` headless. BYOK.
- **Reasonix**: single Go binary with ACP, four surfaces. BYOK.
- **jcode**: 22.4k stars, 40+ providers with built-in OAuth. Possible free OAuth paths not checked.
- **Prime Agent**: IPython-kernel agent, `/refine`, daemon sessions. Free path not checked.
- **Orca (Stably), Herdr, Multica, Paseo, cmux, AionUi**: orchestrators, not free-model providers.
  Belong to lane 12.
- **Bounce Router**: TUI over Claude, Codex and Muse with usage failover. Direct prior art for
  freecode. https://github.com/richet/bounce-router
- **Hydra**: "Never stop coding when your AI CLI hits a rate limit". Direct prior art.
  https://github.com/saadnvd1/hydra
- **Tierwyn, Offrun, Kota, Cerium, Harness Relay, Ax**: meta-harnesses with failover or
  cross-agent messaging. Prior art for lane 12.
- **LobsterAI, Raccoon, iFlytek Loomy, AutoClaw, 妙手**: confirmed only as names in OFM and
  CreditDaddy. Domains and quotas unverified.
- **StepFun, Tencent Hunyuan, ByteDance Doubao coding CLI, Baidu ERNIE CLI**: the model families
  exist, but no free coding CLI with a published quota was found in the time available.
- **Grok Build free plan numbers**: the verified list maps it to the old Cursor Hobby page. The
  actual quota was not read.
- **Muse Code ACP adapter**: `bex-co/muse-code-acp` exists but is unofficial and was not tested.
- **Kimi Code free tier**: not found. Kimi membership pricing is JavaScript-rendered.
- **CodeBuddy CLI headless flags**: not found. The docs are JavaScript-rendered.
- **Qoder CLI headless and ACP**: Agent SDK exists, but no ACP or one-shot flag was verified.
- **Miniagent public fallback**: the model and endpoint are undocumented. Reading the script would
  answer it, but the brief forbids installing or running the tools, and fetching the script to read
  it was not necessary for the quota analysis.
- **Freebuff headless mode**: no evidence of one. Treat as TUI only until proven otherwise.
- **OpenMonoAgent headless mode**: undocumented.
- **Chinese real-name requirements**: assumed for Baidu, ModelScope and Qoder CN based on platform
  norms and the ModelScope documentation. Not tested.
