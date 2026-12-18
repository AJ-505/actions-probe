# Lane 14: CLI- and agent-bound free tiers (the tool owns the quota)

Researched 2026-12-12. Every number below was fetched live today unless marked `UNVERIFIED`.
`websearch` returned HTTP 429 for the whole session, so this lane is built from direct
`curl -4` against official docs (many sites serve Markdown twins: antigravity.google,
docs.grok.com, docs.qoder.com, docs.cline.bot, dev.meta.ai, kiro.dev), plus the GitHub
issues API, the HN Algolia API, and community measurements plus issue reports.

Scope rule: these are tools where the vendor's own account holds the quota. The tool is
the bucket. That matters for freecode because it means the *product* must be spawned,
not the model endpoint called (except OpenCode Zen, which is a plain API).

---

## Headline: the lane is bimodal, and the middle is empty

Three things changed the shape of this lane since lane 02 was written:

1. **FreeBuff is real, free, unlimited, and it is a terminal coding agent.** Ad-funded,
   `npm install -g freebuff`, DeepSeek V4.1 Flash Fast at 1M context as the default free
   model, no monthly cap, no card, no API key. Full access in a list of 24 countries
   (US, CA, GB, AU, NZ, IE, NO, SE, DK, FI, NL, AT, LU, IS, DE, CH, FR, ES, IT, PT, BE,
   LI, MT, KR); limited mode everywhere else and on any VPN. This is the single largest
   $0 capacity source found in either round, and it is not in the brief's tool list.
2. **Clixad is a working ad-funded agent with published daily arithmetic.** 60,000
   credits a day per account (100,000 credits = $1), which the vendor itself converts to
   "roughly 250 turns on GPT-5 Nano, 145 on Claude Haiku 5.5 or 24 on Kimi K2.5".
3. **Antigravity is generous-looking and quota-opaque.** The free Individual plan is $0
   with Gemini 4 Hydrogen and a weekly quota that Google refuses to publish. Every
   community report says the pool dies faster than the token cost implies: a cold turn
   in `agy` sends ~16.8k tokens of system prompt, tool schemas, MCP servers and skills
   *before your prompt*, and implicit prompt cache dies after 5 minutes idle. So the
   unit that matters is not "requests" but "cold turns".

The middle of the lane is dead: Qwen Code OAuth free tier, Amp Free, Gemini CLI free,
Codex CLI on ChatGPT Free, Cursor Hobby under its old name, Rovo Dev CLI. Each of those
is a "no" below, with the source that says so.

---

## 1. FreeBuff (CLI, Desktop, Browser) - the biggest bucket

- **Free models (exact)**: `DeepSeek V4.1 Flash Fast` (default at full access, 1M
  context), `DeepSeek V4.1 Flash`, `DeepSeek V4.1 Flash Efficient` (default at limited
  access), `Solar Pro 4` (500K, text), `Solar Mini 4.5` (500K, text), plus experimental
  `Beam 1.0`, `Glyph Cluster`, `Nemotron 3.5 Lightning` (256K). All listed as
  "Free (full and limited access)" in the repo README's model table.
- **Quota**: "unlimited usage ... no subscription, credit card, API key or monthly cap".
  There is **no published request, token or dollar number**, and none is implied: ads
  inside the app pay for inference.
- **Reset window**: none. There is no bucket to reset.
- **At the limit**: no limit is documented. The observable degradation is regional:
  outside the full-access country list, or over a VPN, you get **limited mode**, whose
  default model is DeepSeek V4.1 Flash Efficient. Queueing under load is
  `UNVERIFIED`.
