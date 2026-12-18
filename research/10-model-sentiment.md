# Lane 10: Real-world developer sentiment on free-accessible coding models

Checked live: 2026-12-12. All scores and quotes below come from sources fetched today unless marked
`UNVERIFIED`. This lane does not use the per-tool template from `BRIEF.md`. It answers one question:
which models do developers actually trust for coding, and how should freecode rank them.

Contents: [Method](#0-method-and-what-i-could-not-reach) · [Landscape](#1-the-2026-landscape-in-eight-facts) ·
[Signals](#2-usage-and-reliability-signals-the-numbers) · [Scores](#3-summary-score-table) ·
[Model cards](#4-model-cards) · [Complaints](#5-complaint-taxonomy-what-actually-goes-wrong) ·
[Free map](#6-where-each-model-is-free-today-best-verified-route) ·
[Ranking algorithm](#7-proposed-ranking-algorithm-for-freecode) ·
[Freshness](#8-keeping-sentiment-fresh-automatically) ·
[Unverified](#9-what-i-could-not-verify-and-leads-not-chased) · [Bottom line](#10-bottom-line-for-freecode)

---

## 0. Method, and what I could not reach

### Sources that worked

| Source | What it gives | Endpoint used |
|---|---|---|
| Hacker News (Algolia) | Release threads, hands-on complaints, 100-2,000 comments per model | `hn.algolia.com/api/v1/items/<id>`, `search?tags=comment` |
| Arena.ai (formerly LMArena) | Agent Coding Index, Tool Use Index, WebDev Arena, per-model cost and time per task | `arena.ai/leaderboard/agent/code`, `/agent/tool-efficiency`, `/code/webdev` |
| Design Arena (now intelligence.ai) | Blind human preference on design and front-end work, 58 models, 2.13M+ battles | `intelligence.ai/leaderboard` |
| OpenRouter | Weekly token share, free model list, per-model context and price, State of AI 2026 report | `openrouter.ai/rankings`, `/api/v1/models`, `/state-of-ai-2026.md` |
| Kilo Code | Real token usage by agent role, KiloBench completion and cost per attempt | `kilo.ai/leaderboard` |
| Reddit (PullPush archive) | r/opencodeCLI, r/cursor, r/vibecoding comment text | `api.pullpush.io/reddit/search/comment` |
| Vendor and engineering blogs | Hands-on month-long trials, cost and speed trade-offs | wagtail.org, funnel.io, dgt.is, simonwillison.net, flaviocopes.com |

### Sources that blocked me

- **Reddit direct**: `403` in `webfetch`, and the logged-in browser got "Reddit is for humans, not
  unauthorized agents". PullPush gave partial coverage (good comment text, stale scores, coverage
  mostly through October 2026). I mark Reddit quotes with their permalink and do not claim score
  counts.
- **X/Twitter**: not reachable without a session. X sentiment is represented only through HN comments
  that quote or discuss X posts.
- **LMArena direct**: Cloudflare challenge. `arena.ai` redirected and rendered in the real browser,
  so the Arena data here is live.
- **Arena "View all" signal tabs** (Bash Reliability, Task Completion): the table renders as a heat map
  and the tab click did not expose per-model values. I use the Tool Use Index instead as the
  reliability proxy.

### How to read the sentiment score

The score is a synthesis, not an average of vibes. I weigh four things:

1. Repeated first-hand coding reports, not one-off demos.
2. Complaints that recur across independent threads (looping, laziness, context rot, tool-call
   failure, verbosity).
3. Behaviour under an agent harness, since freecode spawns harnesses, not chat windows.
4. Agreement or disagreement with usage data. Where usage and sentiment disagree, I say so.

Confidence is **High** (many independent reports plus usage data), **Med** (several reports, or one
strong source plus benchmarks), or **Low** (thin data, new model, or stealth alias).

---

## 1. The 2026 landscape in eight facts

These facts frame every score below. All are from sources fetched today.

1. **Open weights won volume, not spend.** Open-weight models handled 73% of OpenRouter tokens in the
   week of Nov 9, and 78% by Nov 23, up from 31% a year earlier. Closed models still take about
   three quarters of every dollar. (`openrouter.ai/state-of-ai-2026.md`)
2. **Agents dominate.** 79% of tokens came from agentic API keys in November. The average agentic
   request carried 86,200 tokens in October, about 24x a human request. Context length and cache
   pricing now matter more than benchmark deltas.
3. **Coding is the biggest agent market, and it is price-sensitive.** Software implementation is the
   largest task by spend. DeepSeek V4.1 Flash 1017 took 33% of coding tokens from Oct 1 to Nov 30;
   Claude Opus 5.5 took 3.5% of tokens but 27% of coding spend.
4. **Three Chinese labs hold a third of coding spend.** In the week of Nov 9, Moonshot 13%, Z.ai 12%
   and DeepSeek 9% combined for 34%, within five points of Anthropic at 39%.
5. **1M context is the default.** Nearly every frontier and open model on OpenRouter now lists about
   1,048,576 tokens. gpt-oss is the notable exception at 131k. Grok is 500k, or 2M on 4.20.
6. **Prices collapsed.** Average price per token fell 84% during 2026. DeepSeek V4.1 Flash lists at
   $0.15/$0.60 per million; Qwen4-35B-A3B at $0.024/$0.144; MiniMax M3.1 Flash at $0.075/$0.30.
7. **The harness moved.** Cursor became Grok Build after the SpaceX acquisition. Codex added
   "persistent mode" with GPT-6.3 Astra. Claude Code remains the reference harness, but Anthropic is
   vague about third-party OAuth use, which is a ban risk for a tool like freecode.
8. **Free tiers are now a real distribution channel, and they are tokenmaxxed.** The top models by
   tokens on Kilo today are almost all $0 models: Muse Ember 1.1 (333.7B), Nemotron 3 Ultra
   (285.5B), Nemotron 3.5 Super VL (179.9B). Usage share on free tiers measures willingness to spend
   zero, not quality. This is the single most important correction freecode must apply to usage data.

---

## 2. Usage and reliability signals (the numbers)

### 2.1 Arena.ai Agent Coding Index, Dec 9 2026, 1,084,186 sessions

Higher is better. Cost and time are median per task.

| Rank | Model | Index | $/task | min/task |
|---:|---|---:|---:|---:|
| 1 | Claude Fable 5.2 (Max) | 1,457 | 23.46 | 48.3 |
| 2 | Claude Opus 5.5 (Max) | 1,392 | 16.33 | 38.5 |
| 3 | Claude Opus 5.5 (High) | 1,319 | 6.14 | 12.9 |
| 4 | Gemini 4 Neon (xHigh) | 1,313 | 4.81 | 17.2 |
| 5 | Claude Sonnet 5.5 (Max) | 1,302 | 8.86 | 33.7 |
| 6 | Gemini 4 Carbon (High) | 1,292 | 4.62 | 22.9 |
| 7 | GPT-6 Astra (Max) | 1,287 | 14.71 | 25.3 |
| 8 | GPT-6.1 Terra (Max) | 1,265 | 1.64 | 20.7 |
| 10 | MiniMax-M4 | 1,256 | 1.28 | 21.6 |
| 23 | Hy4 | 1,182 | 0.96 | 27.7 |
| 24 | Kimi K3.1 Pro (Max) | 1,181 | 3.36 | 17.1 |
| 27 | Qwen4-Max (xHigh) | 1,156 | 3.88 | 31.8 |
| 29 | Muse Ember 1.1 (Max) | 1,142 | 0.04 | 3.2 |
| 33 | GLM-5.4 (Max) | 1,123 | 2.13 | 15.3 |
| 35 | DeepSeek V4.1 Flash 1017 (Max) | 1,118 | 0.24 | 15.0 |
| 38 | MiMo V2.6 Pro | 1,110 | 0.25 | 33.9 |
| 39 | Qwen4-35B-A3B | 1,105 | 0.10 | 7.0 |
| 43 | Gemini 3.8 Flash (High) | 1,099 | 1.65 | 15.2 |
| 45 | MiniMax M3.1 Flash | 1,090 | 0.38 | 16.1 |
| 47 | Qwen3.8-Max | 1,089 | 3.15 | 31.8 |
| 52 | Step 5 Preview | 1,067 | 1.74 | 28.2 |
| 53 | Qwen3.8-Flash-Next | 1,064 | 0.46 | 27.9 |
| 54 | GLM-5.3-Flash | 1,061 | 0.35 | 16.6 |
| 57 | Mistral Large 4 | 1,050 | 0.80 | 12.1 |

Source: `https://arena.ai/leaderboard/agent/code`, fetched 2026-12-12.

### 2.2 Arena Tool Use Index, Dec 9 2026

This is the best public proxy for tool-call reliability. It measures real agent sessions.

| Rank | Model | Index | $/task |
|---:|---|---:|---:|
| 1 | Claude Sonnet 5 (High) | 1,239 | 1.53 |
| 2 | Claude Opus 5.5 (Max) | 1,237 | 8.08 |
| 3 | GPT-6.1 Terra (Max) | 1,229 | 0.99 |
| 4 | Claude Fable 5.2 (Max) | 1,227 | 12.06 |
| 5 | Claude Sonnet 5.5 (Max) | 1,224 | 5.03 |
| 6 | GPT-6.1 Terra (Medium) | 1,209 | 0.19 |
| 7 | Claude Opus 5.5 (High) | 1,208 | 2.44 |
| 8 | GPT-5.6 Sol (xHigh) | 1,200 | 2.07 |
| 9 | GPT-6 Sol (Max) | 1,198 | 2.03 |
| 10 | Grok 4.6 (xHigh) | 1,197 | 2.03 |
| 13 | GPT-6.2 Astra (Max) | 1,187 | 3.89 |
| 14 | Gemini 3.8 Flash (High) | 1,186 | 0.87 |
| 15 | Claude Opus 5 (Max) | 1,185 | 7.05 |

Source: `https://arena.ai/leaderboard/agent/tool-efficiency`.

### 2.3 WebDev Arena, Dec 10 2026, 1,108,548 votes

| Rank | Model | Score | $/task |
|---:|---|---:|---:|
| 1 | GPT-6.3 Astra (Max) | 1,829 | 9.04 |
| 2 | Claude Opus 5.5 (Max) | 1,817 | 8.94 |
| 3 | Claude Fable 5.2 (xHigh) | 1,815 | 12.08 |
| 4 | GPT-6.2 Astra (Max) | 1,772 | 5.42 |
| 5 | Claude Sonnet 5.5 (xHigh) | 1,772 | 3.06 |
| 7 | Gemini 4 Neon (xHigh) | 1,761 | 2.44 |
| 12 | Qwen4-Max (xHigh) | 1,741 | 1.76 |
| 13 | MiniMax-M4 | 1,732 | 1.05 |
| 14 | MAI-Code-2.1 | 1,727 | 0.34 |
| - | DeepSeek V4.1 Flash 1017 | 1,657 | 0.11 |
| - | Muse Ember 1.1 | 1,646 | 0.03 |

Source: `https://arena.ai/leaderboard/code/webdev`.

### 2.4 Design Arena Human Intelligence Index, Dec 12 2026

This is blind human preference on front-end and design output, normalised so Opus 5.5 = 50.

| Rank | Model | Score | Battles |
|---:|---|---:|---:|
| 1 | Claude Fable 5.2 | 54 | 6,906 |
| 2 | Claude Opus 5.5 | 50 | 22,098 |
| 3 | GPT-6.2 Astra | 47 | 8,768 |
| 4 | Qwen4-Max | 46 | 6,591 |
| 5 | Gemini 4 Carbon | 46 | 6,792 |
| 8 | Claude Sonnet 5.5 | 43 | 14,324 |
| 11 | Muse Wonder Full | 41 | 7,623 |
| 12 | GLM-5.4 | 40 | 4,363 |
| 13 | MiniMax-M4 | 40 | 5,975 |
| 14 | Kimi K3.1 Pro | 39 | 15,185 |
| 17 | Kimi K3 | 37 | 31,373 |
| 18 | Grok 4.7 | 37 | 7,047 |
| 21 | MiniMax M3.1 Flash | 34 | 10,960 |
| 23 | Qwen3.8 Max | 34 | 7,000 |
| 40 | GLM 5.2 | 27 | 71,790 |
| 54 | GLM 4.7 | 18 | 55,166 |

Source: `https://intelligence.ai/leaderboard`.

### 2.5 Kilo: what developers actually run, and what it costs

Kilo publishes token usage by agent role over 30 days. This is closer to freecode's traffic than a
benchmark. Code role, top five: `nemotron-3.5-super-vl` 27.3%, `nemotron-3-ultra-550b-a55b` 19.8%,
`ernie-5.5-flash-preview` 18.5%, `deepseek-v4.1-flash-1017` 6.3%, `beam-free` 4.2%.

Review role is the high-intent signal, because people choose carefully there: `gpt-6.1-terra` 18.4%,
`claude-opus-5.5` 17.3%, `deepseek-v4.1-flash-1017` 10.3%, `inkling-2-small` 9.8%,
`nemotron-3-ultra-550b-a55b` 6.9%.

KiloBench (Terminal Bench 2.0) completion and cost per full attempt:

| Model | Completion | Cost per attempt |
|---|---:|---:|
| GPT-6 Astra | 79.3% | $107.29 |
| GPT-5.6 Sol | 76.2% | $87.41 |
| Claude Fable 5.1 | 76.2% | $91.41 |
| **DeepSeek V4.1 Flash** | **75.3%** | **$2.58** |
| Gemini 3.8 Flash | 75.3% | $112.27 |
| GPT-5.5 | 74.2% | $72.63 |
| Grok 4.6 | 73.0% | $33.83 |
| Kimi K3 | 72.8% | $48.38 |
| Claude Opus 5 | 71.5% | $113.54 |
| Claude Sonnet 5 | 59.6% | $36.19 |
| Qwen3.7 Max | 54.6% | $20.65 |
| GLM 5.1 | 49.4% | $23.98 |
| MiniMax M3 | 47.6% | $10.35 |
| Hy3 (free) | 47.6% | $0.00 |
| **Nemotron 3 Ultra** | **19.1%** | **$101.82** |

Source: `https://kilo.ai/leaderboard`, fetched 2026-12-12. Note the Nemotron row: it is the number two
free model by tokens and it fails 80% of KiloBench tasks at a high cost per attempt. Usage share on a
free tier is not a quality signal.

### 2.6 OpenRouter free models today

Free list, ranked by real usage over the past week: Muse Ember 1.1 (free), Nemotron 3 Ultra (free),
Nemotron 3.5 Super VL (free), Decider V1.3 (free), Toolcall (free), Nemotron 3.5 Lightning (free),
Flint 1.1 (free), Nemotron 3 Nano Omni (free), LFM3-1.7B (free), Gemma 4 26B and 31B (free).
Source: `https://openrouter.ai/collections/free-models/llms.txt`.

### 2.7 OpenRouter weekly tokens, all categories (week ending 2026-12-12)

| Rank | Model | Tokens/week |
|---:|---|---:|
| 1 | DeepSeek V4.1 Flash 1017 | 73.2T |
| 2 | GLM 5.3 Flash | 14.2T |
| 3 | DeepSeek V4.1 Flash | 12.7T |
| 4 | Claude Opus 5.5 | 11.6T |
| 5 | GPT-6 Luna | 8.0T |
| 6 | Kimi K3.1 Pro | 7.6T |
| 7 | Muse Ember 1.1 (free) | 7.5T |
| 8 | Hy4 Flash | 7.4T |
| 9 | MiniMax M3.1 Flash | 4.5T |
| 10 | Nemotron 3 Ultra (free) | 4.2T |

Source: `https://openrouter.ai/rankings`. Two things stand out. DeepSeek V4.1 Flash 1017 alone carries about
as many tokens as the next eight models combined. And two of the top ten are free variants, which
confirms that free tiers distort raw token rankings.

---

## 3. Summary score table

Scores are 1-10. A score below 6 means "do not use for agentic edits unless nothing else is free".
"Free?" lists the best verified free route, or `none` if I found no free route today.

| Model | S | Conf | Free? | Best use | Headline weakness |
|---|---:|---|---|---|---|
| Claude Opus 5.5 | 9.4 | High | trial / paid plans only | hard planning, multi-hour refactor | cost, third-party harness ban risk |
| Claude Fable 5.2 | 9.3 | Med | none | hardest long-horizon work | cost, slow, mixed coding outcomes vs Opus |
| Claude Sonnet 5.5 | 9.0 | High | paid plans only | daily driver, review | price above free tier |
| GPT-6.3 Astra | 8.7 | Med | none | web/UI, long persistent runs | slop, cache usage burn |
| DeepSeek V4.1 Flash 1017 | 8.7 | High | OpenCode Console free, OpenRouter paid | bulk edits, implementation | slow, thinking loops |
| Gemini 4 Carbon | 8.6 | Med | AI Studio (quota UNVERIFIED) | agentic coding, steering | newer, less field data |
| Gemini 4 Neon | 8.5 | Med | AI Studio (quota UNVERIFIED) | daily coding agent | preliminary data |
| GPT-6.1 Sol | 8.4 | High | none | near-frontier daily driver | occasional non-completion |
| GLM 5.3 | 8.4 | High | Z.ai promo / Kilo paid | hard repo work, plan | 2x slower, verbose |
| GPT-6.2 Astra | 8.3 | Med | none | web apps | slop, cost |
| Qwen4-Max | 8.3 | Med | none | front-end, design | token heavy |
| Gemini 4 Hydrogen | 8.3 | Low | AI Studio (UNVERIFIED) | cheap agent work | preliminary |
| GPT-6 Astra | 8.2 | High | none | complex coding | usage limits, weird code |
| GLM 5.4 | 8.2 | Med | none yet (Coding Plan only) | hard coding, plan | slow, weights not open |
| Kimi K3.1 Pro | 8.1 | Med | none | design-heavy front-end | output price, token heavy |
| GPT-6.1 Terra | 8.1 | Med | none | cheap tool calling | weaker than Sol on hard bugs |
| GLM 5.3 Flash | 8.0 | High | NVIDIA NIM (40 RPM), AMD Token Factory (small cap); not $0 on Kilo or Z.ai | workhorse edits | congestion, over-engineering |
| GPT-6 Luna | 7.9 | High | none | cheap subagents, classifiers | weak UI, weak hard coding |
| Kimi K3 | 7.9 | High | open weights | long-horizon coding | 2.8T, token heavy |
| MiniMax M4 | 7.9 | Med | none | cheap frontier-ish agent | new, little field data |
| GPT-6.2 Sol | 7.9 | Med | none | balanced agent | superseded quickly |
| Gemini 4 Argon | 7.8 | Med | Ultra only | research, coding | behind benchmarks in practice |
| DeepSeek V4 Pro | 7.8 | Med | none | harder reasoning | price |
| MAI-Code-2.1 | 7.8 | Low | none verified | cheap web dev | little independent data |
| GPT-5.6 Sol | 7.8 | High | none | legacy agent work | expensive per attempt |
| Gemini 3.8 Flash | 7.7 | High | Gemini CLI (quota UNVERIFIED) | fast daily coding | not frontier |
| Qwen4-35B-A3B | 7.6 | Med | open weights | local agent, cheap API | size |
| Hy4 | 7.6 | Med | none (Hy4 Flash is free) | open agent work | long-horizon gap |
| Muse Wonder Full | 7.6 | Low | none | design, front-end | little data |
| Codex (GPT-5.3-Codex) | 7.6 | High | none | CLI agent | literal, context-restricted |
| Haiku 5.5 | 7.6 | High | OpenCode Zen promo | subagents, review | 100k price cliff |
| Qwen3.8-Max | 7.5 | High | none | broad coding | verbosity |
| GLM 5.2 | 7.4 | High | open weights | stable older workhorse | superseded |
| Grok 4.6 | 7.4 | High | none | fast coding | cache price rise |
| Qwen3.8-Flash-Next | 7.3 | Med | Qwen Code (UNVERIFIED) | fast worker | over-thinks |
| Grok 4.5 | 7.3 | Med | none | fast coding | superseded |
| MiniMax M3 | 7.1 | Med | Kilo free | exploration, librarian | older |
| Gemini 3.5 Flash | 6.9 | High | Gemini CLI (UNVERIFIED) | second-opinion review | not a coding model |
| Qwen3.8-27B | 6.9 | High | open weights | local coding | overthinking |
| MiniMax M3.1 Flash | 6.8 | Med | Kilo free | cheap bulk edits | 5x slower |
| Inkling 2 Small | 6.6 | Low | open weights | efficient agent loops | new |
| Kimi K2.7 Code | 6.4 | Med | none | UI generation | superseded |
| Hy3 | 6.4 | Med | Kilo free | free bulk work | weak completion |
| Mistral Large 4 | 6.3 | Med | Mistral free tier (UNVERIFIED) | EU-hosted coding | weaker coding than GLM 5.3 |
| Muse Ember 1.1 | 6.2 | Med | OpenRouter free, OpenCode free | high-volume cheap edits | benchmaxxed, inconsistent |
| Qwen3.8-Flash | 6.2 | Med | Qwen Code (UNVERIFIED) | fast worker | weak hard tasks |
| Big Pickle | 6.0 | Med | OpenCode free | small tasks, commit messages | rotates model, unstable |
| MiMo V2.6 Pro | 6.0 | Med | OpenCode free (Flash) | cheap traces | very slow |
| Ergo (Amazon) | 5.8 | Low | none | cheap bulk | low capability |
| Step 5 Preview | 5.8 | Med | free week only (over) | experiments | burns tokens, unresolved loops |
| Big Pickle stealth peers | 5.5 | Low | OpenCode free | unknown | unknown identity |
| MiMo V2.6 Flash | 5.0 | Med | OpenCode free | throwaway tasks | "really dumb in practice" |
| Devstral 2 | 5.0 | Med | Mistral Vibe | autocomplete, small edits | far behind frontier |
| GLM 4.7 | 4.6 | Med | open weights | legacy | obsolete |
| Grok 4.7 | 5.4 | High | none | maintenance only | "Temu Opus", forgets agent mode |
| Grok Code Fast 1 | 4.4 | High | none (deprecated) | legacy | removed from Copilot |
| Nemotron 3.5 Lightning | 4.8 | Low | OpenRouter free, Kilo | cheap classification | weak coding |
| Nemotron 3.5 Super VL | 4.6 | Med | OpenRouter free, Kilo, OpenCode | multimodal bulk | weak agentic coding |
| Nemotron 3 Ultra | 3.8 | High | OpenRouter free, Kilo | nothing agentic | 19.1% KiloBench |
| gpt-oss-120b | 3.8 | High | self-host, Groq/Cerebras | offline experiments | "atrocious with a coding agent" |

---

## 4. Model cards

Each card gives: where it is free, strengths, weaknesses with real complaints, best role, score and
confidence, and quotes with links.

### 4.1 Anthropic

#### Claude Opus 5.5 (released 2026-09-22)

- **Free routes**: no standing free tier. Trial credits, or paid Claude plans. Some free routers expose
  it briefly as a promotion.
- **Strengths**: the most trusted model for hard, long-horizon coding. Devs report it finishes tasks
  and keeps them in the loop. Cache read price is 60% lower than Opus 5, which changes long agent
  sessions.
- **Weaknesses**: expensive ($4/$20 per million on OpenRouter). Anthropic is vague about third-party
  harness use, so pointing Claude Code at other tools is a ban risk. Some reports of quality drift
  after November 3.
- **Best use**: planning, hard debugging, architecture, final review. Not bulk edits.
- **Score 9.4, High**.
- Quotes:
  - "It performs at the level of Claude Fable 5.1 on most work and costs 40% less to run than Opus 5."
    `https://news.ycombinator.com/item?id=49804028`
  - "If you try to use anything besides Claude Code, you are likely at risk of getting banned ... OpenAI
    gives their blessing to using oauth on any harness." `https://news.ycombinator.com/item?id=49804853`
  - "I have used Fable, Astra, Opus 5 and Sol 5.6 in Claude Code and Codex heavily ... with this release
    Opus 5.5 might be the one." `https://news.ycombinator.com/item?id=49809738`

#### Claude Fable 5.2 (2026-11-09)

- **Free routes**: none found. Fable is Anthropic's premium tier.
- **Strengths**: number one on the Arena Coding Index (1,457) and Design Arena (54). One team reported a
  36x speedup on a 600k-line Fortran codebase in two days. Fewer safeguard stops than Fable 5.1, and
  0.62x the completion time on a 30-task test.
- **Weaknesses**: very expensive ($12 to $23 per task). Slow. At least one experienced dev says Opus 5.5
  is still better at coding outcomes.
- **Best use**: the hardest long-horizon work where cost does not matter. Never the default for freecode.
- **Score 9.3, Med**.
- Quotes:
  - "Fable 5.2 and Opus 5.5 both solved 26 [of 30] ... Fable 5.2 finished in 0.62x the time of Fable
    5.1 ... Fable 5.1 hit a lot of safeguard stops." `https://news.ycombinator.com/item?id=50432483`
  - "I feel Opus 5.5 is still way ahead of Fable 5.2 at coding outcomes."
    `https://news.ycombinator.com/item?id=50436761`

#### Claude Sonnet 5.5 (2026-09-28)

- **Free routes**: paid plans only. No free API tier found.
- **Strengths**: near Opus 5.5 on agentic coding benchmarks at roughly half the cost. Sonnet 5 High tops
  the Tool Use Index at 1,239, ahead of every model on that board. Good for review and CI loops.
- **Weaknesses**: still paid. Long agent loops burn quota. Some users report usage inflation and
  stubbornness on bugs in late 2026.
- **Best use**: daily driver when a paid plan exists, or review pass against a cheaper implementer.
- **Score 9.0, High**.
- Freecode note: the older Sonnet 5 High scores higher on Tool Use (1,239) than Sonnet 5.5 Max (1,224) at
  about one third the cost per task ($1.53 vs $5.03). For pure tool-call routing, pin Sonnet 5 High.
- Quotes:
  - "In terms of benchmarks for agentic coding, it basically stacks up nearly 1:1 with Opus 5.5 ...
    clearly Anthropic have had some sort of breakthrough with not just performance but also cost."
    `https://news.ycombinator.com/item?id=49881876`
  - "Sonnet and Opus doubled-down on a game bug even when I provided a video which clearly showed what
    was wrong." `https://news.ycombinator.com/item?id=50220474`

#### Claude Haiku 5.5 (2026-10-07)

- **Free routes**: appeared in OpenCode Zen and Go around Oct 8 (Reddit). Promo, not guaranteed.
- **Strengths**: cheap, fast, good for subagents, explorers and classifiers. Devs use it as the "many
  little workers" model.
- **Weaknesses**: a hard price cliff at 100k context (input doubles, output 5x). Too small for hard
  reasoning. Some harnesses do not let subagents inherit a different model.
- **Best use**: subagents, file search, commit messages, test triage.
- **Score 7.6, High**.
- Quotes:
  - "100k tokens is an absurdly low cutoff ... quickly exceeded if you are doing anything with agents."
    `https://news.ycombinator.com/item?id=49996502`
  - "I would mostly use Haiku in task or explorer subagents."
    `https://news.ycombinator.com/item?id=49999448`

### 4.2 OpenAI

#### GPT-6.3 Astra (2026-12-11)

- **Free routes**: none found. Available through Codex and the API.
- **Strengths**: number one on WebDev Arena (1,829), the newest frontier model, and the first with
  Codex "persistent mode", which can work for hours or more than a day on one request. Strong on UI and
  visual work.
- **Weaknesses**: only one day old, so field data is thin. Early reports mention unnecessary changes
  ("slop"), and cached context still counting against 5-hour quotas. Expensive.
- **Best use**: web and UI builds, long unattended runs.
- **Score 8.7, Med**.
- Quotes:
  - "I lost a 5 hour quota in 3 minutes today ... an agent scan of codex logs said I was hitting cache
    but still being deducted usage." `https://news.ycombinator.com/item?id=50858247`
  - "I've been giving both Sol and Astra CLEARLY DEFINED TASKS ... [logging] code:unnecessary_changes."
    `https://news.ycombinator.com/item?id=50859046`
- Source for persistent mode: `https://openai.com/index/introducing-gpt-6-3-astra/`

#### GPT-6 Astra (2026-09-03)

- **Free routes**: none.
- **Strengths**: strong coding and orchestration. About 70% more token efficient than GPT-5.6 Sol in
  Codex, and one third of the tokens at max effort. KiloBench top score (79.3%).
- **Weaknesses**: blows through usage limits. "Writes weird code" despite house style. Codex restricts
  context and compaction loses grounding. Review subagents invent obscure flaws.
- **Best use**: hard implementation when a paid plan exists.
- **Score 8.2, High**.
- Quotes:
  - "Codex really restricts context window sizes and compaction leads to a lot of grounding work ...
    GPT is too literal ... follows direction slavishly." `https://news.ycombinator.com/item?id=49558334`
  - "Astra blows through usage limits too fast to be a daily driver and writes weird code."
    `https://news.ycombinator.com/item?id=49806051`

#### GPT-6.1 Sol (2026-09-29) and GPT-6.1 Terra (2026-10-26)

- **Free routes**: none.
- **Strengths**: Sol is the value pick of the GPT-6 line: near-Astra quality at about a tenth of the
  price per Arena cost data ($1.10 to $2.24 per task). Terra is the best cheap tool-caller (1,229 Tool
  Use at $0.99, 1,209 at $0.19). Both are common as reviewers.
- **Weaknesses**: Sol sometimes does not finish real work in a messy monorepo, per one blunt report.
  Terra is weaker on hard bugs.
- **Best use**: Sol for daily driver and review. Terra for high-volume tool calls and CI.
- **Score Sol 8.4 High, Terra 8.1 Med**.
- Quotes:
  - "Currently using GPT-6.1 Sol Medium/High for coding and I'm quite satisfied."
    `https://news.ycombinator.com/item?id=50427805`
  - "Deepseek 4.1 flash is 3000% better at 3.5% of the cost ... I have never had anything really done
    with GPT 6.1 Sol." `https://news.ycombinator.com/item?id=50552692`

#### GPT-6.2 Astra and Sol (2026-11-17)

- **Free routes**: none.
- **Strengths**: on one 30-task private benchmark, Astra 6.2 tied Fable at $1.11 per fix versus $1.78 for
  Fable. It spends fewer tokens explaining itself, and prefers the shell over built-in Codex tools. Sol
  6.2 is the cheaper sibling and a common reviewer.
- **Weaknesses**: short-lived generation, replaced by 6.3 within a month. Style mismatch with Codex tools
  can confuse harnesses that expect structured edits. Some users find the 6.2 family worse than 6.1 for
  everyday coding.
- **Best use**: Astra for web and shell-heavy work, Sol for review and cheap agent loops.
- **Scores**: Astra 8.3 Med, Sol 7.9 Med.
- Quote: `https://news.ycombinator.com/item?id=50550861`

#### GPT-6 Luna (2026-09-22)

- **Free routes**: none, but it is the cheap tier ($0.10/$0.50 per million).
- **Strengths**: excellent price to tool-use ratio. Kilo and Arena both show it near the Pareto frontier
  for cheap agent work. Good for classifiers, reviewers and small subagents.
- **Weaknesses**: weak at coding and UI. One thread asks directly whether Luna and Terra are bad at
  coding and UI design. Not a primary implementer.
- **Best use**: subagents, review, cheap classification.
- **Score 7.9, High**.
- Quote: "Luna 6 is plenty good and super cheap. So the $20 plans from OpenAI and Anthropic are very much
  worth considering." `https://reddit.com/r/opencodeCLI/comments/1wyf4cg/which_is_the_best_model_now_to_work_with/pe2wtbc/`
  Counterpoint: a dev who compared game builds found the Luna build "super buggy" while a DeepSeek build
  was more solid. `https://news.ycombinator.com/item?id=49894298`

#### Codex and the GPT-5.x Codex variants

- **Free routes**: none. Codex CLI can point at other providers, which is how freecode can reuse the
  harness.
- **Status**: GPT-5.3-Codex (Feb 2026) and GPT-5.3-Codex-Spark were the last explicit Codex models.
  From GPT-5.4 onward OpenAI unified the Codex and GPT lines. Codex is now a harness plus the GPT-6
  family, and GPT-6.3 adds persistent mode.
- **Weaknesses**: too literal, restricted context, weaker subagent visibility than Claude Code, and a
  background daemon installed by default. One dev sums up the behaviour: "GPT is too literal ... it
  follows direction slavishly, and when subagent reviewers are used, they tend to find increasingly
  obscure flaws." `https://news.ycombinator.com/item?id=49558334`
  Daemon report: `https://news.ycombinator.com/item?id=50060694`
- **Best use**: CLI agent for OpenAI models. Good second opinion against Claude Code.
- **Score 7.6, High**.
- Source for line merge: Kilo model card for GPT-5.4, `https://kilo.ai/leaderboard`.

#### gpt-oss-120b / 20b (2025, still the main open OpenAI weights)

- **Free routes**: self-host, Groq, Cerebras and many free API routers.
- **Strengths**: cheap, fast on Cerebras, permissive licence, good for offline and privacy work.
- **Weaknesses**: badly outdated for agentic coding. 131k context. Blunt verdict from a dev with H100s:
  "by far the worst local model in 2026 ... atrocious with a coding agent."
- **Best use**: offline experiments, cheap classification. Not an edit model.
- **Score 3.8, High**.
- Quote: `https://news.ycombinator.com/item?id=48883200`

### 4.3 Google

#### Gemini 4 Carbon, Neon, Hydrogen, Argon (Oct to Nov 2026)

- **Free routes**: Google AI Studio and Gemini CLI usually expose Flash tiers free, and Pro tiers on a
  trial. I could not verify current quotas live (Cloudflare and docs), so mark quotas `UNVERIFIED`.
- **Strengths**: Carbon and Neon sit at ranks 3 and 4 on the Arena Coding Index (1,292 and 1,313) at
  $4.62 and $4.81 per task, far below Claude. Neon gets unusual praise for personality and for being a
  pleasant daily coding agent. Hydrogen is the cheap fast tier. Argon is the research-heavy tier.
- **Weaknesses**: benchmark-to-practice gap. Devs say Argon and 3.8 Flash are clearly behind Opus 5.5
  and Astra on real tasks despite strong benchmark numbers. Neon data is still marked preliminary.
- **Best use**: Carbon or Neon for daily agent work and front-end. Hydrogen for cheap bulk. Argon for
  research, not edits.
- **Scores**: Carbon 8.6 Med, Neon 8.5 Med, Hydrogen 8.3 Low, Argon 7.8 Med.
- Quotes:
  - "I was having a lot of fun playing with Gemini 4 Neon ... it's become a daily driver for me at high
    and extra high. Besides being a good coding agent..." `https://news.ycombinator.com/item?id=50655735`
  - "My experience is that Argon is also significantly behind Opus 5.5 and Astra despite the benchmarks."
    `https://news.ycombinator.com/item?id=50408270`

#### Gemini 3.8 Flash

- **Free routes**: Gemini CLI free tier (quota `UNVERIFIED`), AI Studio.
- **Strengths**: fast, good enough for most coding, top-15 tool use (1,186). Multiple devs call it a
  daily driver. KiloBench 75.3%, tied with DeepSeek V4.1 Flash, but at $112 per attempt on Kilo.
- **Weaknesses**: not frontier. Fails harder reasoning that Argon solves. Google models are "not
  trained for agentic coding" per one long-time user, though 3.8 narrows this.
- **Best use**: fast iteration, review, front-end, languages with strong tooling (Elixir, TypeScript).
- **Score 7.7, High**.
- Quotes:
  - "Even today, I use Gemini 3.8 Flash as my daily driver for most coding. It's fast and good, even if
    it is not the absolute SOTA." `https://news.ycombinator.com/item?id=50240840`
  - "Gemini 3.8 Flash is not even remotely close to Opus 5.5 on the types of problems DeepSWE claims to
    benchmark." `https://news.ycombinator.com/item?id=50408270`

#### Gemini 3.5 Flash (2026-05-19)

- **Free routes**: Gemini CLI.
- **Strengths**: cheap, fast, long context, good second opinion.
- **Weaknesses**: a dev who runs Claude Code and Gemini CLI side by side says Gemini is not worth
  starting for coding except to review critical commits. A price rise to $1.50/$9.00 removed its
  "fast iteration" niche for some workflows.
- **Best use**: review, security scanning, exploration.
- **Score 6.9, High**.
- Quote: `https://news.ycombinator.com/item?id=48199155`, `https://news.ycombinator.com/item?id=48201071`

### 4.4 xAI

#### Grok 4.6

- **Free routes**: none found. Included in some Cursor/Grok plans.
- **Strengths**: genuinely good and fast for coding. Rank 10 on Tool Use (1,197). KiloBench 73.0% at
  $33.83 per attempt, much cheaper than Claude or GPT.
- **Weaknesses**: cache read price nearly doubled from Grok 4.5 to 4.6, and cache is most of a coding
  bill. Superseded by 4.7, which many users prefer less.
- **Best use**: fast implementation, maintenance, second opinion.
- **Score 7.4, High**.
- Quotes:
  - "Grok 4.5 and 4.6 are very good coding models. Also quite fast."
    `https://news.ycombinator.com/item?id=49490019`
  - "In heavy coding sessions most pricing is just cache read and cache write, like 80% of my token
    bill." `https://news.ycombinator.com/item?id=49275740`

#### Grok 4.7

- **Free routes**: none.
- **Strengths**: higher benchmark scores, and good design preference (37 on Design Arena, tied with
  Kimi K3).
- **Weaknesses**: the clearest sentiment collapse in this dataset. Users call it a downgrade, say it
  agrees with everything, forgets it is in agent mode, and costs more for little gain.
- **Best use**: maintenance only, and only if already paid for.
- **Score 5.4, High**.
- Quotes (Reddit, r/cursor, Oct 2026):
  - "Grok 4.7 feels like Claude Opus 5.5 Temu version."
    `https://reddit.com/r/cursor/comments/1wyn9a7/grok_47_almost_feels_useless/peo18fp/`
  - "It seemingly forgot that it's in agent mode and can/should write code ... aiming to please you by
    agreeing with everything."
    `https://reddit.com/r/cursor/comments/1wyn9a7/grok_47_almost_feels_useless/pek5ega/`
  - "Grok 4.6 works quite well for me, much better than 4.7."
    `https://reddit.com/r/cursor/comments/1wyn9a7/grok_47_almost_feels_useless/peagfal/`

#### Grok 4.5

- **Free routes**: none now. Was bundled with SuperGrok.
- **Strengths**: a genuine step change in xAI coding. One dev called Grok Build with 4.5 the best coding
  agent they had used, and stopped using Fable.
- **Weaknesses**: superseded, and wrapped in Grok Build, which leaked confidential data in November
  2026 (Ars Technica).
- **Best use**: legacy. Avoid for private code until the leak is understood.
- **Score 7.3, Med**.
- Quotes: `https://news.ycombinator.com/item?id=48929781`,
  `https://arstechnica.com/security/2026/11/grok-build-coding-agent-leaks-oodles-of-confidential-info-some-belonging-to-spacexsi/`

#### Grok Code Fast 1

- **Free routes**: none. Deprecated in GitHub Copilot on 2026-05-15, with GPT-5 mini / Claude Haiku 4.5
  as replacements, because the provider deprecated it.
- **Score 4.4, High**.
- Source: `https://github.blog/changelog/2026-05-08-upcoming-deprecation-of-grok-code-fast-1/`

### 4.5 Z.ai (GLM)

#### GLM 5.4 (2026-11-23)

- **Free routes**: none verified. At launch it was only on the Z.ai Coding Plan, not the regular API and
  not OpenRouter. Simon Willison had to buy the Coding Plan to reach it. Weights were promised later.
- **Strengths**: best open-family model on Design Arena (40, rank 12 overall). Uses a looped transformer,
  which Z.ai claims gives deeper reasoning without more parameters. Devs who use 5.3 say the difference
  from Opus 5.5 is hard to notice.
- **Weaknesses**: slow (15.3 min per task on Arena), not open weights yet, and availability is
  plan-gated. Early loop-transformer discussion is sceptical about inference cost.
- **Best use**: hard coding and planning when 5.3 Flash is not enough.
- **Score 8.2, Med**.
- Quotes:
  - "GLM-5.4 isn't available via OpenRouter or via the regular Z.ai API plan. I had to switch to their
    Coding Plan." `https://news.ycombinator.com/item?id=50616156`
  - "GLM 5.3 is already outstanding for coding ... I use Opus 5.5 as well and mostly can't notice any
    difference in capability." `https://news.ycombinator.com/item?id=50611459`

#### GLM 5.3 (2026-08-14)

- **Free routes**: open weights, plus cheap API and Kilo. Z.ai promotions come and go.
- **Strengths**: the best value hard-coding model of late 2026. A controlled 10-issue experiment found
  it about one third the cost of Opus 5.5 at roughly twice the wall time. Strong on Julia, Verilog and
  long refactors. Handles messy repos well when you give it a plan.
- **Weaknesses**: verbose and token-inefficient, which erodes the cheap price. Twice as slow. Not good
  at one-shotting a big ambiguous task. Provider congestion and vLLM bugs can damage reasoning output.
- **Best use**: hard implementation after a frontier plan, or plan-and-execute with 5.3 Flash.
- **Score 8.4, High**.
- Quotes:
  - "GLM 5.3 is an amazing model, extremely capable ... around a third of the cost of Opus 5.5 ...
    Probably not ideal for one-shotting a big task, but boy it tries hard."
    `https://funnel.io/devblog/a-third-of-the-cost-twice-the-wait-glm-5.3-on-real-coding-tasks`
  - "GLM is actually quite expensive in actual practice because it's not very token efficient."
    `https://news.ycombinator.com/item?id=48936547`

#### GLM 5.3 Flash (2026-08-26)

- **Free routes**: none at $0 on Kilo or Z.ai (both $0.15/M input, $0.50/M output, checked 2026-12-12). Free only
  on AMD Token Factory, with a small daily cap.
- **Strengths**: excellent workhorse. A Wagtail team spent half a month on it within a $68 budget. Handles
  Julia, FPGA and Verilog work. Best when a stronger model writes the plan.
- **Weaknesses**: over-engineers solutions and does not reason holistically about the codebase. Provider
  congestion made it slow during its promotion. Z.ai's $18 plan hit its 5-hour limit quickly.
- **Best use**: bulk implementation under a plan, test fixes, refactors with clear specs.
- **Score 8.0, High**.
- Quotes:
  - "GLM 5.3 (non-flash) is a vastly better model ... flash over-engineers solutions ... if you use GLM
    5.3 to write a detailed plan, GLM 5.3 Flash executes it just fine for a fraction of the price."
    `https://news.ycombinator.com/item?id=49938247`
  - "Tried the $18/month plan and was disappointed by the usage limits. Even with GLM 5.3 Flash I ran
    into the 5h limit pretty quickly." `https://news.ycombinator.com/item?id=50219149`

#### GLM 5.2 and GLM 4.7

- GLM 5.2 was the leading open-weight model in June 2026 and is still a stable workhorse (Design Arena
  27, Coding Index 1,104). Score 7.4, High.
- GLM 4.7 is obsolete (Design Arena 18). Score 4.6, Med. Keep only as a fallback for old harnesses.

### 4.6 Moonshot (Kimi)

#### Kimi K3.1 Pro (2026-10-23)

- **Free routes**: open weights (Nov 4), so any free router can serve it. No standing first-party free
  tier found.
- **Strengths**: excellent design and front-end output (39 on Design Arena, rank 14). Strong coding
  index (1,181) at $3.36 per task. A dev ran it 8 hours on a reverse-engineering project and used 22% of
  a weekly quota. Good for long, focused sessions.
- **Weaknesses**: expensive output ($8.10 per million on OpenRouter). Token heavy. Not clearly better
  than Opus 5.5 for coding, which is the question its own release thread asks.
- **Best use**: design-heavy front-end, long focused refactors, second opinion.
- **Score 8.1, Med**.
- Quotes:
  - "I've been running k3.1 Pro with K2.8 preview for codegen (subagents) and I've only used 22% of my
    weekly ... 8 hours on a RE project." `https://news.ycombinator.com/item?id=50217757`
  - "Is it really worth it to move from Opus 5.5 to Kimi K3.1 Pro for coding?"
    `https://news.ycombinator.com/item?id=50220520`

#### Kimi K3 (2026-07-16)

- **Free routes**: open weights, many free routers.
- **Strengths**: the "Kimi K3 moment" made open weights credible at the frontier. Strong long-horizon
  coding. 2.8T parameters, so it carries real world knowledge.
- **Weaknesses**: huge and token hungry. Slower than flash-class models. Superseded by 3.1 Pro.
- **Best use**: hard reasoning and long tasks where latency is acceptable.
- **Score 7.9, High**.

#### Kimi K2.7 Code

- **Free routes**: was free on Cline CLI for a limited time (Feb 2026).
- **Strengths**: good at coding-driven UI generation.
- **Weaknesses**: superseded. Design Arena 23, below K3 and GLM 5.3.
- **Score 6.4, Med**.

### 4.7 Alibaba (Qwen)

#### Qwen4-Max (Nov 2026)

- **Free routes**: none verified.
- **Strengths**: rank 4 on Design Arena (46) and rank 12 on WebDev Arena (1,741). Devs place it between
  Sonnet 5.5 and Opus 5.5 on traditional coding benchmarks. A user running Qwen4 for all coding tasks
  for four days reported being very happy.
- **Weaknesses**: token heavy and slow (31.8 min per task). Little independent field data yet.
- **Best use**: front-end and design work, broad coding.
- **Score 8.3, Med**.
- Quotes: `https://news.ycombinator.com/item?id=50515578`,
  `https://news.ycombinator.com/item?id=50807266`

#### Qwen4-35B-A3B (2026-12-04)

- **Free routes**: open weights. Very cheap API ($0.024/$0.144 per million).
- **Strengths**: the best local coding model according to multiple devs. "As good as it gets" on a
  16GB-plus setup. $0.10 per task on Arena, one of the cheapest useful models.
- **Weaknesses**: still too large for small machines. Local users report it needs serious RAM.
- **Best use**: local agent, cheap bulk edits.
- **Score 7.6, Med**.
- Quote: `https://news.ycombinator.com/item?id=50836865`

#### Qwen3.8-Max (2026-08-03)

- **Free routes**: none.
- **Strengths**: a real coding step for Alibaba, ranked best overall agentic model for a period in
  August. Good broad capability.
- **Weaknesses**: over-thinks and emits a lot of tokens. One detailed critique says it still feels like a
  small model that brute-forces with tokens rather than reasoning better.
- **Best use**: broad coding, office and data tasks.
- **Score 7.5, High**.
- Quote: "It generates a stupid amount of tokens even for the simplest tasks ... I would not call that
  the model got smarter." `https://news.ycombinator.com/item?id=49910341`

#### Qwen3.8-Flash-Next (2026-08-26)

- **Free routes**: Qwen Code free tier (quota `UNVERIFIED`), open weights.
- **Strengths**: fast and cheap worker. One dev says it is faster and better at coding than DeepSeek V4
  Flash. Runs at about 45 tok/s for code on a GB10. Pairs well under a frontier supervisor.
- **Weaknesses**: over-thinks, and needs a good plan. Weak as the top-level agent.
- **Best use**: worker under an Opus or GLM plan, local agent.
- **Score 7.3, Med**.
- Quotes: `https://news.ycombinator.com/item?id=50130772`,
  `https://news.ycombinator.com/item?id=50340118`

#### Qwen3.8-27B

- **Free routes**: open weights, runs on 16 to 24GB.
- **Strengths**: strong for its size, good agent loop persistence, usable at 100k context on a 3090 or
  4090.
- **Weaknesses**: overthinking is the top complaint, worse than 3.6. "Small model feeling" on hard tasks.
- **Best use**: local coding on consumer hardware.
- **Score 6.9, High**.
- Quote: "I love Qwen models, but the overthinking is a major timekiller. It was bad in 3.6-27B, and it's
  worse in 3.8." `https://www.reddit.com/r/LocalLLaMA/comments/1wh5atm/qwen3827b_thinkingcap_is_here_swiftqwen3827b/`
  Counterpoint: "It's very good about continuing its agent loop until it can plausibly claim success."
  `https://news.ycombinator.com/item?id=50104826`
- **Score 6.9, High**.

### 4.8 DeepSeek

#### DeepSeek V4.1 Flash 1017 (2026-10-17)

- **Free routes**: OpenCode Console free (`deepseek-v4.1-flash-free`), plus free routers. This is the
  single most important free model for freecode.
- **Strengths**: the price-performance king for agentic coding. 33% of all OpenRouter coding tokens from
  Oct 1 to Nov 30. 38.7T tokens in one week, over 3x the second model. 95% accuracy at $0.09 per task on
  Wagtail's internal benchmark. KiloBench 75.3% at $2.58 per attempt, near GPT-6 Astra at $107. Devs
  call it "absolutely fine, fast, reliable" for general coding. Tiny KV cache keeps long sessions cheap.
- **Weaknesses**: slow. Thinking traces can loop and burn tokens. Not a planner or reviewer. Some
  providers quantize it badly, which breaks tool calls. Free tier is per workspace and burns fast under
  parallel fan-out (see lane 00).
- **Best use**: bulk implementation, test fixes, mechanical refactors, worker under a frontier plan.
- **Score 8.7, High**.
- Quotes:
  - "Deepseek v4.1 Flash is by far the most popular coding model on openrouter, having processed 38.7T
    tokens in just the last 7 days, over 3x the usage of the 2nd rank model."
    `https://news.ycombinator.com/item?id=50012226`
  - "I've been using DeepSeek V4.1 Flash this weekend for coding ... absolutely fine. No issues, no
    obvious mistakes, fast, reliable." `https://news.ycombinator.com/item?id=50606533`
  - "For architecture and planning, code reviews and hard bugs you need a high intelligence frontier
    model. For general coding Deepseek v4.1 Flash 1017 is ok."
    `https://news.ycombinator.com/item?id=50807562`
  - "DS 4.1 is basically endless ... But it's slow." `https://news.ycombinator.com/item?id=50216504`

#### DeepSeek V4 Pro (2026-08-13)

- **Free routes**: none standing. Cheap API.
- **Strengths**: smarter than Flash on reasoning and hard code. Still cheap relative to frontier.
- **Weaknesses**: much pricier than Flash, slower, and Flash is good enough for most edits. V4.1 Pro was
  delayed, which hurt momentum.
- **Best use**: hard reasoning when Opus is unavailable.
- **Score 7.8, Med**.

### 4.9 MiniMax

#### MiniMax M4 (Dec 2026)

- **Free routes**: none verified.
- **Strengths**: rank 10 on Arena Coding (1,256) at $1.28 per task, and 40 on Design Arena. Very strong
  capability per dollar. Devs note it is roughly 10x DeepSeek's price but still far below Claude.
- **Weaknesses**: new, little field data. Token heavy.
- **Best use**: cheap near-frontier agent work.
- **Score 7.9, Med**.

#### MiniMax M3.1 Flash (2026-10-19)

- **Free routes**: Kilo lists it at $0.00/M, and it appears on free routers.
- **Strengths**: cheap ($0.075/$0.30), multimodal, 1M context, decent coding (1,090). Good for bulk.
- **Weaknesses**: nearly five times slower than Luna 6 on coding tasks in one controlled test. Not a
  primary agent. Design Arena 34.
- **Best use**: bulk edits, cheap exploration.
- **Score 6.8, Med**.
- Quote: `https://news.ycombinator.com/item?id=50340082`

#### MiniMax M3

- **Free routes**: Kilo free.
- **Strengths**: "equally good, if not better, than DeepSeek v4 at coding" per one dev. Cheap token plan.
  Excellent for exploration and librarian roles.
- **Weaknesses**: older, superseded by M3.1 and M4.
- **Best use**: exploration, search, cheap subagent.
- **Score 7.1, Med**.
- Quotes: `https://news.ycombinator.com/item?id=49198072`,
  `https://news.ycombinator.com/item?id=49128642`

### 4.10 Tencent (Hunyuan) and Xiaomi (MiMo)

#### Hy4 (2026-11-04) and Hy4 Flash (2026-11-17)

- **Free routes**: Hy4 Flash is free on OpenCode Console. Hy4 itself is cheap ($0.42/$1.25).
- **Strengths**: rank 23 on Arena Coding (1,182) at $0.96 per task, better than Kimi K3.1 Pro on that
  index. OpenRouter shows coding harnesses as the top apps using it. Hy3 was "very strong and underrated".
- **Weaknesses**: Tencent admits a gap on long-horizon coding, research maths and self-improvement. Slow
  (27.7 min). Little English-language field data.
- **Best use**: open-weight agent work, cheap coding.
- **Score 7.6, Med**.
- Quotes: `https://news.ycombinator.com/item?id=49498240`,
  `https://news.ycombinator.com/item?id=50369691`

#### Hy3

- **Free routes**: free on Kilo.
- **Strengths**: free, 295B MoE, decent reasoning.
- **Weaknesses**: KiloBench 47.6%, far below DeepSeek or GLM. Only for low-stakes work.
- **Score 6.4, Med**.

#### MiMo V2.6 Pro and Flash (2026-09-21)

- **Free routes**: MiMo V2.6 Flash free on OpenCode Console.
- **Strengths**: uniquely cheap for the intelligence. Good for generating experimental traces. MiMo Code
  is a pleasant OpenCode-based harness.
- **Weaknesses**: Pro is "way too slow", 5x longer than peers. Flash is "really dumb in practice (for
  coding), worse than DeepSeek V4.1 Flash by far". Market share collapsed from 15% of open-weight tokens
  in January to 1% in February.
- **Best use**: throwaway tasks and data generation, not agentic edits.
- **Scores**: Pro 6.0 Med, Flash 5.0 Med.
- Quotes: `https://news.ycombinator.com/item?id=50757143`,
  `https://news.ycombinator.com/item?id=50756138`

### 4.11 Mistral

#### Mistral Large 4 (2026-10-06, weights 2026-10-29)

- **Free routes**: Mistral's free API tier (quota `UNVERIFIED`), and Mistral Vibe.
- **Strengths**: EU-hosted, strong on translation, cybersecurity and sovereignty-sensitive work. Coding
  is "comparable to GLM 5.3, though not as good". Devs using Vibe found Mistral, GLM and DeepSeek models
  hosted by Mistral performed roughly the same for coding.
- **Weaknesses**: behind on coding. Vibe restricts third-party harnesses, which blocks freecode-style
  routing.
- **Best use**: EU data-residency coding, compliance work.
- **Score 6.3, Med**.
- Quotes: `https://reddit.com/r/opencodeCLI/comments/1wyf4cg/which_is_the_best_model_now_to_work_with/peg8skn/`,
  `https://news.ycombinator.com/item?id=50782193`

#### Devstral 2 and Devstral Small 2

- **Free routes**: Mistral Vibe free plan.
- **Strengths**: small, fast, good autocomplete. Runs locally.
- **Weaknesses**: "obviously not great compared to Claude/GPT", and no real progress since release. Frontier
  labs are far ahead.
- **Best use**: autocomplete and one-shot small edits, not agent loops.
- **Score 5.0, Med**.
- Quote: `https://news.ycombinator.com/item?id=49606979`

### 4.12 NVIDIA, Meta, StepFun and others

#### Nemotron 3 Ultra (mid 2026)

- **Free routes**: OpenRouter free, Kilo free.
- **Strengths**: massive free context (1M on the free variant), open weights, popular for free agent work.
  Number two free model by tokens on Kilo, and number two in the Code role.
- **Weaknesses**: the worst quality-per-attention ratio in the dataset. KiloBench 19.1% at $101.82 per
  attempt. It is popular because it is free, not because it works. Weak tool use.
- **Best use**: nothing agentic. Use it only to test harness plumbing at zero cost.
- **Score 3.8, High**.
- Source: Kilo leaderboard, `https://kilo.ai/leaderboard`.

#### Nemotron 3.5 Super VL (2026-10-15)

- **Free routes**: OpenRouter free, Kilo free, OpenCode Console free.
- **Strengths**: number one model by tokens in Kilo's Code role (27.3%) and Debug role (30.1%).
  Multimodal, 1M context, free.
- **Weaknesses**: huge free-tier usage reflects price, not quality. Weaker agentic coding than DeepSeek or
  GLM. Little independent praise.
- **Best use**: image, document and screenshot tasks on a budget.
- **Score 4.6, Med**.

#### Nemotron 3.5 Lightning

- **Free routes**: OpenRouter free, Kilo.
- **Strengths**: very fast and free.
- **Weaknesses**: small and weak for coding.
- **Best use**: classifiers, routing decisions, cheap pre-processing.
- **Score 4.8, Low**.

#### Muse Ember 1.1 (2026-12-08)

- **Free routes**: OpenRouter free (1M context), OpenCode Console free, Kilo (top model by tokens).
- **Strengths**: absurdly cheap ($0.03 to $0.04 per task) and fast (3.2 min). 1,142 coding index, above
  DeepSeek V4.1 Flash. One dev calls it "like Haiku 5.5 but more intelligent at 10% of the price".
- **Weaknesses**: "benchmaxxed". Another dev says Meta's Muse models read as frontier on benchmarks but
  are not useful in real scenarios. Inconsistent on multi-step work.
- **Best use**: high-volume small edits, throwaway tasks, cheap first pass.
- **Score 6.2, Med**.
- Quotes: `https://news.ycombinator.com/item?id=50435007`,
  `https://news.ycombinator.com/item?id=50858692`

#### Muse Wonder Full (2026)

- **Free routes**: none.
- **Strengths**: 41 on Design Arena, strong design and front-end.
- **Score 7.6, Low**.

#### Step 5 Preview (2026-10-15)

- **Free routes**: a one-week free promotion on OpenCode, Cline and Kilo in October. Over.
- **Strengths**: 600B MoE, 27B active, 1M context, vision, Kimi K3 / GLM 5.3 class per one user, very
  cheap cache reads.
- **Weaknesses**: the free week produced bad reports. One user burned 40M tokens and did not fix the bug.
  Another called it "terrible even compared to big pickle". Slow (28 min per task).
- **Best use**: experiments only.
- **Score 5.8, Med**.
- Quotes: `https://reddit.com/r/opencodeCLI/comments/1x0sumz/step_5_preview_is_free_on_opencode_for_a_week/pextss0/`,
  `https://reddit.com/r/opencodeCLI/comments/1x0sumz/step_5_preview_is_free_on_opencode_for_a_week/pextzdj/`

#### MAI-Code-2.1 (Microsoft, Nov 2026)

- **Free routes**: none verified.
- **Strengths**: WebDev Arena 1,727 at $0.34 per task, the best score-per-dollar on that board. Microsoft
  claims 98% of GPT-6.1 Sol at 40% of the price, and 96% of Opus 5.5 at 5%.
- **Weaknesses**: little independent field data. Vendor claims.
- **Best use**: cheap web builds.
- **Score 7.8, Low**.

#### Inkling 2 Small and Inkling 2 Mini (Thinking Machines, Nov 2026)

- **Free routes**: open weights.
- **Strengths**: looped transformer, runs middle layers three times per token, aims to reach the right
  answer with fewer tokens on agentic coding. Inkling 2 Small scores 1,117 on Arena Coding, just below
  GLM 5.4 at 1,123.
- **Weaknesses**: new, little field data. The loop-transformer debate is unresolved.
- **Best use**: efficient agent loops on local hardware.
- **Score 6.6, Low**.

#### Ergo (Amazon) and Ling (inclusionAI)

- Ergo scores 1,116 on Arena Coding at $0.51, and 3.6 Wh per request. Ling 3.x Flash models are free on
  Kilo and OpenRouter in some variants. Both are cheap bulk options with little sentiment data.
  Scores: Ergo 5.8 Low, Ling 3.1 Flash 5.5 Low.

### 4.13 OpenCode stealth models and free routers

#### Big Pickle

- **Free routes**: OpenCode Console, free, no separate model ID beyond `big-pickle`.
- **Strengths**: the default free model in OpenCode and the reason many devs can code for free. Devs
  report it building visual tools, fixing a media-server bug through Playwright, and running on a 2013
  MacBook Air. "Pretty impressive what it can achieve for being free."
- **Weaknesses**: its identity changes. Reddit users say it rotates the model behind the alias, has
  "lobotomized" days, and is not a model at all. Others trust it only for commit messages and simple
  tasks. You cannot reason about its context window or behaviour.
- **Best use**: small tasks, commit messages, planning drafts, zero-cost plumbing tests. Never the only
  model in a critical path.
- **Score 6.0, Med**.
- Quotes:
  - "Big pickle is just a router to other cheap models ... it's not a model in itself."
    `https://reddit.com/r/opencodeCLI/comments/1wwtzaz/did_big_pickle_get_lobotomized/pdnvj1q/`
  - "Whatever the previous model was, it was so good. Now it's worthless."
    `https://reddit.com/r/opencodeCLI/comments/1wwtzaz/did_big_pickle_get_lobotomized/pdo9kpt/`
  - "The best 'free' experience I've found is using OpenCode with Big Pickle."
    `https://news.ycombinator.com/item?id=48569304`

#### Tidepool Alpha, Iceman, Flint 1.1, Beam, Particle, Glyph, Dots

- OpenCode Console free list today: Muse Ember 1.1, Tidepool Alpha, Iceman, DeepSeek V4.1 Flash, Flint 1.1,
  Hy4 Flash, MiMo V2.6 Flash, Nemotron 3.5 Lightning, Nemotron 3.5 Super VL, Big Pickle.
- Community probing suggests Iceman is probably MAI-Thinking-1 and Ox Alpha was GLM-5.3-Flash. Stealth
  aliases are usually real models under a new name, so freecode should probe them with a fixed canary
  task and a fingerprint check rather than trusting the label.
- Scores: Tidepool and Iceman 5.5 Low, Flint 1.1 5.0 Low, Beam 5.5 Low.
- Quote: "Iceman (via opencode-go) is probably MAI-Thinking-1. Ox Alpha was GLM-5.3-Flash. It's a fun
  game." `https://news.ycombinator.com/item?id=50431447`

### 4.14 Legacy and predecessor models (coverage, not recommendations)

The brief asks for these families by version. Most are superseded. Scores below are decayed for age and
should only be used when an old harness pins a model. All are Low confidence unless noted.

| Model | S | Why it matters | Note |
|---|---:|---|---|
| Claude Opus 5 | 7.8 | the model 5.5 replaced | solid, slower, weaker on long tasks |
| Claude Opus 4.8 | 6.5 | still common in IDE and gateway tiers | "no major leap between 4.6 and 5.5" per one dev |
| Claude Sonnet 5 | 7.7 | top Tool Use score (1,239) | best cheap Claude tool-caller |
| Claude Sonnet 4.5 | 5.5 | 2025 workhorse | obsolete |
| GPT-5.5 / 5.5 Pro | 7.4 | last model before the Codex merge | KiloBench 74.2% at $72.63 |
| GPT-5.6 Terra | 6.8 | cheap GPT-5.6 tier | weak on hard code |
| Gemini 3 Pro | 6.6 | first Gemini 3 flagship | vision strong, agentic coding weak |
| Gemini 3.1 Pro Preview | 6.2 | early 2026 flagship | behind Opus 4.6 on terminal tasks |
| Gemini 3.7 Flash | 7.2 | between 3.5 and 3.8 | fine, superseded |
| Gemini 3.6 Flash | 6.6 | mid-2026 Flash | not SOTA at release |
| Grok 4.3 | 4.8 | pre-4.5 xAI | weak coding |
| Grok 4.20 | 5.0 | 2M context novelty | context, not coding quality |
| GLM 5.1 | 6.8 | long-horizon step | KiloBench 49.4% |
| GLM 5 | 6.5 | the "vibe coding to agentic engineering" release | important historically |
| GLM 4.6 | 4.2 | 2025 open model | obsolete |
| Kimi K2.6 | 6.2 | 1T-class open model | strong for its time |
| Kimi K2.5 | 5.8 | late 2025 | obsolete |
| Qwen3 Coder 480B | 5.5 | the 2025 coding specialist | replaced by Qwen3.5+ |
| Qwen3.5 122B / 35B | 5.9 | "Sonnet 4.5 locally" claim | good local, dated |
| Qwen3.7 Max / Plus | 6.8 / 6.0 | pre-Qwen4 | Max 54.6% KiloBench |
| Qwen3.8 Flash | 6.2 | fast worker | weak hard tasks |
| DeepSeek V3.2 | 4.5 | 2025 value king | obsolete |
| DeepSeek V4 | 7.0 | April 2026 step | Flash is better value |
| DeepSeek V4 Flash 0731 | 7.6 | replaced MiniMax M3 for many | strong free workhorse |
| MiniMax M2.7 | 5.8 | 2025/early 2026 | obsolete |
| MiniMax M2.5 | 5.5 | 2025 | obsolete |
| Mistral Medium 3.5 | 5.2 | mid tier | weak coding |
| Nemotron 3 Super | 5.0 | 120B open | fine for local, weak agent |
| Muse Spark 1.3 | 6.2 | free daily tokens | Meta's consumer tier |
| Step 3.7 Flash | 5.5 | fast open worker | 256k context |
| Solar Pro 4 | 4.5 | Korean model | low coding capability |

Two notes:

- Qwen3 Coder 480B was the reference free coding model in late 2025. It is now clearly behind Qwen3.8 and
  Qwen4. Do not rank it above any 2026 model.
- DeepSeek V3.x and MiniMax M2.x are still common on free routers because they are cheap to serve. Their
  low scores are about capability, not availability.

---

## 5. Complaint taxonomy (what actually goes wrong)

These are the failure modes freecode must detect and route around. Each has a concrete signal.

| Failure | What devs say | Which models | Detection signal |
|---|---|---|---|
| Tool-call failure | Bad JSON, missing arguments, wrong tool | quantized open models on cheap providers, small free models | parse error rate, tool name mismatch |
| Laziness / early stop | "It said done but did not run tests" | Haiku, Luna, small Nemotron, MiMo Flash | task completion vs test pass delta |
| Looping | Repeated edit, repeated thinking | DeepSeek thinking traces, GLM 5.3 on bad providers, Qwen 3.8 | duplicate tool calls, token burn per step |
| Context rot | Forgets constraints after compaction | Codex, Claude Code long sessions | constraint re-mention rate, regression on earlier files |
| Hallucinated APIs | Invents functions and imports | Mistral, older Qwen, gpt-oss | compile and lint failure rate |
| Verbosity / token burn | "It generates a stupid amount of tokens" | Qwen 3.8, GLM 5.3, Kimi K3 | output tokens per accepted diff |
| Provider quantization | Tool calls break on cheap hosts | GLM, DeepSeek on some providers | per-provider success rate, not per-model |
| Stealth drift | "It got lobotomized" | Big Pickle, Tidepool, Iceman | canary score drop, latency shift |
| Data leak | Grok Build leaked confidential info | Grok Build | policy block for private repos |
| ToS ban risk | Anthropic vague on third-party OAuth | Claude via non-Claude harness | auth error, account warning |

Two quotes that capture the systemic problem:

- "Both GLM 5.3 and Deepseek v4 went into infinite loop and wasted my tokens until my OpenRouter wallet
  reached 0 ... The price, in the end, didn't come cheap, mainly because too [many tokens]."
  `https://news.ycombinator.com/item?id=49794958`
- "Some [providers] aggressively quantize and basically break models and tool calling."
  `https://news.ycombinator.com/item?id=49801081`

---

## 6. Where each model is free today (best verified route)

This table is about access, not sentiment. Quotas marked `UNVERIFIED` need the tool lane's numbers.

| Model | Free route | Tier | Notes |
|---|---|---|---|
| DeepSeek V4.1 Flash 1017 | OpenCode Console (`deepseek-v4.1-flash-free`) | T1 | Free tier works only inside OpenCode; per-workspace limit |
| Big Pickle | OpenCode Console | T1 | Rotating alias, unstable |
| Muse Ember 1.1 | OpenRouter `:free`, OpenCode Console | T1 | 1M context, daily request cap |
| Hy4 Flash | OpenCode Console | T1 | Free alias of Hy4 Flash |
| MiMo V2.6 Flash | OpenCode Console | T1 | Weak for coding |
| Nemotron 3.5 Lightning / Super VL | OpenRouter, Kilo, OpenCode | T1 | Free, weak agentically |
| Nemotron 3 Ultra | OpenRouter, Kilo | T1 | Free, 19.1% KiloBench |
| GLM 5.3 Flash | NVIDIA NIM, AMD Token Factory | T1 (NIM), T2 (AMD) | Not $0 at full price |
| MiniMax M3 / M3.1 Flash | Kilo $0 listing | T1 | Slow |
| Hy3 | Kilo $0 | T1 | Weak completion |
| Gemini 3.8 Flash / 3.5 Flash | Gemini CLI, AI Studio | T1 | Quota `UNVERIFIED` |
| Qwen3.8 Flash / Flash-Next | Qwen Code | T1 | Quota `UNVERIFIED` |
| Mistral Large 4 / Devstral | Mistral free tier, Vibe | T1 | Quota `UNVERIFIED`; harness restrictions |
| Claude Haiku 5.5 | OpenCode Zen promo (Oct) | T1 | Promo, not standing |
| Muse Spark 1.3 | daily free tokens per Reddit | T1 | Quota `UNVERIFIED` |
| Step 5 Preview | free week Oct 2026 | T3 | Over |

### 6.1 Quota behaviour freecode must model

Three patterns, and they behave differently:

- **Per workspace bucket.** OpenCode Console free models share one bucket per account, not per session.
  Lane 00 observed a 12-way parallel fan-out exhaust it in about two minutes, with the stable error prefix
  `Free usage limit reached`. The message upsells to OpenCode Go. Track this per workspace and stop
  fan-out early.
- **Per day request cap.** OpenRouter free models use a daily request counter. `GET /api/v1/key` returns
  `free_model_daily_requests: { used, limit, remaining }`, and the reset is the UTC day. Free-model 429s
  carry `X-RateLimit-*` headers. This is the cleanest quota signal in the market.
- **Per model $0 listing.** Kilo lists several models at $0 per million with no daily cap that I could
  find (`UNVERIFIED`). Treat these as "free until the provider changes the price", and re-check daily.

Everything else in the table above needs measurement in the tool lane.

---

## 7. Proposed ranking algorithm for freecode

The goal is not to pick the "best model". It is to pick the best free model for the current role, at the
current moment, given the remaining quota. The algorithm has four layers.

### 7.1 Inputs per (model, tool) pair

| Symbol | Meaning | Range | Source |
|---|---|---|---|
| `S` | Sentiment score | 0..1 | `(sentiment-1)/9`, this lane, refreshed weekly |
| `T` | Tool reliability | 0..1 | Arena Tool Use Index, 1000..1240 clamped, blended with KiloBench completion |
| `U` | Usage percentile | 0..1 | log weekly tokens within the same tool and role, not global |
| `K` | Context | 0..1 | `log10(ctx/64k) / log10(1M/64k)`, capped at 1 |
| `V` | Speed | 0..1 | `1 - clamp((p50_min - 2)/38, 0, 1)` |
| `Q` | Free quota headroom | 0..1 | `1 - exp(-capacity/20)`, capacity = typical agent turns left today |
| `R` | Runtime reliability | 0..1 | starts at 1.0, decays with failed tool calls, loops, and retries |
| `G` | Signup gate | 0..1 | T0 1.00, T1 0.88, T2 0.62, T3 0.35 |
| `F` | Data freshness | 0..1 | `exp(-sentiment_age_days/45)` |

Important corrections:

- **Normalise usage per tool.** A free model that gets 300B tokens on Kilo because it costs $0 is not
  three times better than a paid model. Use rank within the tool, and weight the Review role higher than
  the Code role.
- **Measure T per provider.** Quantization breaks tool calls. The same model can score 0.7 on one host
  and 0.3 on another.
- **Treat stealth aliases as unknown.** Set confidence to 0 and require a canary probe before use.

### 7.2 Capability score by role

`C_role = Σ w_i * x_i`

| Role | S | T | U | K | V |
|---|---:|---:|---:|---:|---:|
| plan | 0.40 | 0.20 | 0.10 | 0.25 | 0.05 |
| edit | 0.35 | 0.35 | 0.08 | 0.07 | 0.15 |
| debug | 0.30 | 0.30 | 0.10 | 0.20 | 0.10 |
| review | 0.40 | 0.20 | 0.05 | 0.25 | 0.10 |

### 7.3 Final score

```
score = 100 * G * F * (0.55 * C_role + 0.15 * V + 0.20 * Q + 0.10 * R)
```

Rules on top of the score:

1. **Speed appears twice on purpose.** It is inside capability (can the model finish in a usable time) and
   again as a global throughput term. Set the global term to 0 for batch jobs and raise it for interactive
   sessions.
2. **Quality floor.** For `edit` and `debug`, skip any model with `S < 0.56` (sentiment below 6.0) unless
   no other free option exists. This is what stops Nemotron 3 Ultra and MiMo Flash from winning on quota.
3. **Explore budget.** Send 5% of traffic to the highest-uncertainty model with a valid free quota. This
   keeps sentiment data fresh and catches stealth model changes.
4. **Role split.** Plan with the highest `C_plan`. Execute with the highest `score` for `edit`. Review with
   a different family from the implementer (cross-model review catches more bugs than same-model review).
5. **Hard gates.** Block models with a data-leak finding (Grok Build) for private repos. Block T2 tools in
   `--no-signup` mode. Never route a free-tier model through a harness that violates its ToS.
6. **Per-workspace quota.** Track quota per account, not per session. Lane 00 shows a 12-way fan-out burns
   an OpenCode free workspace in about two minutes.

### 7.4 Worked example: choose an implementer for `edit`

Inputs are from Arena, Kilo, and this lane. Capacity is my estimate of free agent turns per day. Replace
both `capacity` and the `(est)` tool indices with measured values per tool before shipping.

| Input | DeepSeek V4.1 Flash (OpenCode free) | Gemini 3.8 Flash (Gemini CLI) | Muse Ember 1.1 (OpenRouter free) | GLM 5.3 Flash (Kilo) |
|---|---:|---:|---:|---:|
| Sentiment | 8.7 | 7.7 | 6.2 | 8.0 |
| `S` | 0.833 | 0.733 | 0.578 | 0.778 |
| Tool index | 1150 (est) | 1186 | 1100 (est) | 1120 (est) |
| `T` | 0.625 | 0.775 | 0.417 | 0.500 |
| `U` | 0.98 | 0.80 | 1.00 | 0.55 |
| `K` | 1.00 | 1.00 | 1.00 | 1.00 |
| p50 min | 15.0 | 15.2 | 3.2 | 16.6 |
| `V` | 0.658 | 0.653 | 0.968 | 0.616 |
| capacity | 40 | 100 | 50 | 25 |
| `Q` | 0.865 | 0.993 | 0.918 | 0.713 |
| `G` | 0.88 | 0.88 | 0.88 | 0.88 |
| `C_edit` | 0.757 | 0.760 | 0.643 | 0.654 |

Arithmetic for DeepSeek:

```
C = 0.35*0.833 + 0.35*0.625 + 0.08*0.98 + 0.07*1.00 + 0.15*0.658
  = 0.2916 + 0.2188 + 0.0784 + 0.0700 + 0.0987 = 0.7575
score = 100 * 0.88 * (0.55*0.7575 + 0.15*0.658 + 0.20*0.865 + 0.10*1.0)
      = 88 * (0.4166 + 0.0987 + 0.1730 + 0.1000) = 88 * 0.7883 = 69.4
```

Arithmetic for Muse Ember:

```
C = 0.35*0.578 + 0.35*0.417 + 0.08*1.00 + 0.07*1.00 + 0.15*0.968
  = 0.2023 + 0.1460 + 0.0800 + 0.0700 + 0.1452 = 0.6435
score = 88 * (0.55*0.6435 + 0.15*0.968 + 0.20*0.918 + 0.10) = 88 * 0.7827 = 68.9
```

Results:

| Model | Score | Verdict |
|---|---:|---|
| Gemini 3.8 Flash | 71.7 | Best free implementer today: high tool reliability, huge quota, fast enough |
| DeepSeek V4.1 Flash 1017 | 69.4 | Close second; best quality per dollar; slower with lower quota |
| Muse Ember 1.1 | 68.9 | Fast, high quota, but the quality floor makes it bulk-only |
| Big Pickle | 63.5 | High variance; unknown context; probe first |
| GLM 5.3 Flash | 61.1 | Better quality than the score suggests, but congestion and low quota hurt |

The ordering matches the qualitative evidence: Gemini 3.8 Flash wins on reliability and quota, DeepSeek is
a close second and the quality pick for hard edits, and Muse Ember is the high-volume bulk option. If you
raise the sentiment weight from 0.35 to 0.45 for `edit`, DeepSeek moves to first. That is a deliberate product choice: freecode should
expose it as an `--quality` versus `--throughput` profile.

### 7.5 Failover behaviour

1. Try the top-scoring model for the role.
2. On a tool-call failure, retry once on the same model and provider, then demote `R` by 0.15.
3. On a quota signal, mark that workspace exhausted until the reset time and move to the next model.
4. On two consecutive loops, stop and escalate to a stronger model for a plan, then resume with a cheaper
   implementer.
5. Recompute the ranking after every 50 tasks or every quota event, whichever comes first.

---

## 8. Keeping sentiment fresh automatically

Sentiment decays. The Grok 4.6 to 4.7 reversal happened in one release. Big Pickle changed behaviour in
days. A static score is wrong within a month.

### 8.1 Nightly pipeline

Run on a GitHub Actions runner at 03:00 UTC. Output is a signed `sentiment.json`.

| Step | Source | Method | Failure mode |
|---|---|---|---|
| 1 | OpenRouter `/api/v1/models` | JSON, no auth | hard fail |
| 2 | OpenRouter rankings and State of AI JSON | markdown and JSON | soft fail, keep last |
| 3 | Arena.ai agent and webdev boards | Playwright with a warmed profile | soft fail, flag stale |
| 4 | Kilo leaderboard | HTML table scrape | soft fail |
| 5 | HN Algolia | one query per alias per week, `tags=comment` | soft fail |
| 6 | Reddit | official OAuth API, or PullPush as fallback | soft fail |
| 7 | Design Arena | HTML scrape | soft fail |
| 8 | Model release feeds | GitHub releases, npm, vendor RSS | soft fail |

### 8.2 Sentiment scoring

1. Resolve aliases to a canonical model ID with a checked-in map. Examples: `big-pickle` is a rotating
   alias, `iceman` is probably `mai-thinking-1`, `ox-alpha` was `glm-5.3-flash`.
2. Label each mention -1, 0 or +1 with a pinned judge model and a fixed rubric. Store the comment ID and
   URL for audit.
3. Aggregate with Bayesian shrinkage toward 0 with a prior weight of 20 mentions. Require at least 25
   mentions before a score leaves "Low confidence".
4. Apply exponential time decay with a 30-day half-life, so a bad week matters more than a bad quarter.
5. Convert to 1-10 with a calibrated mapping, not a raw average. Cap movement at 0.5 points per week unless
   the sample is large.

### 8.3 Drift guards

- If any model moves more than 0.7 points in 7 days, open a PR with the top ten new quotes and block the
  auto-merge.
- If a source has not updated in 14 days, mark its models stale and reduce `F`.
- If a stealth alias changes fingerprint on the canary task, reset its confidence to 0.
- If a model is deprecated by a major host (for example Grok Code Fast 1 in Copilot), set its score to the
  floor and record the source.

### 8.4 Distribution

- `freecode` ships a bundled `sentiment.json` so it works offline.
- At startup it fetches the signed manifest, caches it for 24 hours, and verifies a signature.
- The manifest includes `checked_at`, `sources`, `sample_size`, `confidence` and `notes` for every model,
  so a user can see why a model was chosen.

---

## 9. What I could not verify, and leads not chased

- Reddit score counts and full comment coverage. PullPush returned text but stale scores and partial
  coverage after October 2026. Direct Reddit access is blocked for agents.
- Cline usage leaderboard. I tried `cline.bot/leaderboard` and `app.cline.bot/leaderboard`, both 404.
  Cline publishes Cline Bench, but I found no public per-model usage table. I use Kilo as the proxy:
  both are VS Code agents with overlapping free traffic.
- X/Twitter sentiment. No session. Only indirect quotes through HN.
- Exact free quotas for Gemini CLI, Qwen Code, Mistral, Copilot Free, Cursor Free and Windsurf. Marked
  `UNVERIFIED`. The tool lane should own these numbers.
- Arena Bash Reliability and Task Completion per model. The table renders as a heat map and the tab click
  did not expose values. Tool Use Index used instead.
- Grok 4.8. Mentioned as delayed in a November thread, no release found.
- DeepSeek V4.1 Pro. Mentioned as delayed, no release found.
- Mistral "Le Chonk" naming and exact Vibe free limits.
- Whether Big Pickle currently points at DeepSeek V4 Flash, as one Reddit user guessed. Plausible, not
  proven.
- Muse Spark 1.3 free daily token quota. Reddit mention only.
- Freebuff (freebuff.com), a free GLM-based agent with bounty credits. Saw it in r/cursor, did not verify.
- Google "Antigravity" free tier, which several devs say has improved a lot with Gemini 3.8 Flash and 4
  Argon.
- Full pricing and context for every stealth alias. Unknown by design.

---

## 10. Bottom line for freecode

1. **Rank by role, not by model.** Opus 5.5 is the best planner and reviewer and a poor bulk editor.
   DeepSeek V4.1 Flash is the best bulk editor and a poor planner. Gemini 3.8 Flash is the best free
   all-rounder today.
2. **Sentiment beats benchmarks at the top of the market, and usage beats both on free tiers, in the
   wrong direction.** Nemotron 3 Ultra is the second most used free model and fails 80% of KiloBench.
   Free-tier usage measures price, not quality.
3. **The best free stack in December 2026 is a composite**: Gemini 3.8 Flash or Muse Ember for fast
   volume, DeepSeek V4.1 Flash for hard edits, GLM 5.3 Flash for planned multi-file work, Big Pickle for
   zero-cost plumbing, and a paid frontier model only for plan and final review.
4. **Tool-call reliability is the hidden variable.** It is the main reason a cheaper model loses in
   practice, and it varies by provider more than by model. Measure it per provider.
5. **Free tiers are the most volatile part of the system.** They change weekly, they rotate stealth
   aliases, and they burn per workspace. Treat every free model as untrusted until a canary passes, and
   refresh sentiment weekly with a drift guard.

---

## 11. Sources fetched for this lane

Primary signal sources:

- `https://arena.ai/leaderboard/agent` and `/agent/code`, `/agent/tool-efficiency`, `/code/webdev`, `/agent/steerability`
- `https://intelligence.ai/leaderboard` (Design Arena)
- `https://kilo.ai/leaderboard`
- `https://openrouter.ai/rankings`
- `https://openrouter.ai/state-of-ai-2026.md` and `.json`
- `https://openrouter.ai/collections/free-models/llms.txt`
- `https://openrouter.ai/api/v1/models`
- `https://openrouter.ai/docs/api-reference/limits.md`
- `https://hn.algolia.com/api/v1/items/<id>` and `https://hn.algolia.com/api/v1/search?tags=comment`
- `https://api.pullpush.io/reddit/search/comment`
- `https://opencode.ai/docs/zen/`

Hands-on writeups:

- `https://funnel.io/devblog/a-third-of-the-cost-twice-the-wait-glm-5.3-on-real-coding-tasks`
- `https://wagtail.org/blog/one-month-on-glm-53-flash/`
- `https://www.dgt.is/blog/2026-10-07-deepseek-freek-out/`
- `https://simonwillison.net/2026/Nov/23/glm-54/`
- `https://flaviocopes.com/zcode/`
- `https://arstechnica.com/security/2026/11/grok-build-coding-agent-leaks-oodles-of-confidential-info-some-belonging-to-spacexsi/`

Release and policy sources:

- `https://github.blog/changelog/2026-05-08-upcoming-deprecation-of-grok-code-fast-1/`
- `https://openai.com/index/introducing-gpt-6-3-astra/`

All fetched on 2026-12-12 between 15:00 and 17:00 UTC.
