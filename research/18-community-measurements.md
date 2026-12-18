# 18. Community measurements of free tiers and workday consumption

Lane: people who MEASURED free AI coding capacity, and people who measured what one
real work day of agentic coding consumes. Researched 2026-12-12.

## How to read this file

Units are the BRIEF2 units: requests/day, input tokens/day, output tokens/day,
paid-equivalent USD/day.

"Paid-equivalent USD" here means list API price for the same model, at these rates
(unless a row says otherwise):

| Model | Uncached input | Cache read | Output |
|---|---|---|---|
| Gemini 4 Neon | $3.00/M | $0.15/M | $15.00/M |
| Claude Opus 5.5 | $4.00/M | $0.20/M | $20.00/M |
| Claude Sonnet 5.5 | $2.00/M | $0.10/M | $10.00/M |
| DeepSeek V4.1 Flash (Zen paid) | ~$0.044/M | ~$0.0044/M | ~$0.13/M |

The DeepSeek row is backed out of our own baseline: 1.01M uncached + 11.6M cache read
+ 31K output = $0.18. The Gemini/Claude rows come from Adam Holter's live price table
(2026-12-02, https://adam.holter.com/token-min-maxing-how-to-token-max-without-cost-maxing/).

Confidence labels: **HIGH** = primary measurement with method and numbers published.
**MED** = primary report, numbers plausible, method partly described. **LOW** = derived
or summed estimate. **UNVERIFIED** = could not confirm live today.

---

## 1. Adam Holter: the free-tier and cost-per-turn measurements

He is the single best public source for this lane. He publishes dated numbers, a
method, and the harness. He does not publish per-day token meters, so most of his data
is per-turn cost and per-plan monthly volume, which converts cleanly to per-day.

### 1.1 Gemini CLI free tier, first measurement (2025-06-25)

https://adam.holter.com/gemini-cli-googles-open-source-ai-agent-is-the-most-generous-free-tool-yet/

| Item | Value |
|---|---|
| Who | Adam Holter |
| When | 2025-06-25 |
| Measured | Gemini CLI free allowance, quoted from Google's launch post and his own use |
| Requests | 60/min, 1,000/day |
| Model | Gemini 2.5 Pro, 1M context |
| API value/day | Not stated. At 2025 Gemini 2.5 Pro list price ($1.25/M in, $10/M out) and ~30K tokens/request, 1,000 requests ≈ **$40 to $60/day**. Derived. |
| Confidence | HIGH for the quota, LOW for the dollar conversion |

His line: "1,000 requests per day ... For normal development work, this is effectively
unlimited." That judgement did not age well. See 3.7.

### 1.2 Free Gemini API tier through Claude Code Router (2025-07)

https://adam.holter.com/get-free-gemini-2-5-pro-access-using-claude-code-router/

| Item | Value |
|---|---|
| Who | Adam Holter |
| When | 2025-07 |
| Measured | Gemini API free tier (100 requests/day) driven from Claude Code via CCR |
| Requests/day | 100 on the API key path, about 1,000 on the CLI OAuth path |
| Tokens/day | Not measured. A 100 request day at ~30K tokens = ~3M tokens |
| API value/day | About $3 to $5 at 2.5 Pro prices. Derived |
| Confidence | MED |

Two findings matter more than the numbers.

1. This is one of the earliest "free tier stacking" write-ups, and it is exactly the
   shape freecode wants: keep the harness, swap the free backend per task class
   (background / think / long context / general).
2. He flags the ToS risk in the same post: "users should review Google's terms of
   service to ensure compliance when using the CLI for development purposes." He does
   not resolve it. The risk became real in 2026 (section 6).

### 1.3 Cerebras free tier: 1M tokens/day (2025-09)

https://adam.holter.com/cerebras-opens-a-free-1m-tokens-per-day-inference-tier-and-ccerebras-now-offers-free-inference-with-1m-tokens-per-day-real-speed-benchmarks-show-2600-tokens-sec-on-llama4scout-here-are-the-actual-n/

| Item | Value |
|---|---|
| Who | Adam Holter (vendor numbers, not his own meter) |
| When | 2025-09, page last touched 2026-07 |
| Measured | Cerebras Inference free tier |
| Tokens/day | 1,000,000 |
| Context | 64K free on Qwen3 235B, 131K paid |
| Requests/day | About 12 at 86K tokens/request, about 33 at 30K |
| API value/day | About $0.15 to $0.50 at open-weight list prices. Derived |
| Confidence | MED. The quota is vendor-stated and may have changed. Treat as UNVERIFIED for 2026-12 |

### 1.4 Agentic sessions consume 50K to 200K tokens, 20 to 50 sessions a day (2025)

https://adam.holter.com/cheap-ai-tokens-expensive-tasks-why-agentic-workflows-changed-everything/

| Item | Value |
|---|---|
| Who | Adam Holter |
| When | 2025 (undated in body) |
| Measured | Model, not a meter: "50,000-200,000 tokens per session", "20-50 complex sessions daily", "$10-25 per day just in token costs" at Gemini 2.0 Flash pricing |
| Requests/day | 20-50 sessions, not requests |
| Tokens/day | 1M to 10M |
| API value/day | $10-25 at $0.10/M input, before output |
| Confidence | LOW. It is an illustrative model, not an observation |

The direction is right and it matches the 2026 data below. The dollar figure is too low
for 2026 for two reasons: it prices input at Gemini 2.0 Flash rates ($0.10/M) and it
leaves out output, cache writes, and the fact that agent requests now average 86K
tokens.

### 1.5 Cost per completed turn, measured across T3 Code (2026-12-06)

https://adam.holter.com/chatgpt-pro-vs-claude-ultra-benchmarks-vs-usage/

This is the most useful single table in the whole lane. He takes T3 Code turn telemetry
(Nov 3 to Dec 3 2026, tokens Nov 26 to Dec 3) and divides plan value by measured cost
per completed turn.

| Item | Value |
|---|---|
| Who | Adam Holter, using T3 Code telemetry via Priors |
| When | 2026-12-06, data 2026-11-03 to 2026-12-03 |
| Measured | List-price API cost of one completed coding turn, per model and effort |
| Opus 5.5 high | **$0.82/turn** |
| Gemini 4 Neon high | **$0.80/turn** |
| GPT-6.2 Sol high | **$0.62/turn** |
| Fable 5.2 high | $1.35/turn |
| Confidence | HIGH for the per-turn cost, MED for the model mix (users self-select) |

Derived capacities, straight from his numbers:

| Plan (list price) | Monthly API value | Turns/month, no resets | Turns/day |
|---|---|---|---|
| Claude Ultra $200, Opus 5.5 high | $11,720 | 14,264 | **469** |
| Google AI Ultra $200, Neon high | $10,440 | 13,034 | **428** |
| ChatGPT Pro $200, Sol high | $4,480 | 7,182 | **236** |
| Claude Pro $20, Opus 5.5 high | $1,178 | 1,434 | **47** |
| Google AI Pro $20, Neon high | $522 | 652 | **21** |
| ChatGPT Plus $20, Sol high | $186 | 298 | **10** |

With limit resets counted (91 days of reset trackers, Sep 3 to Dec 3 2026), the same
plans reach 17,559 / 18,052 / 17,403 turns per month on the $200 tier, that is about
577 / 593 / 572 turns a day.

He also measured the resets themselves, which is capacity that $0 products do not have:

| Lab | Resets in 91 days | Effective weeks of quota | Multiplier |
|---|---|---|---|
| OpenAI Codex | 17 resets + 10 banked | 31.5 weeks in 13 | 2.42x |
| Google Antigravity | 10 resets | 18 weeks in 13 | 1.39x |
| Anthropic Claude | 3 banked | 16 weeks in 13 | 1.23x |

And output tokens per turn, 30 days of T3 Code telemetry: GPT-6.1 Terra 4,432,
Opus 5.5 9,731, GPT-6.2 Sol 9,641, Haiku 5.5 11,502, Fable 5.2 11,797
(source: the token-min-maxing post, 2026-12-02).

This gives a clean cross-check. A turn at $0.82 with about 9.7K output tokens and about
86K input tokens per API call implies roughly 5 to 12 API calls per turn. So the T3 Code
"turn" is not the same unit as an API request. Keep the two apart.

### 1.6 Token-Min-Maxing: the price table and the subsidy multiples (2026-12-02)

https://adam.holter.com/token-min-maxing-how-to-token-max-without-cost-maxing/

| Item | Value |
|---|---|
| Who | Adam Holter, "Priors Real API Pricing" measurements |
| When | 2026-12-02 |
| Measured | API value delivered per dollar of each subscription |
| Claude Pro $20, Opus 5.5 | 63.8x API value per dollar |
| Claude Max $100 | 76.8x |
| Claude Ultra $200 | 66.1x |
| Google AI Pro $20, Neon | 20.8x |
| Google AI Ultra $200 | 48x |
| ChatGPT Plus $20, Sol | 9.7x |
| ChatGPT Pro $200, Sol | 19.4x |
| Devin Max $200 | 2.7x |
| Confidence | HIGH. Method stated, 7 to 30 day windows |

For freecode this table is the calibration of what "subsidised" means. A $20 plan
returns 20x to 64x its price in API value. Any $0 bucket should be judged on the same
axis: dollars of API value per day, not features.

He also measured harness cost for the same task and model (older Opus 4.7 test):
27% score at $1.68/task in Claude Code, 32% at $2.68 in Cursor, 40% at $2.93 in
OpenCode. Same task, 1.7x cost spread by harness. Relevant to freecode because the
handoff harness itself changes cost per unit of work.

### 1.7 His own annual consumption (2025-12-19)

https://adam.holter.com/openrouter-wrapped-2025-what-my-588-5m-tokens-says-about-multi-model-building/

| Item | Value |
|---|---|
| Who | Adam Holter, OpenRouter Wrapped |
| When | 2025-12-19, covering 2025 |
| Measured | His own routed token volume |
| Tokens/year | 588.5M |
| Active days | 291 |
| Tokens/active day | **2.0M** |
| Models | 181 |
| Top 5 share | 44.5% of tokens |
| Confidence | HIGH for tokens, MED for "active day" meaning |

This is builder traffic (apps plus agents), not a coding workday. It is a useful floor:
even a heavy multi-model builder averaged 2M tokens/day through one gateway, because a
pay-per-token budget shapes behaviour.

### 1.8 What Adam's data says for freecode

- A completed turn costs $0.62 to $0.82 at frontier list prices. That is the unit that
  maps to a user-visible "task done".
- A $200 plan buys about 430 to 470 turns/day. A $20 plan buys 10 to 47.
- Effort level changes capacity by 2x to 3x on the same plan (Opus Ultra: 18,224 turns
  at medium, 14,264 at high, 9,407 at xhigh, 5,116 at max).
- Switching models mid-task breaks the cache and can cost more than staying. That is a
  direct argument for freecode's "compact handoff, do not move the transcript" design.
  His numbers: a cache miss on a 150K context costs 133,065 extra effective tokens.

---

## 2. Antigravity: the only frontier free bucket with public measurements

### 2.1 Quota per token, measured from the CLI's own `/usage` (2026-11-26 to 2026-12-05)

https://github.com/google-antigravity/antigravity-cli/issues/1890

This thread is the best public measurement of Antigravity quota accounting. The author
reads `remaining_fraction` for `gemini-weekly` and `gemini-5h` before and after
controlled runs, and normalises by recorded token counts.

| Item | Value |
|---|---|
| Who | GitHub user (issue author), reproduced by `bgrablin`, `wbkepler`, `stai-code` |
| When | 2026-11-26 to 2026-12-05 |
| Measured | Weekly quota percentage points per API-dollar of Gemini 4 Neon work |
| Default agent, 1 turn | 12,007 uncached in + 2,868 out = $0.079 API value = 0.013173 pp weekly |
| Implied | **1.00 pp of weekly quota = $6.00 of Neon API value** |
| Implied weekly total | **100 pp = about $600/week = about $86/day** |
| 5-hour bucket | 0.052696 pp per $0.079, so 1 pp = about $1.50, 100 pp = about $150 per 5-hour window |
| Cache state | 0 cached tokens on a fresh session, so the first turn is fully uncached |
| Confidence | HIGH for the arithmetic, MED that this reporter's plan is a top tier (see 2.3) |

The 4x custom-agent regression is the reason the thread exists. Google confirmed the
multiplier was intentional, then reverted it on 2026-11-30. Two facts for freecode:

- Antigravity charges quota by weighted tokens, not by request. The weight is close to
  Neon list price (uncached 1.0, cache read 0.05, output 5.0 relative).
- Subagents and custom agent definitions can silently change the multiplier. Any
  routing layer must read `/usage` rather than assume linear cost.

### 2.2 What a real 4.2-day week of Antigravity looks like (2026-12-05)

Same thread, comment by `stai-code`, single account, Google AI Pro (Student plan),
Antigravity Desktop IDE v44.9.1.

| Item | Value |
|---|---|
| Window | 2026-12-01 14:16 to 2026-12-05 11:26 UTC+8, 4.2 days |
| Requests | 1,447 |
| Total tokens | 194.86M |
| Uncached input | 20.42M |
| Cache reads | 172.77M |
| Output | 1.67M |
| Cache hit rate | 89.4% |
| Quota used | 82.4% of the weekly Gemini quota |
| Per request | **134,700 tokens**, 14,100 uncached, 119,400 cached, 1,154 output |
| Per day | **345 requests**, 46.4M tokens, 4.9M uncached, 398K output |
| API value, 4.2 days | $112.2 at Neon rates |
| API value, full week | **about $136** |
| Full week capacity | about 1,756 requests, 236M tokens |
| Confidence | HIGH. Largest single-account sample found |

This is the strongest "real workday" measurement in the lane that comes from a free-ish
consumer plan. 345 requests/day and 46M tokens/day for 4.2 days straight. It sits at
the top of the 300 to 600 requests band in BRIEF2, which validates that band.

Note the shape: 89% cache reads, output is 0.86% of tokens. Requests are large. A
request here is not a chat message, it is one agent step with a 134K context.

### 2.3 Converting this to the free tier

Google's own subscription page says Google AI Pro gives "4x higher usage access" than
Free (quoted by an HN commenter, 2026-10-29, in the Gemini 4 Carbon thread,
https://news.ycombinator.com/item?id=50288019). The Antigravity plans page confirms
free users get "a meaningful quota,
refreshed weekly" on Gemini 4 Hydrogen only, with no number
(https://antigravity.google/docs/plans, fetched 2026-12-12).

| Step | Value | Confidence |
|---|---|---|
| AI Pro full week | $136 API value, 236M tokens, 1,756 requests | HIGH (2.2) |
| Free tier at 1/4 of Pro | **$34/week, 59M tokens/week, 439 requests/week** | LOW, derived |
| Free tier per day | **about $4.9, 8.4M tokens, 63 requests** | LOW, derived |
| Cross-check, 1 pp = $6.00 reporter | implies $600/week, which is about 4.4x the AI Pro figure | MED. Consistent with an Ultra 5x reporter, 5x quota gives $6.8/pp |

Two independent routes agree on the ranking: quota roughly scales with plan tier, and
the free bucket is about a quarter of the $20 tier. Treat 63 requests/day as the working
estimate and 30 to 90 as the band.

Caveat: the 4x claim is on Google's consumer subscription page and describes Gemini app
usage. Antigravity may not scale identically. This is the weakest link in the whole
chain and it needs a direct free-tier `/usage` measurement.

### 2.4 Cache TTL is the hidden tax on free quota (2026-11-19)

https://asubedi.com.np/blog/why-antigravity-eats-weekly-quota-fast/

Measured by disassembling the Antigravity binaries and probing live with
`agy --input-format stream-json`.

| Item | Value |
|---|---|
| Who | Ashish Subedi |
| When | 2026-11-19, updated 2026-11-24 |
| Measured | Implicit prompt cache TTL and cache hit behaviour |
| Base prefix per turn | **16,816 tokens** on a brand new empty conversation |
| Cache hit in same process | 14,762 cached + 2,152 uncached |
| TTL boundary | hit at 4m45s, miss at 5m00s |
| Discount on cache read | 90% |
| 150K-context cold turn | 150,000 uncached = 150,000 effective tokens |
| 150K-context warm turn | 2,150 uncached + 147,850 cached = 16,935 effective tokens |
| Cost of one 5-minute pause at 150K | **133,065 extra effective tokens**, 8.9x |
| Confidence | HIGH. Method and raw traces published |

Consequence for freecode: any pause longer than 5 minutes on Antigravity throws away the
cache and charges full price for the whole context. A free workday with human think time
burns 2x to 4x more quota than a continuous run of the same length. This is measurable
and it is not in any vendor doc.

His measured per-request floor is also useful: 16.8K tokens before the agent does
anything. That is 21% of an 80K free-tier request budget gone on system prompt, tool
schemas, MCP servers and skills. Freecode should ship the smallest possible tool set.

---

## 3. Other free buckets, measured

### 3.1 OpenCode Zen free: our own baseline, for comparison

| Item | Value |
|---|---|
| Who | freecode team |
| When | 2026-12 (this project) |
| Measured | `deepseek-v4.1-flash` free variant, 12 parallel lanes, no account |
| Requests before limit | 218 |
| Time to limit | 29 minutes |
| Tokens | 1.01M uncached input, 11.6M cache read, 31K output |
| Tokens per request | 4.6K uncached, 53K cached, 142 output |
| API value | $0.18 at Zen paid price |
| Reset | daily, retryAfter pointed at 00:50 UTC |
| Context | 200K, output cap 32K |
| Confidence | HIGH |

This is a high-request, low-token bucket. It delivered the most requests of any free
bucket measured (218 before the bucket closed), because the model is cheap and the
context is small. It saturates on a token-weighted budget, not a request count.

### 3.2 OpenRouter free models

| Item | Value |
|---|---|
| Who | OpenRouter docs, quoted on HN by several users (2025-05-26, 2026-04-04) |
| Measured | Free model rate limits |
| Without credit | **50 requests/day** |
| With $10 lifetime credit | 1,000 requests/day |
| Tokens/day | 50 x 86K = **4.3M** at agent context sizes |
| ToS and data | Free models store and may train on your data. An HN guide puts it plainly: "at the expense of storing and using everything you send to them" (2026-02-17) |
| Confidence | MED. Live docs not re-read today. The $10 path is not $0 by BRIEF2 rules |

### 3.3 Qwen Code OAuth

| Item | Value |
|---|---|
| Who | Multiple HN users (2025-09-06, 2026-01-20) |
| Measured | Qwen Code free tier via Qwen OAuth |
| Requests/day | **2,000**, no token limit quoted |
| Tokens/day | 2,000 x 86K = 172M theoretical. Real cap is context and RPM |
| Confidence | **UNVERIFIED** for 2026-12. The current README no longer states it |

If it still exists, it is the largest request bucket in the market by an order of
magnitude. It must be re-measured before it goes into any plan.

### 3.4 Copilot Free

| Item | Value |
|---|---|
| Who | GitHub docs, live 2026-12-12 |
| Measured | Copilot Free allowance |
| Completions | 2,000/month |
| Agent and chat | "an allowance of GitHub AI Credits", amount not stated on the page |
| Agents | Limited. Auto model selection only |
| Value | At $0.01 per credit and the historical 50 request allowance, **$0.50/month** |
| Confidence | HIGH that it is tiny, UNVERIFIED on the exact credit count |

### 3.5 Kiro Free

| Item | Value |
|---|---|
| Who | kiro.dev/pricing, live 2026-12-12 |
| Measured | Kiro Free plan |
| Credits | **50 credits/month** |
| Models | Open-weight models plus Claude Sonnet 4.5, with limits |
| Credit value | Add-on credits are $0.04, so 50 credits = **$2.00/month** |
| Requests/day | About 1.7 prompts/day. A spec task costs more than 1 credit |
| ToS | "Use through third-party automation harnesses (such as OpenClaw) that route requests outside of Kiro's native interfaces is not permitted." Direct conflict with freecode's spawn model |
| Confidence | HIGH |

### 3.6 Amp Free: gone

| Item | Value |
|---|---|
| When | Amp ran an ad-supported free agent from late 2025. Declared full on 2026-02-11 |
| Now | Hobby is free but BYOK or bring your own subscription. No free hosted tokens |
| Source | https://ampcode.com/free (live 2026-12-12), https://ampcode.com/news/amp-free-is-full-for-now |
| Confidence | HIGH |

An ad-supported free tier is the obvious monetisation for this problem, and it did not
survive five months of demand. That is the clearest signal that free agent capacity is
scarce and gets withdrawn when popular.

### 3.7 Gemini CLI: gone

| Item | Value |
|---|---|
| When | Google announced the shutdown 2026-05-19. Gemini CLI stopped working 2026-06-18 |
| Replaced by | Antigravity CLI. Free tier moved with it |
| Source | https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/ via HN 48196867 |
| Consequence | Every 2025 "1,000 requests/day free" figure in this lane is dead capacity |
| Confidence | HIGH |

An HN commenter reports the migration side effect: "my personal account started getting
IneligibleTierError in Gemini CLI after the free tier moved to Antigravity." Free access
is now gated on an Antigravity entitlement, and people report being unable to use even
the free tier with a verified account and an active AI Pro subscription.

### 3.8 Jules (Google Labs), free task quota

| Item | Value |
|---|---|
| Who | HN user, 2025-10-04 |
| Measured | Jules free tier |
| Tasks/day | **15 tasks** of Gemini 2.5 Pro |
| Duration per task | 1 to 2 hours of agent work |
| Tokens/day | Unknown. At 15 x 2h of agent work this is large |
| Confidence | LOW. Single report, 2025, likely changed |

The "tasks per day x hours per task" unit is the one users actually feel. It is worth
tracking for any async agent bucket.

### 3.9 Groq, Google AI Studio, Mistral Vibe

Not measured in this pass. See "Leads not chased". Do not put numbers in a plan without
re-measuring.

---

## 4. What a real work day consumes

### 4.1 Anthropic's own enterprise figure (live 2026-12-12)

https://code.claude.com/docs/en/costs

| Item | Value |
|---|---|
| Who | Anthropic, Claude Code docs |
| Measured | Enterprise deployments, API billing |
| Average | **about $13 per developer per active day** |
| Monthly | $150 to $250 per developer |
| 90th percentile | **below $30 per active day** |
| Confidence | HIGH. It is the vendor's own aggregate |

This is the best single anchor for "a typical work day". $13/day, and 90% of users stay
under $30/day, at Claude list prices.

Derived token volume for a $13 day, using the measured agent request shape from 4.2
(86.2K tokens per request, 91% cache read, about 1.2K output):

| Model and prices | Requests | Input tokens | Cache reads | Output | Computed cost |
|---|---|---|---|---|---|
| Claude Sonnet 5.5, $2 / $0.10 / $10 | about 300 | 26M | 23.6M | 0.3M | **$10.0** |
| Claude Opus 5.5, $4 / $0.20 / $20 | about 300 | 26M | 23.6M | 0.3M | **$20.0** |

The $13 average sits between those two, which is consistent: enterprise fleets mix
Sonnet and Opus. At a 93% cache hit and a 60K context instead, the same $13 buys closer
to 450 requests. These are derived, not measured, and they land on the same 300 request
shape as BRIEF2's baseline. Confidence MED.

### 4.2 OpenRouter State of AI 2026: the agentic request shape (2026-12-08)

https://openrouter.ai/state-of-ai/2026

| Item | Value |
|---|---|
| Who | OpenRouter, 3.13 quadrillion tokens, 209 billion requests, Dec 2025 to Nov 2026 |
| Measured | Platform-wide agentic traffic |
| Average agentic request | **86,200 tokens** (Oct 2026). Human keys: 3,500 |
| Turns per conversation | 112 agentic vs 6 human |
| Median gap between requests | **8.5 seconds** agentic vs 47 seconds human |
| Tool use | 80% of agentic requests |
| Cache read share | **91%** by Nov 9, up from 55% in Dec 2025 |
| Input share of agentic tokens | 99% |
| Output per request | about 860 tokens, of which 59% reasoning |
| Agentic blended price | **$0.12/M tokens** in the week of Nov 9 |
| Agentic share | 79% of tokens, 54% of spend, 21% of generations |
| Confidence | HIGH. Largest public dataset |

This one table settles the unit question. An agent request is about 86K tokens, 91%
cached, with under 1K output. Cost at the agentic blended rate is about $0.0103 per
request, so 400 requests = **$4.13/day** of real spend across cheap and open models.
At frontier list prices the same 400 requests cost $25 to $35.

### 4.3 Individual ccusage reports

These are the "am I normal" data points. All self-reported on HN, all via ccusage or
vendor dashboards, so the method is a log parser and the numbers are checkable.

| Who, when | Plan | Measured | Value | Daily equivalent | Confidence |
|---|---|---|---|---|---|
| `abuani`, 2026-05-01 | paid API | monthly spend, most expensive models, deep thinking, daily use | $200 to $400/month | **$7 to $13/day** | MED |
| `extr`, 2025-07-18 | Claude Max $100 | ccusage, "hardly pushing it" | $600 to $800/month | **$20 to $27/day** | MED |
| `Aeolun`, 2025-07-19 | Claude Max | first month, heavy for a few days | about $1,000/month | about $33/day | LOW |
| `adastra22`, 2026-05-01 | Claude Max $200 | ccusage, last week | $450/day, $2k to $4k/month | **$450/day** recent | MED |
| `paulsutter`, 2026-05-01 | Claude Code | ccusage | **200M to 400M tokens/day** | 200 to 400M tokens | HIGH for his meter |
| `KronisLV`, 2026-06-26 | Claude Max 5x | ccusage, June 2026, Opus 4.8 | 5.49B tokens, $4,665 in one month | **$155/day, 183M tokens/day** | HIGH |
| `gordonhart`, 2026-05-01 | ChatGPT Plus/Pro | extra credit purchases | about $100/day on top of plan | **$100/day** | MED |
| `lumost`, 2026-05-01 | enterprise | API spend during active dev | $400 to $500/day, up to $5k/day | **$400 to $500/day** | LOW |
| `user43928`, 2026-06-26 | API, $200 budget | own usage | $200 lasts 2 to 4 weeks | **$7 to $14/day** | MED |
| `everlier`, 2026-02-17 | mixed free | free stack write-up | no dollar figure | n/a | LOW |

The distribution is bimodal and that matters for product design.

| Band | Requests/day | Tokens/day | API value/day | Who |
|---|---|---|---|---|
| Light | 50 to 150 | 5M to 15M | $7 to $13 | normal dev, $20 plan, `abuani`, `user43928` |
| Standard workday | 200 to 400 | 15M to 40M | $13 to $30 | Anthropic average and p90, `extr`, section 2.2 |
| Heavy agentic | 400 to 700 | 40M to 90M | $50 to $160 | T3 Code $200 plan users, `KronisLV` |
| Extreme | 1,000+ | 200M to 400M | $400 to $500 | `paulsutter`, `lumost`, `adastra22` |

### 4.4 Request count per day, measured from harnesses

| Source | Value | Unit |
|---|---|---|
| T3 Code, 2026-12-03 | 13.4M completed turns/day platform-wide | turns |
| T3 Code, heavy $200 plan | 469 to 593 turns/day | turns |
| Claude Pro $20 | 47 turns/day | turns |
| OpenRouter agent | 112 turns per conversation, 8.5s median gap | turns and seconds |
| `stai-code` Antigravity | 345 API requests/day | requests |
| Anthropic $13/day, derived | about 300 API requests/day | requests |
| Lane baseline (Zen) | 218 requests in 29 minutes | requests |

At 8.5 seconds between requests, 8 hours of continuous agent work is 3,388 requests.
Nobody sustains that. At a 60 second average step including human review, 8 hours is
480 requests. That is where the BRIEF2 300 to 600 band comes from, and the measured
data agrees.

---

## 5. Projects that already stack or rotate free tiers

| Project | What it does | Scale claimed | ToS stance | Link |
|---|---|---|---|---|
| **FreeLLMAPI** | Self-hosted router over 87 free providers, 1,313 endpoints. Per-key RPM/RPD/TPM/TPD ledger, cooldown on 429, falls over to the next provider, rescues plain-text tool calls into real `tool_calls` | **10.1B tokens/month** aggregate, 736 model families | Publishes a provider-by-provider ToS review. Rules: one account per provider, no reselling, no sharing the endpoint, do not hammer a free tier as production. Google Gemini flagged CAUTION, Cohere flagged AVOID | https://github.com/tashfeenahmed/freellmapi |
| **endy** | tmux control plane. Hands a task from one CLI agent to another when one runs out of tier: "Here is what was being done. Here is the full output of your predecessor wrote. The previous agent stopped because of `<reason>`." | n/a | None stated. Chains paid Codex as orchestrator with free OpenCode and Gemini as workers | https://github.com/trentisiete/endy |
| **CLIProxyAPI / CLIProxyAPIPlus** | Local proxy that turns OAuth CLI subscriptions into an OpenAI/Anthropic-compatible endpoint. Pools multiple accounts | n/a | None in README. Ecosystem tools (Quotio, CPA Quota Inspector) explicitly manage "a pool of AI accounts" with per-account 5h/weekly bars and "smart scheduling" | https://github.com/router-for-me/CLIProxyAPI |
| **CodexBar** | Menu bar app showing every provider limit and reset time | 116 providers | Read-only. No proxy, no rotation | https://github.com/steipete/CodexBar |
| **ccusage / CodeBurn / Claumon** | Parse local JSONL logs into tokens, cost, per-task attribution, limit forecasts | n/a | Read-only | https://github.com/ryoppippi/ccusage |
| **LiteLLM fallbacks** | Generic provider fallback, retries and budget routing. No per-provider free quota ledger that I found | n/a | Neutral. Operator owns compliance | https://docs.litellm.ai |
| **Google's own headless CLI** | `agy -p` is documented and allowed for scripting | n/a | Official docs sanction it | https://antigravity.google/docs/cli/headless/ |

### 5.1 ToS findings that constrain freecode

1. **Kiro forbids third-party harnesses.** The pricing page says use "through third-party
   automation harnesses (such as OpenClaw) that route requests outside of Kiro's native
   interfaces is not permitted." Freecode spawning Kiro CLI is probably fine. Wrapping
   Kiro's API is not.
2. **Antigravity's ToS is ambiguous for wrappers.** The clause quoted in September 2026
   bans "using the service in connection with products not provided by us". Google
   documents headless `agy -p`, and commenters note that the CLI is their product. Risk
   is a suspended Google account, which is a high price. Freecode should drive the
   official CLI and never touch the OAuth token.
3. **Google Gemini API ToS narrowed in March 2026** to "professional or business
   purposes, not for consumer use" according to FreeLLMAPI's May 2026 review. A
   single-user developer proxy is still defensible, but the clause is new.
4. **OpenCode Zen free models store and may train on your data**, and the free variant
   is "clearly different from the paid one from official provider" (HN, 2026-02-17).
   That is the price of $0.
5. **Amp's ad-supported free tier died** in under 3 months. Free capacity is not a
   durable contract.
6. **Account pooling is the common pattern and it is out of bounds.** Quotio, CLIProxy
   pools and the reset trackers all assume many accounts. BRIEF2 forbids that. The
   legitimate version is one account per provider, routing by quota, which is what
   FreeLLMAPI's rules of thumb describe.

### 5.2 What the existing projects get wrong, from the measurements

- They route by request count, not by quota weight. Antigravity charges by weighted
  tokens and its own docs say limits "correlate with the amount of work done by the
  agent". A request-count router will burn a weekly bucket in one afternoon.
- They ignore cache TTL. A 5-minute pause on Antigravity doubles the cost of the next
  turn. No router in this list keeps a cache warm.
- They do not shrink the base prefix. 16.8K tokens per turn is 21% of a small free
  request and 100% of a Cerebras day after 60 turns. Tool schemas are a budget line.
- They fall down the quality ladder silently. FreeLLMAPI says it plainly: "intelligence
  degrades as the day progresses" as the good models hit their caps. Freecode's handoff
  should be explicit about which model class the user is now on.

---

## 6. Synthesis

### 6.1 A typical work day

| Quantity | Point estimate | Range | Basis |
|---|---|---|---|
| Agent requests (API calls) | **300** | 150 to 600 | Anthropic $13/day derived, `stai-code` 345/day, T3 Code turn counts |
| Input tokens | **26M** | 15M to 50M | 86.2K tokens/request (OpenRouter), 134.7K/request on Antigravity |
| of which cache reads | **23M** | 85% to 93% of input | OpenRouter 91%, `stai-code` 89.4%, our Zen baseline 92% |
| Uncached input | **3M** | 1.5M to 6M | remainder |
| Output tokens | **0.5M** | 0.3M to 1.5M | about 1K/request, 9.7K per completed turn |
| API value, frontier prices | **$13/day** | $10 to $30 | Anthropic's own average and p90, and $10 to $20 computed from 26M tokens at Sonnet and Opus prices |
| API value, agentic blended prices | **$4/day** | $2 to $8 | $0.12/M blended (OpenRouter, Nov 2026) |
| Completed turns | **18** | 16 to 21 | $13 divided by $0.62 to $0.82 per turn |

One sentence: **a typical work day needs about 300 agent requests, about 26M input
tokens (91% cache reads), about 0.5M output tokens, and about $13 of list-price API
value, with a 150 to 600 request and $10 to $30 range.**

The BRIEF2 baseline of "300 to 600 agent requests, a few million tokens" is right on
requests and low on tokens, because it counts uncached tokens. The full prompt volume
is about 26M/day, not 3M. That distinction matters for every free bucket, because most
of them meter total tokens.

### 6.2 Which free bucket covers what fraction of that day

Capacity per day, in the units above. The two money columns are different things:
"subsidy at own price" is what the provider gives away at its own list price for that
same model, which is the BRIEF2 definition. "Same tokens at Neon prices" is the same
tokens valued as frontier work, which is what they would cost the user elsewhere.

| Bucket | Requests/day | Input tokens/day | Output tokens/day | Subsidy at own price | Same tokens at Neon prices | Fraction of a 300 request day | Confidence |
|---|---|---|---|---|---|---|---|
| **OpenCode Zen free** (`deepseek-v4.1-flash`) | **218** | 12.6M | 31K | **$0.18** at Zen paid price | $5.24 | **73%** of requests, 48% of tokens | HIGH (our meter) |
| **Antigravity free** (Gemini 4 Hydrogen) | **63** | 8.4M | 72K | **$4.9** (Neon yardstick) | $4.9 | **21%**, 32% of tokens | LOW, derived from AI Pro /4 |
| **Google AI Studio free** | 100 to 1,500 depending on model | 8M to 30M | unknown | unknown, model dependent | $3 to $12 | 33% to 100%, model dependent | UNVERIFIED |
| **Cerebras free** | 12 | 1.0M | 10K | **$0.10 to $0.30** at open-weight price | $1.3 | 4% | MED, 2025 vendor number |
| **OpenRouter free** | 50 | 4.3M | 43K | **$0.30** at the free model's normal price | $2.4 | 17% | MED |
| **Qwen Code OAuth** | 2,000 | cap unknown | unknown | unknown | unknown | 100%+ if live | **UNVERIFIED** for 2026-12 |
| **Copilot Free** | about 2/month | negligible | negligible | $0.50/month | negligible | under 1% | HIGH that it is tiny |
| **Kiro Free** | about 1.7/day | negligible | negligible | $2/month | negligible | under 1% | HIGH |
| **Amp Free** | 0 | 0 | 0 | 0 | 0 | 0, discontinued | HIGH |
| **Gemini CLI** | 0 | 0 | 0 | 0, shut down 2026-06-18 | 0 | 0 | HIGH |

Sum of the confirmed $0 buckets, without Qwen and without AI Studio:

| Sum | Requests/day | Input tokens/day | Subsidy at own price | Same tokens at Neon prices |
|---|---|---|---|---|
| Total | **343** | **26.3M** | **$5.5** | **$13.8** |

That is a striking result. The confirmed $0 buckets add up to about 343 requests and
26M tokens a day, which is **about one full typical workday** in requests and tokens,
and about $13.8 if the same tokens are valued as frontier work. The actual subsidy is
about **$5.5/day, roughly 42% of the $13 average**, because the free models are cheap
models. Coverage is not uniform:

- **Requests and tokens: about 100% of a standard day, about 57% of a 600 request heavy
  day.** Two buckets, Zen and Antigravity, carry 96% of the capacity.
- **Frontier quality: about 20%.** Only Antigravity serves a frontier-class model, and
  it serves about 63 requests and 8.4M tokens a day.
- **Subsidy value: about 42%.** The remaining value has to come from substituting cheap
  models, which changes the work the agent can do rather than the volume it can do.
- **Robustness: one bucket is 73% of the day.** If Zen changes its free model, freecode
  loses three quarters of its capacity overnight. That is the single biggest product
  risk in this lane, and it is a routing problem, not a model problem.

### 6.3 Consequences for the freecode design

1. **Two buckets decide whether the product works.** Zen free and Antigravity free.
   Everything else is margin. Both must be measured hourly, not assumed.
2. **Meter quota by weight, not by request.** Antigravity's own docs and issue #1890
   show weighted tokens, with subagent and custom-agent multipliers that change without
   notice.
3. **Keep the base prefix small.** 16.8K tokens of system prompt and tool schemas is 21%
   of a free request and a whole Cerebras day after 60 turns. This is the cheapest
   capacity win available.
4. **Do not move the context.** A cache miss on a 150K context costs 133K extra tokens,
   and a cold Antigravity turn costs 8.9x a warm one. Freecode's compact handoff is not
   just politeness, it is the difference between 8.4M tokens of work per day and under
   1M when every turn pays the cold price.
5. **Expect the free buckets to die.** Gemini CLI died in June. Amp Free died in
   February. Kiro forbids wrappers. Plan for a two-provider minimum at all times, and
   show the user which model class they are on when the good bucket runs dry.
6. **The $13/day frontier number is the honest price of the product being free.** Any
   claim of "$0 for a full day" is really a claim of "we found $13/day of subsidy and
   routed around it".

---

## Leads not chased

- **Reddit is closed to this agent.** reddit.com returns "You've been blocked by network
  security ... Reddit is for humans, not unauthorized agents", both over plain HTTP and
  in the real browser. Redlib mirrors return "Reddit rate limit exceeded". So
  r/LocalLLaMA, r/ChatGPTCoding, r/opencodeCLI, r/ClaudeAI, r/GeminiCLI, r/cursor,
  r/kiroIDE, r/GoogleAntigravity and r/GithubCopilot are all unread in this pass. This is
  the largest gap in the lane.
- **X posts.** Adam Holter's account and the Antigravity announcement threads are behind
  a login wall. The two reset-tracker links in his post point at X and were not opened.
- **YouTube transcripts.** Not attempted.
- **Groq free tier real limits.** Not verified. Would matter as a fourth bucket because
  Groq's docs quote per-model daily request limits in the thousands, which would be a
  lot of requests at small context.
- **Google AI Studio per-model free RPD table.** The rate-limits page renders its table
  from script. Saw only the generic "1,500 requests per day per project" line. Needs the
  interactive page or the AI Studio console.
- **Mistral Vibe free tier.** One HN user (2026-12-05) says the free tier covers personal
  use. No numbers.
- **Qwen Code 2,000 requests/day.** Likely the largest bucket in the market if it still
  exists. Needs a live account test.
- **Antigravity free tier direct measurement.** The 63 requests/day figure is derived
  from AI Pro divided by 4. Nobody found has published a raw free-tier `/usage` delta.
  This is the highest value single measurement left to take.
- **`ccusage` aggregate medians.** ccusage.com may publish distribution stats. Not
  checked. Would replace my derived median with a measured one.
- **The 2026-12-01 weekly quota reset behaviour.** Multiple commenters say the drain got
  faster after December 1. Not re-measured.
- **`Grok Build` / `Grok Bot` free access.** Named in the lane brief. HN shows Grok Bot
  as an xAI product bundled into the X Premium tiers, and no free coding quota was
  found. Not verified either way.