- **Surface**: CLI (`npm install -g freebuff`), Desktop app (parallel agents isolated in
  git worktrees), browser workspace, and `@codebuff/sdk` ("build custom agents or embed
  them in another application"). The open multi-agent framework is in the same repo. A
  `--print`/headless flag is **not documented** in the README or the /cli page;
  `UNVERIFIED`. The SDK is the realistic embedding path.
- **ToS / automation**: no published ban on automation; it is a first-party CLI agent,
  single account, no pooling. The real constraint is **data**: the README's own data-use
  block says some models "collect limited data for advertising, AI training, and sharing
  or selling with third parties", and that it may "analyze this data ... to personalize
  ads and train ad models". Do not point this at a confidential repo.
- **Gotchas**: the country list is the product. A user in a listed country gets full
  access; a user behind a VPN gets limited mode, and the docs state that as expected
  behaviour, not a bug to route around. Proxying it to recover full access is the kind of
  thing that gets an account closed.
- **Sources**: https://freebuff.com/llms-full.txt , https://raw.githubusercontent.com/CodebuffAI/freebuff/main/README.md ,
  https://freebuff.com/code , https://freebuff.com/cli (2026-12-12).

---

## 2. OpenCode Zen free models - the only measured bucket in the project

- **Free models (11, from the live model list)**: `big-pickle`, `mimo-v2.6-flash-free`
  (Xiaomi MiMo V2.6 Flash), `deepseek-v4.1-flash-free`, `iceman-free`,
  `nemotron-3.5-super-vl-free`, `nemotron-3.5-lightning-free`, `hy4-flash-free`,
  `subq-savant-1.4-free`, `muse-ember-1.1-free`, `flint-v1.1-free`, `jev-1.13-free`
  (decision model, no tool calls, excluded from freecode). All are `price: 0` for input,
  cached input and output in `GET https://opencode.ai/zen/v1/models`. Free variants are
  capped at 200K context / 32K output (big-pickle, mimo, deepseek), 262K/131K (iceman,
  nemotron-lightning, flint), 1M+ (nemotron-super-vl, hy4, muse-ember, subq-savant).
- **Quota (our own measurement, the calibration point for the whole project)**: 218
  agent requests in ~29 minutes across 12 parallel lanes before
  `FreeLimitGoActiveError`. 1.01M uncached input, 11.6M cache-read input, 31K output,
  33K reasoning. At the paid Zen price of `deepseek-v4.1-flash`
  ($0.12/M in, $0.0024/M cached in, $0.48/M out) that is **$0.18**.
- **Reset window**: daily. `retryAfter` pointed at 00:50 UTC.
- **At the limit**: hard stop, typed error (`FreeLimitGoActiveError`), no silent
  downgrade to a weaker model, no fallback to paid.
- **Surface**: plain OpenAI-compatible HTTP at `https://opencode.ai/inference/openai/v1`.
  Trivially headless. This is the only entry in the lane that is an API rather than a
  subprocess.
- **ToS**: no account is required for the free models, so there is no entitlement to
  abuse. OK.
- **Gotchas**: the 11 free ids are not stable; three of them are named after labs that
  did not exist a year ago. Query the endpoint rather than hard-coding.
- **Sources**: `GET https://opencode.ai/zen/v1/models` (2026-12-12), plus our own
  measured run recorded in BRIEF2.

---

## 3. Google Antigravity CLI (`agy`) - free Individual, Gemini 4 Hydrogen, weekly

- **Free model**: **Gemini 4 Hydrogen only**, at all thinking levels (low, medium, high,
  `xhigh` via `--effort xhigh`). Neon, Carbon, Argon, Orchestrator, Gemini 3.6/3.7/3.8
  Flash, Gemini 3.1 Pro, Claude Sonnet 5.5 and Claude Opus 5.5 are all ❌ for
  Free/Google AI Plus. Hydrogen is documented as "the default model for Free, Google AI
  Plus, and standard Google AI Pro trial accounts".
- **Quota**: pricing page, verbatim: "Baseline agent quota refreshed weekly", "For
  individuals $0/month", models "Gemini 4 Hydrogen". Plans page adds "A meaningful quota,
  refreshed weekly" plus "A weekly rate limit", and says limits "correlate with the amount
  of work done by the agent". **No figure is published anywhere, by design.** `agy usage
  --json` reports a percentage and a reset time, not a budget.
- **Community numbers (all secondary, directionally consistent)**:
  - Each `agy` turn on a fresh conversation ships **~16,816 tokens** of system prompt,
    tool declarations, MCP servers and skills before the user prompt (measured, with
    binary-level confirmation of a 4m45s cache staleness cutoff).
  - Prompt cache dies between **4m45s and 5m00s** idle, so a normal read-the-diff pause
    re-bills the whole prefix.
  - Reports of exhaustion after "a few simple prompts", "about 15 minutes", "one test
    prompt", and one task a week, on both Free and paid tiers. Reset timers observed:
    `143h57m`, `167h54m`, `126h51m` (i.e. a 7-day window minus progression).
  - One 2026-11-26 issue measures background safety pre-checks silently draining the
    5-hour and weekly pools at **~2.6x** normal burn when they hit HTTP 429.
  - **Conclusion: the quota exists, is weekly, is real, and its absolute size is
    UNVERIFIED. Any tokens/day figure in this lane's table is an assumption, not a
    measurement.**
- **At the limit**: hard stop. The CLI prints `⚠ Individual quota reached.` with
  `Resets in <N>h<N>m<N>s.` and exits. Headless uses the JSON envelope with
  `status: ERROR`, exit 1. No silent downgrade: an unknown `--model` in headless mode
  exits 1 rather than falling back.
- **Surface**: **ACP native** (`agy acp`), headless JSON and stream-json
  (`agy -p --output-format json|stream-json`), multi-turn on one process via
  `--input-format stream-json`, and `agy usage --json` for machine-readable remaining
  quota. Best surface in the lane.
- **ToS**: **explicitly permitted, and the only vendor that writes both halves down.**
  Forbidden: using entitlements or OAuth tokens inside third-party software outside the
  Antigravity runtime; repurposing the harness as a raw model proxy; sharing, pooling or
  reselling entitlements. Permitted: "running the unmodified Antigravity CLI in headless
  mode (`agy -p`) ... including calling it as a tool or subagent from another harness",
  and wrapping it over ACP. So: OK, with the caveat that freecode must spawn `agy`, never
  read its keyring.
- **Gotchas**: headless **soft-denies** approval-requiring tools and still exits 0. A
  supervisor that trusts exit codes reports success on a no-op. Slash commands (`/usage`,
  `/model`) break the JSON stream; run them as separate invocations. Weekly pool is a bad
  fit for bursty fan-out: take a daily slice.
- **Sources**: https://antigravity.google/pricing , /docs/plans , /docs/models ,
  /docs/cli/credits , /docs/cli/commands/usage (all fetched 2026-12-12); community:
  https://asubedi.com.np/blog/why-antigravity-eats-weekly-quota-fast/ ,
  github.com/google-antigravity/antigravity-cli issues #46, #789, #1072, #1650, #1886.

---

## 4. Clixad - ad-funded agent with published daily arithmetic

- **Free models (exact, "budget models", free every day)**: `GPT-5 Nano`, `GPT-6 Luna`,
  `Claude Haiku 5.5`, `GLM 5.3 Flash`, `DeepSeek V4.1 Flash`, `Gemini 3.5 Flash-Lite`,
  `Kimi K2.5`, plus `Gemini 3.8 Flash` as a budget model until 2027-01-15. Everything
  else (Sonnet 5.5, Opus 5.5, GPT-6 Sol, Kimi K2.7 Code, Gemini 4 Hydrogen) runs on
  credits.
- **Quota, in the vendor's own words**: "They share a daily free limit per account
  (**60,000 credits' worth of usage**) inside a total daily budget across everybody. That
  limit is roughly **250 turns on GPT-5 Nano, 145 on Claude Haiku 5.5 or 24 on Kimi
  K2.5**." Credits convert at **100,000 credits = $1**, so the free daily grant is
  **$0.60** of list value. Earning cap from offers is 500,000 credits/day ($5).
- **Reset window**: daily, 00:00 UTC. A daily login streak raises the limit for that day
  and the next; rating an answer every 50th turn pays a little.
- **At the limit**: soft degradation, not a stop. "When either limit is reached the model
  simply costs credits again for the rest of the day, and the offerwall is how you get
  them." A new account starts with zero credits (since 2026-11-14) and no signup bonus.
- **Surface**: terminal TUI only (`npm install -g clixad`). **No headless, JSON, ACP or
  pipe mode is documented**; `CLIXAD_SPONSOR=0` disables the ad line. Not spawnable by
  freecode today without a PTY driver.
- **ToS**: single account, GitHub OAuth, no key sharing. OK with caveat: the free tier is
  inside a *global* daily budget, so your capacity depends on other users, and the
  business model is an offerwall you are expected to use.
- **Sources**: https://clixad.io/llms.txt (the numbers above are verbatim),
  https://clixad.io/is-clixad-safe , https://clixad.io/ (2026-12-12).

---

## 5. GitHub Copilot CLI - Copilot Free

- **Free models**: **auto model selection only**. The plans table says "Models: Auto model
  selection only" for Free and Student. You may not pass `--model` on Free; the request
  fails. Auto may route to a Claude model, so it is a "maybe Claude" channel.
- **Quota**: Copilot Free gets "an allowance of GitHub AI Credits" plus **2,000 code
  completions per month**. GitHub **does not publish the Free AI-credit number** in the
  plans table (it publishes Pro 1,000+500, Pro+ 3,900+3,100, Max 10,000+10,000). The
  legacy figure, quoted by a secondary source dated 2026-11-28, is **50 chat requests a
  month**, which is consistent with the old premium-request model but is superseded by
  AI credits. Treat 50 as stale-but-plausible, the credit allowance as UNVERIFIED.
- **Credit value**: $0.01 per AI credit is the published rate for org overage, so 1,000
  credits ≈ $10.
- **Reset window**: monthly, 00:00:00 UTC on the 1st. Credits do not carry over.
- **At the limit**: hard stop for that surface until the month rolls over. Documented exit
  codes: nonzero on interruption or empty final response, 130 on Ctrl-C, 143 on SIGTERM.
  The exact credit-exhaustion string is UNVERIFIED, but `/usage` shows session and weekly
  progress bars, and the changelog mentions reporting "WebSocket quota and spending limit
  errors without retrying".
- **Surface**: **ACP native** (`copilot --acp --stdio` or `--port`), headless JSONL
  (`copilot -p --output-format json`), plus a headless server container image. ACP accepts
  no per-session model or effort settings; the launcher fixes `--available-tools`,
  `--effort`.
- **ToS**: automation is documented and first-class; PAT with `Copilot Requests` is
  sanctioned. Seat sharing and account rotation are not. **OK**, with the caveat that a
  free account cannot pin a model, so freecode cannot route by model name.
- **Gotchas**: detect the plan before passing `--model`. `--assisted-approval` is the
  sane middle ground for unattended runs. Budget a large binary and frequent updates
  (`--no-auto-update`).
- **Sources**: https://docs.github.com/en/copilot/get-started/plans ,
  .../copilot/concepts/billing/individual-plans ,
  https://raw.githubusercontent.com/github/copilot-cli/main/README.md (2026-12-12);
  secondary: https://clixad.io/github-copilot-alternative/ .

---

## 6. Grok Build / `grok` CLI (xAI) - free plan includes Grok 4.7

- **Free models (exact)**: **Free and Plus include only first-party models: Grok 4.7,
  Grok 4.6, Grok 4.5, and Composer 2.5.** Claude, Gemini and GPT routes are Premium and
  above, billed at API list price from prepaid credit. This is a 2026 change worth
  flagging: the free tier now reaches xAI's flagship, not a cut-down model.
- **Quota**: "Free | $0 | Limited". Every paid plan has one weekly pool shared across Grok,
  Grok Build and the apps; the Free plan sits in the same family. **No number for Free.**
  Plus is $8/mo and is labelled "Base", Premium 4x, Super 15x, Ultra 50x. Because the
  ladder is relative, even the paid numbers do not yield an absolute.
- **Reset window**: weekly for The X Subscription (including Free); monthly billing cycle
  for legacy plans (Hobby, Start, Pro, Pro+, Ultra).
- **At the limit**: a notification in the editor, then: use prepaid credit, wait for the
  weekly reset, or upgrade. No silent model downgrade is documented. Unused included
  usage does not roll over.
- **Surface**: **ACP native** (`grok agent stdio`), headless `-p` with
  `--output-format plain|json|streaming-json`, sessions, `--no-auto-update`,
  `--no-alt-screen`. Second-best surface after Antigravity.
- **ToS**: automation is documented and expected; limits are per account. Multi-account
  rotation is the risk, single account is fine. **OK.**
- **Gotchas**: `grok models` lists what your plan actually serves. Individual plans have
  Cost mode only (no Router Balance/Intelligence). Third-party models are never free.
  Legacy "Cursor Hobby" is the same plan family under an old name, so Cursor's free tier
  and Grok's free tier are one bucket, not two.
- **Sources**: https://docs.grok.com/build/agents-window/help/account-and-billing/pricing.md ,
  .../help/models-and-usage/usage-limits.md , .../help/models-and-usage/available-models.md ,
  https://docs.grok.com/x-subscription/pricing.md , .../usage-limits.md ,
  https://docs.grok.com/build/cli/headless-scripting.md , .../reference.md (2026-12-12).

---

## 7. Kiro CLI (AWS) - 50 credits a month, free Claude Sonnet 4.5

- **Free models** (Free column ✓ in the model table): **Claude Sonnet 4.5** (1.3x),
  Claude Sonnet 4.0 (1.3x, EOL), **Auto** (1.0x), **DeepSeek 3.2** (0.25x),
  **MiniMax M2.5** (0.25x), **MiniMax M2.1** (0.15x), **Qwen3 Coder Next** (0.05x).
  GLM-5 (0.5x), Kimi K3, Grok 4.7, the GPT-5.6 family, Opus 5.5 and Haiku 5.5 show four
  checks (Pro and up), not five, so they are **not** on Free. That corrects lane 02, which
  listed GLM-5 as free.
- **Quota**: **50 credits per month, perpetual**. Pricing FAQ: "the perpetual Kiro Free
  tier, which includes 50 credits per month. The Free Tier includes access to open weight
  models and Claude Sonnet 4.5, with limits." A credit is "a unit of work in response to
  user prompts"; simple prompts can cost less than 1, spec tasks more than 1; metered to
  two decimals.
- **Credit value**: add-on credits are **$0.04 each**, so 50 credits = **$2.00/month**
  paid-equivalent = $0.066/day.
- **Reset window**: monthly, start of the billing month. No rollover.
- **At the limit**: hard stop; buy add-ons or wait. Exit codes are documented: 0 success,
  1 general failure/auth/operation failed, 3 required MCP startup failure, 4 agent or mode
  unavailable. Quota exhaustion is almost certainly 1.
- **Surface**: **ACP native** (`kiro-cli acp --agent X`), headless
  (`kiro-cli chat --no-interactive`, `--trust-all-tools`, `--v3|--v2`).
- **ToS**: headless CI is a documented first-class feature. **OK.**
- **Gotchas**: 50 credits is tiny. Use Qwen3 Coder Next (0.05x) for bulk, which stretches
  the month to ~1,000 prompts, and spend Sonnet only on hard reasoning (~38 Sonnet-weight
  units). Kiro CLI 3.x defaults to the V3 harness in the IDE but V2 in a local headless
  run; always pass `--v3` or `--v2`.
- **Sources**: https://kiro.dev/pricing/ , https://kiro.dev/docs/models/ ,
  https://kiro.dev/docs/cli/headless/ , .../acp/ , .../reference/exit-codes/ (2026-12-12).

---

## 8. JetBrains Junie (Air / Junie CLI)

- **Free model**: **Junie Lite**, "a free model on every JetBrains account, no card
  needed", runs on JetBrains servers. Any frontier model requires AI credits or BYOK.
  Junie now lives inside **Air**; the old IDE plugin is retired (off in 2026.3, dead in
  2026.2 from 2026-12-03).
- **Quota**: **UNVERIFIED**. The marketing page says "Start free" and "Junie Lite is free
  in every JetBrains account" without a request, token or session number. The offer is
  footnoted "valid until 31 Dec 2026", so it is time-boxed.
- **Reset window**: UNVERIFIED (JetBrains AI plans are typically monthly).
- **At the limit**: UNVERIFIED; presumably you buy credits or switch to BYOK.
- **Surface**: Junie CLI (`curl -fsSL https://junie.jetbrains.com/install.sh | bash`), plus
  GitHub Actions and GitLab CI/CD runners. JetBrains ships an ACP page, but Junie-over-ACP
  is UNVERIFIED.
- **ToS**: normal JetBrains AI terms. **OK with caveat** (undisclosed quota, expires
  2026-12-31).
- **Also in this family, excluded by our rules**: **Junie Local** runs the whole agent on
  your own M5 Mac or an NVIDIA RTX Spark, "no tokens, no quotas, completely free". That is
  a local open-weight model, which BRIEF2 excludes.
- **Sources**: https://www.jetbrains.com/junie/ , https://blog.jetbrains.com/junie/
  (2026-12-12).

---

## 9. Kilo CLI - Auto Free tier

- **Free models**: **Auto Free** (`kilo-auto/free`), "a Kilo-provided model tier that
  automatically routes your requests to the best available free models", plus individual
  models labelled `(free)` that you find by typing `free` in the picker or `/models`.
  Names are not published and change; the docs explicitly say so.
- **Quota**: no number. Free models "may be rate limited by the upstream provider. If you
  hit a rate limit, try switching to a different free model."
- **Reset window**: per-upstream-provider, so effectively rolling/unknown.
- **At the limit**: upstream 429, then you switch models or pay. Credits are only spent if
  you pick a paid model; free models consume nothing.
- **Surface**: Kilo CLI (`kilo`), plus VS Code, JetBrains, Desktop, cloud agents, a
  gateway, and code review. The CLI is the spawnable one.
- **ToS**: **OK with caveat**, and the caveat is data, not licence: "Auto Free may route
  your requests to providers that log prompts and outputs and use them to improve their
  services ... it may route to NVIDIA's free endpoints ... Trial use only."
- **Sources**: https://kilocode.ai/docs/getting-started/using-kilo-for-free ,
  https://kilo.ai/llms.txt (2026-12-12).

---

## 10. Cline - rotating free model promotions

- **Free models**: a **rotating, limited-time** set "tagged FREE in the model selector",
  under both the Cline (usage-billing) provider and ClinePass. Current names are not
  published in docs; the picker is the source of truth. Cline's own copy says "free model
  promotions ... offered on a rotating, limited-time basis".
- **Quota**: "up to a limited usage quota" per promotion. **No number.**
- **Reset window**: tied to each promotion, not a calendar bucket.
- **At the limit**: you switch to ClinePass ($9.99/mo) or pay-as-you-go credits.
- **Surface**: Cline CLI, IDE extension, desktop, cloud agents, **ACP**
  (docs.cline.bot/usage/acp), and an SDK. Good surface, thin quota.
- **ToS**: free models are **not available through the Cline API**, only the IDE extension
  and CLI, so this is a tool-bound bucket by construction. "Free model usage may be used to
  help improve model performance and quality." **OK with caveat.**
- **Sources**: https://docs.cline.bot/getting-started/free-models.md (2026-12-12).

---

## 11. Mistral Vibe CLI - free plan, but no API

- **Free models**: "limited access to Vibe, including our latest models" on the Free plan;
  Vibe's model aliases (Devstral family, Mistral Large/Medium) come from `config.toml`.
  `--max-price 0` runs only zero-priced models, which is a usable local "free only" guard.
- **Quota**: Free plan = "Limited messages and web searches", "**Limited coding sessions**",
  "subject to fair usage limits". **No number.** Critically, Mistral's docs now say Free
  mode "includes a monthly allowance for trying Vibe and Studio, **but no API usage**";
  API calls on a free key return **HTTP 402 (code 2314)**.
- **Reset window**: monthly allowance (UNVERIFIED exact boundary).
- **At the limit**: fair-use throttle, then upgrade. `--max-price` gives freecode a
  deterministic local stop (`outcome: price_limit`).
- **Surface**: ACP (documented in the repo, `docs/acp-setup.md`), headless
  `vibe --prompt` with `--auto-approve`, `--max-turns`, `--max-tokens`, `--max-price`.
- **ToS**: automation documented. **OK with caveat**: it is a session-limited free plan,
  not a token grant; do not point an API-key workflow at it.
- **Sources**: https://mistral.ai/pricing , https://docs.mistral.ai (Usage and rate limits),
  https://raw.githubusercontent.com/mistralai/mistral-vibe/main/README.md (2026-12-12).

---

## 12. Qoder CLI - a 2-week trial, not a tier

- **Free models**: "Basic models for limited user messages", plus BYOK. Model names are
  not published for Free.
- **Quota**: Free plan = **2-week Pro trial** including **300 credits**, unlimited
  completions and next edits during the trial, Chat Ask and Agent, Experts Mode, Repo Wiki,
  Knowledge Card. After the trial: limited completions/NES and basic models. The former
  daily 100 free credits promotion remains restricted to trial and paid users.
- **Reset window**: the trial is a one-time 2-week window. Plan credits reset monthly and
  do not roll over.
- **At the limit**: downgrade to the Free shell (basic models, limited messages), or pay.
  Not a standing allowance.
- **Surface**: headless JSON stream (`qoder -p --output-format text|json|stream-json`,
  `--input-format stream-json`), PAT auth via `QODER_PERSONAL_ACCESS_TOKEN`. No ACP.
- **ToS**: "Run in Scripts" is documented. **OK with caveat**: one-time trial, and a
  freecode user only gets it once.
- **Sources**: https://docs.qoder.com/account/pricing.md ,
  https://docs.qoder.com/cli/run-in-scripts.md (2026-12-12).

---

## 13. Muse Code (Meta) - real product, no free tier

- **Free models**: none free. Muse Code runs `Muse Wonder`, `Muse Spark`, `Muse Ember` on
  Meta Model API, pay-as-you-go or on a monthly subscription.
- **Contributor mode is not free**: it is "heavily discounted token prices, in exchange for
  permission to use your content to train future Meta models", and Muse Code subscriptions
  **default to Contributor mode**. Discounted, not zero.
- **Quota**: PAYG, no minimum. Subscriptions are monthly.
- **Surface**: **Muse Session Protocol over standard I/O** — the SDK spawns a local
  `muse host` and speaks an open protocol, types generated from schema. That is an
  excellent embedding surface, and Muse Code is the newest credible entrant (out of beta
  2026-08-31).
- **ToS**: standard. **NO** for freecode on cost grounds, not licence grounds.
- **Sources**: https://dev.meta.ai/docs/pricing-rate-limits.md ,
  https://dev.meta.ai/llms.txt , https://dev.meta.ai/resources/blog/muse-code-new-plans-and-features/
  (2026-12-12).

---

## 14-23. The "no" list, with the reason and the source

| Tool | Verdict | Evidence (fetched 2026-12-12) |
|---|---|---|
| **Gemini CLI** | NO for individuals | README warning box: "**No free tier or Google AI plans:** Free individual access and Google AI Pro / Ultra (Google One) moved to Antigravity CLI on June 18, 2026." The legacy quota page still shows 1,000 req/day for a Google account but carries the same replacement banner and is last updated 2026-06-18. Remaining free path is an unpaid **Gemini API key, 250 req/day, Flash only**, which is an API bucket, not this lane. |
| **Qwen Code** | NO | `/auth` menu is five options: Qwen Account with **Subscription** (Qwen Plus/Pro), QwenCloud Token Plan or standard key, Alibaba ModelStudio Coding Plan, ModelStudio Token Plan, third-party providers. "Qwen OAuth" now requires an active paid subscription. No free daily quota exists. |
| **Cursor Hobby / `cursor-agent`** | NO (superseded) | Cursor is Grok Build. The legacy plan table still lists "Hobby \| Free \| Free", but new customers land on The X Subscription Free, which is the same bucket as entry 6. The npm package named `cursor-agent` is a dead 2025 stub. |
| **Amp Free** | NO | ampcode.com/news/amp-free: "(Update 4: Amp Free is paused. We don't intend to bring it back, but you never know.)" Hobby is now BYOK or Amp credits; there is no $0 token grant and no ad-funded mode. |
| **Codex CLI + ChatGPT Free** | NO | learn.chatgpt.com/docs/pricing.md: Free = "$0 ... **GPT-6 Luna at Standard speed in the desktop app**, subject to rollout". Plus ($20) is the first card that names "Codex on the web, in the CLI, in the IDE extension". CLI on Free = zero. |
| **Kimi Code CLI** | NO / UNVERIFIED | Moonshot's platform is explicitly "按量计费" (pay-per-token), "无订阅制", and the docs separate the API from Kimi Code and Kimi membership. No free allowance is documented for Kimi Code CLI; `code.kimi.com` pricing is client-rendered and I could not read it. Treat as paid until someone measures it. |
| **Factory Droid** | NO (adapter, not source) | factory.ai/pricing: Free = "$0 / mo per individual — **Bring your own inference** • Sign in with ChatGPT, GitHub Copilot, OpenRouter, or Vercel AI Gateway • Connect your own API keys". Zero Factory-provided inference. Excellent harness (`droid exec -o acp`), no quota. |
| **Warp / Oz CLI** | NO (adapter, not source) | warp.dev/pricing: Free = "$0/month ... Warp Agent CLI access ... Additional agent usage at pay-as-you-go rates ... Bring your own AI inference". In the plan comparison, Free's "Included monthly usage" is **"—"**. Build ($20) is the first tier with $20 of usage. |
| **Atlassian Rovo Dev CLI** | NO / gone | `developer.atlassian.com/platform/rovo-dev-cli/` → 404, `atlassian.com/platform/rovo-dev` → 404, npm `@atlassian/rovo-dev` → "Not found". Same result as lane 02, one round later. |
| **MiniMax CLI (`mmx`)** | NO | Requires a Token Plan; it is an API CLI, not a coding agent. |

---

## Unit conversion: how the numbers above become BRIEF2 units

**Assumption A1 (the request).** One "request" = one agent turn (one model call that may
contain several tool calls), matching our own 218-turn measurement. It is not one HTTP
request and not one prompt.

**Assumption A2 (calibration).** Our measured Zen run is the anchor: **218 turns =
$0.18**, i.e. **$0.000826 per turn**, with 4,633 uncached input tokens, 53,211 cache-read
tokens and ~294 output+reasoning tokens per turn. Everything else is expressed as a ratio
to this. Where a tool's own pricing is published, I use it; where it is not, I say so.

**Assumption A3 (Antigravity's cold prefix).** `agy` ships **~16,816 tokens** before the
user's prompt on a new conversation, and the implicit cache dies after ~5 minutes idle. So
one "turn" in Antigravity is 3.6x the uncached input of one Zen turn, and a realistic
coding turn after a read-the-diff pause is a full re-ingest. I therefore do **not** give
Antigravity a tokens/day figure: the quota is published only as a percentage.

**Assumption A4 (Kiro).** $0.04 per credit is Kiro's own published add-on price, so 50
credits = $2.00/month. One credit = one Auto prompt, so Free = **1.7 Auto turns/day**, or
**~33 turns/day** if all of it goes to Qwen3 Coder Next at 0.05x.

**Assumption A5 (Clixad).** 100,000 credits = $1 is Clixad's own list value, so the
60,000-credit daily free limit = **$0.60/day**, and the vendor's own turn estimates are
250 (GPT-5 Nano), 145 (Haiku 5.5), 24 (Kimi K2.5).

**Assumption A6 (Copilot).** $0.01 per AI credit is GitHub's published org-overage rate.
The Free allowance is undisclosed, so the only figure available is the legacy 50 chat
requests/month = 1.7/day.

**Assumption A7 (weekly to daily).** Weekly pools are divided by 7 to compare with daily
ones, which is deliberately conservative: weekly capacity arrives in one slug, so a
scheduler has to decide the daily slice itself.

---

## Ranked table

Ranked by usable free agent turns per day for one person on their own account, then by
model quality, then by how easily freecode can drive it.

| # | Tool | Best free model | Requests/day | Paid-equivalent USD/day | Reset window | ToS verdict | Surface |
|---|---|---|---|---|---|---|---|
| 1 | **FreeBuff** (CLI/Desktop) | DeepSeek V4.1 Flash Fast, 1M ctx | **no cap published** (unlimited by design) | $0 (ad-funded, no published subsidy) | none | **OK with caveat** (prompts/files may train ad models; full access only in listed countries, not over VPN) | CLI + `@codebuff/sdk`; headless flag UNVERIFIED |
| 2 | **OpenCode Zen** free | `deepseek-v4.1-flash-free` | **218** (measured) | **$0.18** (measured; Zen paid price) | daily, 00:50 UTC | **OK** (no account needed) | OpenAI-compatible HTTP (headless JSON) |
| 3 | **Antigravity CLI** | Gemini 4 Hydrogen (all effort levels) | **UNVERIFIED** (weekly pool, no figure) | **UNVERIFIED** (percent-only quota) | weekly (+ weekly rate limit) | **OK** (headless + subagent use explicitly permitted; no key extraction) | **ACP** + headless JSON/stream-json + `agy usage --json` |
| 4 | **Clixad** | Claude Haiku 5.5 / GPT-5 Nano / Kimi K2.5 | **145 to 250** on cheap models, **24** on Kimi K2.5 | **$0.60** (60,000 credits at 100k=$1) | daily, 00:00 UTC | **OK with caveat** (global shared budget; offerwall is the expected top-up) | none (TUI only) |
| 5 | **Grok Build / `grok`** | Grok 4.7 (free plan is first-party only) | **UNVERIFIED** ("Limited", weekly pool) | UNVERIFIED | weekly | **OK** | **ACP** + `-p --output-format json\|streaming-json` |
| 6 | **Copilot CLI** | Auto-selected (may include a Claude) | ~**1.7** (legacy 50 chat/mo); credit allowance undisclosed | ~**$0.50** if the legacy 50 requests map to 50 credits at $0.01; otherwise undisclosed | monthly, 00:00 UTC on the 1st | **OK** (automation documented; no model pinning on Free) | **ACP** + `-p --output-format json` |
| 7 | **Kiro CLI** | Claude Sonnet 4.5 (1.3x) / Qwen3 Coder Next (0.05x) | **~33** on Qwen3 Coder Next, **1.7** on Auto, **~1.3** on Sonnet | **$0.066** ($2/mo at $0.04/credit) | monthly | **OK** | **ACP** + `chat --no-interactive` |
| 8 | **Junie (Air/CLI)** | Junie Lite | UNVERIFIED | UNVERIFIED | UNVERIFIED | **OK with caveat** (quota undisclosed; offer ends 2026-12-31) | Junie CLI, GitHub/GitLab CI; ACP UNVERIFIED |
| 9 | **Kilo CLI** | `kilo-auto/free` (routing tier) | UNVERIFIED (upstream rate limits) | $0 while on free models | rolling per upstream | **OK with caveat** (Auto Free may log prompts; NVIDIA trial terms) | Kilo CLI |
| 10 | **Cline** | rotating `(free)`-tagged models | UNVERIFIED ("limited usage quota") | $0 while on free models | per promotion | **OK with caveat** (rotating; not available via API) | CLI + **ACP** + SDK |
| 11 | **Mistral Vibe** | latest Mistral on the Free plan | UNVERIFIED ("limited coding sessions") | $0 (no API usage on Free; 402 on keys) | monthly (UNVERIFIED boundary) | **OK with caveat** (session-limited, no API) | **ACP** + `vibe --prompt` with `--max-price` |
| 12 | **Qoder CLI** | "basic models", unnamed | ~**21** for 2 weeks only (300 credits) | ~$0.30 total, then 0 | one-time 2-week trial | **OK with caveat** (trial, once per account) | headless `--output-format stream-json` |
| 13 | **Muse Code** | none free | **0** | $0 is not available; PAYG only | n/a | **NO** (cost) | Muse Session Protocol over stdio + SDK |
| 14 | **Gemini CLI** | none for individuals | **0** | 0 | n/a | **NO** | ACP + JSON (enterprise licences only) |
| 15 | **Qwen Code** | none (subscription only) | **0** | 0 | n/a | **NO** | `qwen -p`, `qwen --acp` |
| 16 | **Cursor Hobby** | same bucket as Grok Build | **0** as a separate bucket | 0 | n/a | **NO** (merged into Grok Build) | n/a |
| 17 | **Amp Free** | none (paused) | **0** | 0 | n/a | **NO** | `amp` (BYOK harness only) |
| 18 | **Codex CLI (ChatGPT Free)** | desktop app only | **0** on the CLI | 0 | n/a | **NO** | `codex exec --json` (paid) |
| 19 | **Kimi Code CLI** | UNVERIFIED (paid) | **0** documented | 0 | n/a | **NO / UNVERIFIED** | ACP + `-p` |
| 20 | **Factory Droid** | BYO only | **0** Factory inference | 0 | n/a | **NO** (adapter) | `droid exec -o acp` |
| 21 | **Warp / Oz** | BYO only | **0** included inference | 0 | n/a | **NO** (adapter) | `oz agent run --prompt` |
| 22 | **Amazon Q CLI** | dead | 0 | 0 | n/a | **NO** | none |
| 23 | **Rovo Dev CLI** | no live product | 0 | 0 | n/a | **NO / UNVERIFIED** | none |

### What the table says for the scheduler

1. **Two sources carry a full working day on their own**: FreeBuff (no cap) and Zen
   (218 turns, refreshed daily). Everything else is a supplement.
2. **The ACP-capable free sources are Antigravity, Grok Build, Copilot, Kiro, Cline,
   Mistral Vibe and Qoder.** Of those, only Antigravity and Grok Build reach a frontier
   model on a standing free plan (Hydrogen; Grok 4.7). Copilot and Kiro reach Claude, but
   Copilot cannot pin a model and Kiro's 50 credits buy ~1.3 Sonnet turns a day.
3. **Count credentials, not vendors.** Cursor Hobby and Grok Build are one bucket.
   Factory and Warp attach to somebody else's bucket. FreeBuff, Clixad, Zen and
   Antigravity are four genuinely independent buckets that can be stacked for one person
   without touching a second account.
4. **Three tools are the same shape as freecode's own thesis and deserve early spikes**:
   FreeBuff's SDK (a local host behind a session protocol), Antigravity's `agy usage
   --json` (the only coding agent with a machine-readable quota endpoint), and Clixad's
   per-turn cost estimate in `/model`.
5. **The permission trap is still the top reliability risk.** Antigravity, Qoder, Mistral
   Vibe and Factory Droid soft-deny approval-requiring tools in headless mode and still
   exit 0. Freecode must assert the side effect, not the exit code.

---

## Leads not chased

- **Antigravity's absolute weekly quota.** Nobody publishes it. The only credible path is
  an instrumented free account: run `agy usage --json` before and after an identical
  N-turn workload and invert the percentage. Worth one afternoon, because it decides
  whether Antigravity is rank 2 or rank 6.
- **Grok Build Free's weekly size.** Same problem, one source better: the Grok Build
  dashboard shows a used-percentage against a weekly pool, so the same inversion trick
  works.
- **Copilot Free's AI-credit number.** GitHub withholds it from the plans table. A fresh
  Free account plus `copilot` `/usage` before and after a known token cost would bound it.
- **FreeBuff CLI headless mode.** The README documents the SDK but not a `--print` flag.
  If `freebuff` has a non-interactive mode, it is the highest-value spawn in the entire
  project. If it does not, `@codebuff/sdk` is the only path, and that is a bigger
  integration than a subprocess.
- **FreeBuff full-access country enforcement.** Whether the country is read from the
  account, the IP, or billing. That decides whether a legitimate traveller loses full
  access, which is a support question, not a routing one.
- **Junie Lite's quota and whether it survives past 2026-12-31.** The page's own footnote
  time-boxes the offer.
- **Kilo Auto Free's actual model list.** `kilo-auto/free` routes to unnamed upstream free
  endpoints; the only way to know what served a request is the response metadata.
- **Cline's current free promotion names and per-model caps.** The picker is the source of
  truth and it changes; docs deliberately do not pin it.
- **Kimi Code CLI's free allowance.** `code.kimi.com` pricing is client-rendered. A single
  OAuth login would answer it in one `kimi` run, and Moonshot is the last big lab whose
  coding CLI is unclassified here.
- **Qwen3 Coder Next inside Kiro at 0.05x.** If the 0.05x multiplier holds for real agent
  work, Kiro Free is a ~1,000-prompt/month bucket, which would move it up the table
  sharply. Worth measuring rather than trusting the multiplier.
- **Clixad's global daily budget.** The per-account 60,000 credits sit inside a
  shared-across-everybody cap; how often that global cap binds is unknown and decides
  whether Clixad is dependable or a lottery.
- **Muse Code Contributor mode economics.** Discounted token rates in exchange for
  training rights is the same trade FreeBuff offers; if the discount is deep enough it
  belongs in lane 05's price comparison even though it is not $0.
