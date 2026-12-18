# Lane 16: one intelligence score for every free-reachable coding model

Checked live 2026-12-12, 18:25 to 18:55 UTC. Every number below comes from a source fetched today, or from
lane 10 (fetched the same day) where marked. Anything I could not confirm is `UNVERIFIED` or absent.

This lane answers one question: **if a model costs $0 today, how smart is it for agentic coding, on one
0-100 scale?** It is the ranking input for freecode's router. The free *access* mechanics and quotas live
in lanes 01, 02, 03, 04 and 09; this file only records that a free route exists and links the evidence.

Contents: [Headline](#0-headline) · [What changed](#1-what-changed-since-lane-10) ·
[Free routes](#2-free-reachability-verified) · [Source freshness](#3-source-inventory-and-freshness) ·
[Raw inputs](#4-raw-inputs) · [Formula](#5-normalisation-and-formula) ·
[Ranked table](#6-final-ranked-table) · [Roles](#7-role-profile) · [Floor](#8-the-quality-floor) ·
[Failure modes](#9-failure-modes-and-how-to-detect-them) · [Leads](#leads-not-chased)

---

## 0. Headline

| Question | Answer |
|---|---|
| Best free model for agentic coding today | **Gemini 4 Hydrogen** (71.6), free on the Gemini API and in Antigravity |
| Next best that you can pin | **Kimi K3.1 Pro** (70.6, NVIDIA NIM) for hard work; **DeepSeek V4.1 Flash 1017** (66.1, OpenCode free) for volume |
| Highest raw score | **Claude Sonnet 5.5** (83.7) but only through Copilot Free auto-selection, so it is a lottery, not a route |
| Reference ceiling | Claude Fable 5.2 scores **88.3** on the same formula. Hydrogen is 81% of frontier; the Sonnet lottery would be 95%. |
| Quality floor | **42** for supervised single-file work, **50** for unattended execution, **65** for planning |
| Biggest data problem | SWE-bench Verified has not been updated since 2026-02-26. Aider Polyglot since 2025-10-03. Both are dead as live signals. |

---

## 1. What changed since lane 10

Lane 10 scored models on 1-10 "sentiment". Four of its access assumptions moved under it today. These are
corrections, not quibbles:

1. **Gemini 4 Hydrogen is genuinely free.** The Gemini API pricing page lists `Free Tier: Free of charge`
   for Hydrogen, 3.8 Flash, 3.6 Flash and 3.5 Flash-Lite. Antigravity's individual plan is `$0/month` with
   "baseline agent quota refreshed weekly" and lists **only Gemini 4 Hydrogen** as its free model.
   (`ai.google.dev/gemini-api/docs/pricing`, `antigravity.google/pricing`)
2. **Gemini 4 Neon and Carbon are not free anywhere.** Both pricing tables say `Free Tier: Not available`.
   Antigravity gates them behind Google AI Pro. Any ranking that puts Neon/Carbon in the free pool is wrong.
3. **GLM 5.3 Flash is free on NVIDIA NIM**, not on Z.ai or Kilo. `z-ai/glm-5.3-flash` is in NIM's public
   catalog (`integrate.api.nvidia.com/v1/models`), and NIM's FAQ says "free to prototype with", 40 RPM.
   Z.ai's own free models remain GLM-4.7-Flash, GLM-4.5-Flash and GLM-4.6V-Flash only.
4. **Kimi K3.1 Pro and Mistral Large 4 are also on NIM's free catalog.** That is the first credible free
   route for either, and it changes the top of the table.

Also new in the OpenCode Zen free list today: **SubQ Savant 1.4 Free**, which lane 10 did not have.
(`opencode.ai/docs/zen`)

---

## 2. Free reachability (verified)

Tier 1 = recurring free allowance, no card. Tier 2 = once-only credit, card verification, or a quota that is
not published. Harness = the model can only be reached by using that vendor's own agent.

| Model | Free route | Tier | Evidence |
|---|---|---|--|
| DeepSeek V4.1 Flash 1017 | OpenCode Zen `deepseek-v4.1-flash-free`; ModelScope credits | 1 / 2 | `opencode.ai/docs/zen` free-model list, fetched today |
| GLM 5.3 Flash | NVIDIA NIM `z-ai/glm-5.3-flash`; AMD Token Factory | 1 / 2 | NIM model list; `build.nvidia.com/faq`; lane 04 |
| Kimi K3.1 Pro | NVIDIA NIM `moonshotai/kimi-k3.1-pro` | 1 | NIM model list |
| MiniMax M3.1 Flash | NVIDIA NIM `minimaxai/minimax-m3.1-flash`; Kilo $0 listing | 1 | NIM model list; `kilo.ai/leaderboard` |
| Mistral Large 4 | NVIDIA NIM `mistralai/mistral-large-4-1t-a52b` | 1 | NIM model list |
| Inkling 2 Small / Mini | NVIDIA NIM | 1 | NIM model list |
| Step 5 Preview | NVIDIA NIM `stepfun-ai/step-5-preview` | 1 | NIM model list |
| Gemini 4 Hydrogen | Gemini API free tier; Antigravity CLI/app | 1 | `ai.google.dev/gemini-api/docs/pricing`; `antigravity.google/pricing` |
| Gemini 3.8 Flash | Gemini API free tier | 1 | same pricing page, "Free of charge" |
| Gemini 3.6 Flash, 3.5 Flash-Lite | Gemini API free tier | 1 | same pricing page |
| Muse Ember 1.1 | OpenRouter `:free`; OpenCode free | 1 | `openrouter.ai/api/v1/models`, 11 `:free` IDs |
| Flint 1.1, Nemotron 3.5 Super VL, Nemotron 3.5 Lightning, Nemotron 3 Ultra | OpenRouter `:free` | 1 | same API response |
| Gemma 4 26B / 31B, LFM3-1.7B, Nemotron 3 Nano Omni, Toolcall | OpenRouter `:free` | 1 | same API response |
| Hy4 Flash, MiMo V2.6 Flash, Big Pickle, Tidepool Alpha, Iceman, SubQ Savant 1.4 | OpenCode Zen free list | 1 | `opencode.ai/docs/zen` |
| GLM 4.7 Flash, GLM 4.5 Flash, GLM 4.6V Flash | Z.ai free | 1 | `docs.z.ai/guides/overview/pricing`, rows read `Free Free Free Free` |
| Claude Sonnet 4.5 | Kiro Free, 50 credits/month | 1 | `kiro.dev/pricing/`: "Open-weight models and Claude Sonnet 4.5" |
| Claude Haiku 4.5, Sonnet 5, Sonnet 5.5, GPT-5.x/6.x, MAI Code | Copilot Free, auto-selection only | harness | lane 03; `docs.github.com/.../plans-for-github-copilot` |
| gpt-oss-120b / 20b | Groq free; Cerebras $5 trial | 1 / 2 | lane 04; Groq model list needs a key |
| Qwen3.8 Flash-Next, Qwen3.8 Flash | Qwen Code free tier | 2 | `UNVERIFIED` |
| Qwen4 35B A3B, Qwen3.8 Max | Alibaba Model Studio, 1M tokens per model, 90 days | 2 | lane 04 |
| DeepSeek V4 Pro | ModelScope daily credits | 2 | lane 04, quota `UNVERIFIED` |
| Grok 4.6 / 4.7 | Grok Free plan: "Limited Grok Build agent requests", no API access | harness | `grok.com/pricing` |
| Devstral 2 | Mistral Vibe Free plan, web and mobile only | harness | `mistral.ai/pricing` |

**Not free anywhere I could verify**, so they are excluded from the ranking even though they appear in
benchmarks: Claude Opus 5.5 / Fable 5.2, GPT-6.x, Gemini 4 Neon / Carbon / Argon, Qwen4-Max, MiniMax M4,
Muse Wonder, GLM 5.4, Amazon Ergo, Llama 4 (no free host left: NIM no longer lists it), Grok Code Fast 1
(deprecated in Copilot on 2026-05-15), DeepSeek V4.1 Flash's 1M context (the free Zen variant is 200K).

Two families in the candidate list are effectively out for a different reason:

- **Mistral Medium 3.5, Codestral and the rest of the Mistral API.** Mistral's free API tier is gone: every
  call returns `402` with `code 2314` (lane 04). The only free Mistral surface is the Vibe Free plan, which
  is web and mobile, so a CLI cannot use it. Mistral Large 4 survives in this table only because NVIDIA NIM
  hosts it.
- **Llama 4 Maverick / Scout and Nemotron 3.5 Bolt.** Open weights, no free hosted endpoint found today.
  The brief rules out local weights, so they cannot be ranked.

---

## 3. Source inventory and freshness

| Source | Status today | What I used it for |
|---|---|---|
| Artificial Analysis Intelligence Index v5.0.2 | Live, 140 models, refreshed 2026-12-11 | general capability, `ii` |
| AA Terminal-Bench 4.1 (66 tasks, mini-swe-agent, pass@1 x3) | Live, 314 models | agentic terminal use, `tb` |
| AA FrontierCode-AA 2.0 (132 tasks, mergeable patches) | Live | real-repo software engineering, `fc` |
| AA Coding Agent Index v2.1 | Live, 49 agents | only 9 published rows in the DOM; see note below |
| Arena.ai Agent Coding Index (1,084,186 sessions) | Live, 75 models | `ac` |
| Arena Tool Use Index (2,893,220 sessions) | Live, 75 models | `atu` (best public tool-call reliability proxy) |
| Arena WebDev (1,108,548 votes) | Live, 170 models | `awd`, front-end role only |
| Kilo leaderboard: token share by role + KiloBench | Live | `kc`, `kr`, `kb` |
| OpenRouter weekly tokens | Live | `orT` |
| OpenRouter free-model list | Live, 11 `:free` IDs | reachability |
| Lane 10 sentiment (HN, Arena, Reddit, hands-on blogs) | Same day | `sent` |
| SWE-bench Verified | **Stale.** Newest entry 2026-02-26; nothing from 2026-H2 | not scored, calibration only |
| SWE-bench Pro (Scale) | `403` on labs.scale.com | not used |
| Aider Polyglot | **Stale.** Newest entry 2025-10-03 | not scored |
| LiveCodeBench | Page renders client-side; data file not reachable without the JS bundle | only a few models had LCB values via AA: `gpt-oss-120b` 87.8, `gpt-oss-20b` 77.7, `Nemotron 3 Nano 30B` 74.1, `Nemotron Nano 9B` 70.1 |

Two consequences matter for anyone reusing this file:

- **SWE-bench and Aider are no longer live signals.** Every 2026-H2 model is absent. Quoting "SWE-bench
  Verified" for GLM 5.3 or Kimi K3.1 would be quoting a nine-month-old number for a different model. The
  field has moved to Terminal-Bench 4.x and FrontierCode, which AA runs continuously.
- **AA's Coding Agent Index is published per agent run, not per model.** The page exposes 9 highlighted
  runs (for example `OpenCode - GLM-5.3 (Max)` = 0.401, `Kimi Code CLI - Kimi K3.1 Pro` = 0.486,
  `Antigravity CLI - Gemini 4 Neon (Xhigh)` = 0.586). Since the index is a plain mean of FrontierCode-2.0,
  Terminal-Bench 4.1 and SWE-Atlas-QnA, and I have the first two per model, I compute block B as their mean
  and label it "AA coding composite (2 of 3 components)". The published value is used where it exists.

---

## 4. Raw inputs

All values as published. Blank = no data for that model on that board. Percentages are 0-100.

| Model | Arena Coding | Tool Use | WebDev | AA TB4.1 % | AA FC2.0 % | AA II | KiloBench % | OR T/wk | Kilo code % | Kilo review % | Sent /10 |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| Claude Sonnet 5.5 | 1302 | 1224 | 1772 | 65.1 | 41.9 | 54.7 | 59.6 | 11.6 |  |  | 9.0 |
| Gemini 4 Hydrogen | 1254 | 1051 | 1700 | 55.0 | 39.0 | 54.1 |  |  |  |  | 8.3 |
| Kimi K3.1 Pro | 1181 | 1148 | 1681 | 68.2 | 25.4 | 46.6 |  | 7.6 |  |  | 8.1 |
| DeepSeek V4.1 Flash 1017 | 1118 | 1102 | 1657 | 32.3 | 28.2 | 32.4 | 75.3 | 73.2 | 6.3 | 10.3 | 8.7 |
| Muse Ember 1.1 | 1142 | 1117 | 1646 | 54.0 | 29.7 | 40.8 |  | 7.5 | 2.1 |  | 6.2 |
| Gemini 3.8 Flash | 1099 | 1186 | 1584 |  |  |  | 75.3 |  |  |  | 7.7 |
| Grok 4.6 | 1103 | 1197 | 1618 |  |  |  | 73.0 |  |  |  | 7.4 |
| Grok 4.7 | 1142 | 1183 | 1640 | 24.2 | 28.9 | 35.4 |  |  |  |  | 5.4 |
| Step 5 Preview | 1067 | 987 | 1576 | 44.4 | 25.1 | 40.4 |  |  |  |  | 5.8 |
| GLM 5.3 Flash | 1061 | 965 | 1612 | 32.8 | 17.2 | 27.7 |  | 14.2 |  |  | 8.0 |
| Inkling 2 Small | 1117 | 1123 | 1639 | 13.6 | 25.4 | 30.7 |  |  |  | 9.8 | 6.6 |
| Qwen4 35B A3B | 1105 | 1047 | 1565 | 21.2 | 16.1 | 24.7 |  |  |  |  | 7.6 |
| DeepSeek V4 Pro | 1087 | 1102 | 1581 | 14.1 | 17.1 | 23.1 |  |  |  |  | 7.8 |
| Qwen3.8 Flash-Next | 1064 | 866 | 1625 | 24.2 | 27.1 | 28.5 |  |  |  |  | 7.3 |
| MiMo V2.6 Flash | 1090 | 1051 | 1636 | 23.7 | 21.6 | 26.8 |  |  |  |  | 5.0 |
| MiniMax M3.1 Flash | 1090 | 1043 | 1583 | 25.8 | 20.8 | 29.1 |  | 4.5 |  |  | 6.8 |
| Mistral Large 4 | 1050 | 1010 | 1571 | 24.8 | 15.0 | 26.1 |  |  |  |  | 6.3 |
| Hy4 Flash |  |  |  | 17.2 | 20.0 | 24.3 |  | 7.4 |  |  | 7.6 |
| MAI Code 2.1 |  |  | 1727 |  |  |  |  |  |  |  | 7.8 |
| GLM 4.7 Flash |  |  |  |  |  |  |  |  |  |  |  |
| SubQ Savant 1.4 |  |  |  |  |  |  |  |  |  |  |  |
| Claude Haiku 4.5 |  |  |  |  |  |  |  |  |  |  |  |
| GLM 4.5 Flash |  |  |  |  |  |  |  |  |  |  |  |
| Nemotron 3 Nano Omni |  |  |  |  |  |  |  |  |  |  |  |
| Toolcall (scaledown) |  |  |  |  |  |  |  |  |  |  |  |
| Gemini 3.6 Flash |  |  |  |  |  |  |  |  |  |  |  |
| Big Pickle |  |  |  |  |  |  |  |  |  |  | 6.0 |
| Tidepool Alpha |  |  |  |  |  |  |  |  |  |  | 5.5 |
| Iceman |  |  |  |  |  |  |  |  |  |  | 5.5 |
| Claude Sonnet 4.5 |  |  |  |  |  |  |  |  |  |  | 5.5 |
| Flint 1.1 |  |  |  |  |  |  |  |  |  |  | 5.0 |
| Devstral 2 |  |  |  |  |  |  |  |  |  |  | 5.0 |
| LFM3 1.7B |  |  |  |  |  | 6.0 |  |  |  |  |  |
| gpt-oss-20b |  |  |  |  |  |  |  |  |  |  | 3.8 |
| Gemma 4 31B |  |  |  |  |  | 4.4 |  |  |  |  |  |
| Gemini 3.5 Flash-Lite |  |  |  | 1.0 | 6.0 | 11.7 |  |  |  |  |  |
| Nemotron 3.5 Super VL | 901 | 965 |  | 0.0 | 6.1 | 13.6 |  |  | 27.3 |  | 4.6 |
| Nemotron 3.5 Lightning |  |  |  | 0.5 | 0.0 | 5.5 |  |  |  |  | 4.8 |
| gpt-oss-120b |  |  |  | 0.0 | 0.0 | 3.8 |  |  |  |  | 3.8 |
| Nemotron 3 Ultra | 890 | 853 |  | 0.5 | 1.1 | 11.8 | 19.1 | 4.2 | 19.8 | 6.9 | 3.8 |

Sources for the columns:
`arena.ai/leaderboard/agent/code`, `/agent/tool-efficiency`, `/code/webdev` (fetched through the real
browser, Cloudflare blocks curl), `artificialanalysis.ai/leaderboards/models` and
`/agents/coding-agents`, `kilo.ai/leaderboard`, `openrouter.ai/rankings`, lane 10 for `sent`.

Notes on individual cells:
- `Hy4 Flash` has no Arena row of its own (Arena lists `Hy4` at 1,182 and 1,150). Its AA row is
  `Tencent Hy4 Flash`. The 7.6 sentiment is lane 10's score for the Hy4 family, applied to the Flash
  variant as a proxy and flagged as such.
- `gpt-oss-20b` inherits 3.8 from `gpt-oss-120b`; no separate sentiment exists.
- `Inkling 2 Small` has a 9.8 Kilo review share, far above its capability. That is a price effect, not a
  quality effect, and it is why the Kilo Code role is not used in the formula at all.
- `Claude Sonnet 5.5` WebDev 1,772 and Arena 1,302 are real; only the *route* is a lottery.

---

## 5. Normalisation and formula

### 5.1 Anchors

Sources are normalised to 0-100 with **fixed anchors**, not candidate min/max. Fixed anchors keep the scale
meaningful when the candidate set changes and stop a strong free model from being stretched to 100.

| Input | 0 point | 100 point | Why |
|---|--:|--:|---|
| `ac` Arena Coding | 800 | 1,457 | rounded board floor (`Solar Pro 4` 797) to board top (`Fable 5.2` 1,457) |
| `atu` Tool Use | 850 | 1,239 | board floor (`Nemotron 3 Ultra` 853) to top (`Sonnet 5` 1,239) |
| `awd` WebDev | 1,560 | 1,829 | candidate floor to board top (`GPT-6.3 Astra`) |
| `tb` Terminal-Bench 4.1 | 0 | 68.2 | board top is `Kimi K3.1 Pro` |
| `fc` FrontierCode-2.0 | 0 | 49.1 | board top is `Fable 5.2 High` |
| `ii` AA Intelligence Index | 3.0 | 64.8 | board floor to top |
| `kb` KiloBench | 15.0 | 79.3 | board floor to top (`GPT-6 Astra`) |
| `orT`, `kc`, `kr` | percentile rank | percentile rank | usage is relative by nature |
| `sent` | 0 | 100 | `sent × 10` |

`norm(x) = clamp((x - lo) / (hi - lo) × 100, 0, 100)`

### 5.2 Blocks

```
A  agentic coding benchmarks   (40%)
   = 0.35·norm(ac) + 0.20·norm(tb) + 0.20·norm(fc) + 0.10·norm(kb) + 0.15·norm(ii)
     weights renormalised over the inputs that exist

B  AA coding index             (20%)
   = mean(norm(tb), norm(fc))            # 2 of AA's 3 components
   or the published AA Coding Agent Index where one exists

C  real usage share            (15%)
   = 0.60·pctrank(orT) + 0.40·pctrank(kr) # OpenRouter tokens, Kilo REVIEW-role share

D  sentiment                   (15%)
   = sent × 10                            # lane 10, refetched same day

E  tool-call reliability       (10%)
   = 0.70·norm(atu) + 0.30·norm(kb)

Score = 0.40A + 0.20B + 0.15C + 0.15D + 0.10E
```

Three deliberate choices, each of which changes the ranking:

1. **Kilo's Code role is excluded from C.** Its top three entries are all $0 models (Nemotron 3.5 Super VL
   27.3%, Nemotron 3 Ultra 19.8%, ERNIE 5.5 Flash Preview 18.5%). That measures price, not quality. The Review role
   is used instead because people choose carefully there, and it is capped at 40% of a 15% block.
2. **AA's Intelligence Index sits inside A at 15%.** It is the only broad capability signal that covers
   planning, which no coding benchmark measures. Without it, Kimi's Terminal-Bench win would swamp its
   weak FrontierCode (25.4%).
3. **Missing data is imputed pessimistically, at the 25th percentile of the block** (`A` 11.6, `B` 27.7,
   `E` 38.2), not at the median. Absence of a benchmark is a reason to distrust a model, not a reason to
   assume it is average. Usage and sentiment are imputed at the median because their absence says nothing
   about the model. This is why every no-data model lands near 30 instead of near 45.

### 5.3 Route gate (second column, not part of the score)

The score is intelligence, so it stays pure. `Routable = Score × G`, where G is how reliably a program can
select that model:

| G | Meaning |
|--:|---|
| 1.00 | deterministic model ID on a documented free API |
| 0.94 | free but quota-sensitive or region-gated (Qwen Code, Alibaba, ModelScope) |
| 0.85 | reachable only inside a vendor harness (Grok Build, Copilot auto) |
| 0.80 | auto-selection lottery, model cannot be pinned |
| 0.70 | stealth alias with unknown identity and drift risk |

Route the `Routable` column, report the `Score` column.

### 5.4 Worked example

DeepSeek V4.1 Flash 1017:

```
ac = (1118-800)/657*100            = 48.4
tb = 32.3/68.2*100                 = 47.4
fc = 28.2/49.1*100                 = 57.4
kb = (75.3-15)/64.3*100            = 93.8
ii = (32.4-3)/61.8*100             = 47.6
A  = .35(48.4)+.20(47.4)+.20(57.4)+.10(93.8)+.15(47.6) = 54.4
B  = mean(47.4, 57.4)              = 52.4
C  = .60(pctrank 73.2T = 93.8) + .40(pctrank 10.3% = 83.3)  = 89.6
D  = 87.0
E  = .70((1102-850)/389*100=64.8) + .30(93.8)            = 73.5
Score = .40(54.4)+.20(52.4)+.15(89.6)+.15(87.0)+.10(73.5) = 66.1
```

---

## 6. Final ranked table

`Conf` is high (4-5 independent sources had data), med (3), low (2 or fewer). `Routable` applies the gate.

| # | Model | Score | Conf | n | A | B | C | D | E | G | Routable | Context | Best role |
|--:|---|--:|---|--:|--:|--:|--:|--:|--:|--:|--:|---|---|
| 1 | Claude Sonnet 5.5 | 83.7 | high | 5 | 82.4 | 90.5 | 68.8 | 90.0 | 88.1 | 0.80 | 66.9 | 1M | reviewer / planner, if the lottery picks it |
| 2 | **Gemini 4 Hydrogen** | **71.6** | high | 4 | 76.2 | 80.0 | *50.0* | 83.0 | 51.7 | 1.00 | **71.6** | 1M | planner + daily executor |
| 3 | **Kimi K3.1 Pro** | **70.6** | high | 5 | 68.0 | 75.9 | 56.2 | 81.0 | 76.6 | 1.00 | **70.6** | 1M | executor, longest-horizon terminal work |
| 4 | **DeepSeek V4.1 Flash 1017** | **66.1** | high | 5 | 54.4 | 52.4 | 89.6 | 87.0 | 73.5 | 1.00 | **66.1** | 1M | executor, bulk edits |
| 5 | Muse Ember 1.1 | 61.3 | high | 5 | 61.5 | 69.9 | 43.8 | 62.0 | 68.6 | 1.00 | 61.3 | 1M | fast executor |
| 6 | Gemini 3.8 Flash | 56.0 | med | 3 | 56.2 | *27.7* | *50.0* | 77.0 | 88.6 | 1.00 | 56.0 | 1M | executor / reviewer |
| 7 | Grok 4.6 | 55.5 | med | 3 | 55.9 | *27.7* | *50.0* | 74.0 | 89.5 | 0.85 | 47.1 | 500K | executor (harness only) |
| 8 | Grok 4.7 | 53.6 | high | 4 | 49.9 | 47.2 | *50.0* | 54.0 | 85.6 | 0.85 | 45.5 | 500K | maintenance only |
| 9 | Step 5 Preview | 52.0 | high | 4 | 51.7 | 58.1 | *50.0* | 58.0 | 35.2 | 1.00 | 52.0 | 1M | supervised helper |
| 10 | GLM 5.3 Flash | 51.7 | high | 5 | 40.6 | 41.6 | 81.2 | 80.0 | 29.6 | 1.00 | 51.7 | 1M | executor under a strong plan |
| 11 | Inkling 2 Small | 48.4 | high | 5 | 42.1 | 35.8 | 50.0 | 66.0 | 70.2 | 1.00 | 48.4 | 1M | cheap helper |
| 12 | Qwen4 35B A3B | 45.6 | high | 4 | 38.1 | 31.9 | *50.0* | 76.0 | 50.6 | 0.94 | 42.8 | 983K | supervised executor |
| 13 | DeepSeek V4 Pro | 45.1 | high | 4 | 34.7 | 27.7 | *50.0* | 78.0 | 64.8 | 0.94 | 42.4 | 1M | planner (weak, slow) |
| 14 | Qwen3.8 Flash-Next | 45.0 | high | 4 | 42.7 | 45.4 | *50.0* | 73.0 | 4.1 | 0.94 | 42.3 | 256K | cheap helper |
| 15 | MiMo V2.6 Flash | 44.5 | high | 4 | 41.1 | 39.4 | *50.0* | 50.0 | 51.7 | 1.00 | 44.5 | 1M | throwaway only |
| 16 | MiniMax M3.1 Flash | 42.8 | high | 5 | 42.0 | 40.1 | 18.8 | 68.0 | 49.6 | 1.00 | 42.8 | 1M | cheap helper |
| 17 | Mistral Large 4 | 42.1 | high | 4 | 35.9 | 33.4 | *50.0* | 63.0 | 41.1 | 1.00 | 42.1 | 1M | EU-residency only |
| 18 | Hy4 Flash | 39.8 | high | 4 | 33.3 | 32.9 | 31.2 | 76.0 | *38.2* | 1.00 | 39.8 | 1M | below floor |
| 19 | MAI Code 2.1 | 33.2 | low | 1 | *11.6* | *27.7* | *50.0* | 78.0 | *38.2* | 0.80 | 26.6 | 922K | unproven |
| 20 | GLM 4.7 Flash | 30.9 | low | 0 | *11.6* | *27.7* | *50.0* | *62.5* | *38.2* | 1.00 | 30.9 | 200K | no data |
| 21 | SubQ Savant 1.4 | 30.9 | low | 0 | *11.6* | *27.7* | *50.0* | *62.5* | *38.2* | 0.70 | 21.6 | unknown | no data |
| 22 | Claude Haiku 4.5 | 30.9 | low | 0 | *11.6* | *27.7* | *50.0* | *62.5* | *38.2* | 0.80 | 24.7 | 200K | no data |
| 23 | GLM 4.5 Flash | 30.9 | low | 0 | *11.6* | *27.7* | *50.0* | *62.5* | *38.2* | 1.00 | 30.9 | 128K | no data |
| 24 | Nemotron 3 Nano Omni | 30.9 | low | 0 | *11.6* | *27.7* | *50.0* | *62.5* | *38.2* | 1.00 | 30.9 | 262K | no data |
| 25 | Toolcall (scaledown) | 30.9 | low | 0 | *11.6* | *27.7* | *50.0* | *62.5* | *38.2* | 1.00 | 30.9 | 1M | no data |
| 26 | Gemini 3.6 Flash | 30.9 | low | 0 | *11.6* | *27.7* | *50.0* | *62.5* | *38.2* | 1.00 | 30.9 | 1M | no data |
| 27 | Big Pickle | 30.5 | low | 1 | *11.6* | *27.7* | *50.0* | 60.0 | *38.2* | 0.70 | 21.4 | unknown | plumbing tests |
| 28 | Tidepool Alpha | 29.8 | low | 1 | *11.6* | *27.7* | *50.0* | 55.0 | *38.2* | 0.70 | 20.8 | unknown | no data |
| 29 | Iceman | 29.8 | low | 1 | *11.6* | *27.7* | *50.0* | 55.0 | *38.2* | 0.70 | 20.8 | unknown | no data |
| 30 | Claude Sonnet 4.5 | 29.8 | low | 1 | *11.6* | *27.7* | *50.0* | 55.0 | *38.2* | 1.00 | 29.8 | 200K | obsolete |
| 31 | Flint 1.1 | 29.0 | low | 1 | *11.6* | *27.7* | *50.0* | 50.0 | *38.2* | 0.80 | 23.2 | 262K | no data |
| 32 | Devstral 2 | 29.0 | low | 1 | *11.6* | *27.7* | *50.0* | 50.0 | *38.2* | 0.80 | 23.2 | 262K | autocomplete |
| 33 | LFM3 1.7B | 28.2 | low | 1 | 4.9 | *27.7* | *50.0* | *62.5* | *38.2* | 1.00 | 28.2 | 262K | not a coding model |
| 34 | gpt-oss-20b | 27.2 | low | 1 | *11.6* | *27.7* | *50.0* | 38.0 | *38.2* | 1.00 | 27.2 | 131K | not a coding model |
| 35 | Gemma 4 31B | 27.1 | low | 1 | 2.3 | *27.7* | *50.0* | *62.5* | *38.2* | 1.00 | 27.1 | 262K | not a coding model |
| 36 | Gemini 3.5 Flash-Lite | 25.6 | low | 2 | 8.8 | 6.9 | *50.0* | *62.5* | *38.2* | 1.00 | 25.6 | 1M | classifier |
| 37 | Nemotron 3.5 Super VL | 23.2 | high | 4 | 11.6 | 6.2 | *50.0* | 46.0 | 29.6 | 1.00 | 23.2 | 1M | multimodal only |
| 38 | Nemotron 3.5 Lightning | 19.1 | med | 3 | 1.4 | 0.4 | *50.0* | 48.0 | *38.2* | 1.00 | 19.1 | 1M | classifier |
| 39 | gpt-oss-120b | 17.2 | med | 3 | 0.4 | 0.0 | *50.0* | 38.0 | *38.2* | 1.00 | 17.2 | 131K | no |
| 40 | Nemotron 3 Ultra | 11.1 | high | 5 | 8.2 | 1.5 | 10.4 | 38.0 | 2.5 | 1.00 | 11.1 | 262K | no |

Italic numbers are imputed priors, not measurements: A 11.6, B 27.7, C 50.0, D 62.5, E 38.2. `n` counts
blocks with real data. A row with `n = 0` is a prior, so treat it as "canary before routing", never as a
capability claim.

Frontier reference on the same formula: **Claude Fable 5.2 = 88.3** (A 96.1, B 94.8, C 50.0 imputed,
D 93.0, E 94.0). The best deterministic free model, Hydrogen, is 81% of frontier. The Sonnet lottery,
which cannot be selected on purpose, would be 95%.

### 6.1 What the columns disagree about

Three places where a single source would have produced the wrong answer:

- **Kimi K3.1 Pro wins Terminal-Bench (68.2%) and loses FrontierCode (25.4%).** It is excellent at
  terminal-driven tasks and weak at producing a patch a maintainer would merge. Do not use it as a
  code author without a reviewer. Its block B is still high because TB is half of B.
- **GLM 5.3 Flash has the worst tool-use index of any serious model (965, rank 70 of 75).** Its sentiment
  is 8.0 and its Arena coding index is respectable, but real sessions show it fumbling tools. It only works
  when a stronger model writes the plan and the harness is tolerant.
- **DeepSeek V4.1 Flash is the usage king (73.2T tokens/week, 5x the next model) and only 4th on
  intelligence.** The gap is real: it is the best value for bulk edits, not the best model.

---

## 7. Role profile

Roles are assigned from evidence, not from the formula's argmax. A model becomes a planner only if
FrontierCode or AA II backs it, a reviewer only if the Tool Use index backs it, and an executor only if
Terminal-Bench or KiloBench backs it.

| Role | First choice | Second | Third | Rule that decides it |
|---|---|---|---|---|
| Planner | Gemini 4 Hydrogen (71.6) | Kimi K3.1 Pro | DeepSeek V4 Pro (weak fallback) | FC 39-25% and AA II 54-46; nothing else free clears 30% FC |
| Executor, hard | Kimi K3.1 Pro (TB 68.2) | Gemini 4 Hydrogen (TB 55.0) | Muse Ember 1.1 (TB 54.0) | Terminal-Bench is the closest thing to a real agent loop |
| Executor, volume | DeepSeek V4.1 Flash (KB 75.3 at $2.58/attempt) | Muse Ember 1.1 | Gemini 3.8 Flash (KB 75.3) | KiloBench completion per dollar |
| Reviewer | Gemini 3.8 Flash (TU 1,186, pinnable) | Grok 4.6 (TU 1,197, harness only) | DeepSeek V4.1 Flash (TU 1,102) | cross-family from the implementer; Tool Use index first |
| Cheap helper | Muse Ember 1.1 (3.2 min/task) | Gemini 3.8 Flash | MiMo V2.6 Flash | latency and cost, with a quality gate at 45 |
| Front-end / UI | Gemini 4 Hydrogen (WebDev 1,700) | Kimi K3.1 Pro (1,681) | Muse Ember 1.1 (1,646) | WebDev Arena, not coding index |

Two role warnings:
- **Do not plan with DeepSeek V4.1 Flash.** Its FC is 28.2% and its sentiment for planning is explicitly
  negative ("for architecture and planning you need a high intelligence frontier model").
- **Do not review with GLM 5.3 Flash.** It has the lowest tool-use index of the mid-tier and it invents
  plausible-sounding review comments. Review with a different family from the implementer.

---

## 8. The quality floor

**The floor is 42 for supervised work, 50 for unattended work, 65 for planning.** Below 40 a model should
not be routed at all.

Why 42 and not 50: the band from 42 to 50 is populated by models that do finish edits but need a test suite
and a human or a reviewer in the loop. Qwen4 35B A3B (45.6) posts 21.2% Terminal-Bench, 1,047 Tool Use and
7.6 sentiment. DeepSeek V4 Pro (45.1) posts 14.1% TB but 1,102 Tool Use. Both complete real work under
supervision; neither completes it alone.

Why not below 42:

| Evidence | Value at >=42 | Value below 42 |
|---|---|---|
| Terminal-Bench 4.1 | 14% to 68% | 0% to 17%, and under 1% for four of the six measured |
| Tool Use Index | 866 to 1,224; 14 of 17 clear 1,000 | 853 to 965, or no data at all |
| KiloBench where measured | 59.6% to 75.3% | 19.1% (Nemotron 3 Ultra) |
| Independent sources | 4 to 5 | 0 to 2 |

Three sharper rules, because a single score can hide a fatal flaw:

1. **Tool Use under 1,000 disqualifies a model from autonomous work**, whatever its intelligence score.
   GLM 5.3 Flash (965) is the clearest case: 51.7 on the composite, but it is a tool-calling liability.
2. **Zero benchmark data means "canary only".** Every model at 30.9 is at the imputation prior. Running
   one is an experiment, not a routing decision. This covers the stealth aliases and GLM 4.7 Flash.
3. **A model with sentiment below 6.0 cannot be a primary executor**, even at a good benchmark score.
   That removes Grok 4.7 (5.4), MiMo (5.0), Step 5 (5.8) and the whole Nemotron line from the critical path.

The floor should be enforced as a gate, not as a weight: if `Score < floor`, skip the model even if its
quota is the only one left. A cheap wrong edit costs more than waiting for a reset.

---

## 9. Failure modes and how to detect them

Per model, with the signal freecode can actually measure.

| Model | Dominant failure | Detection signal |
|---|---|---|
| DeepSeek V4.1 Flash 1017 | slow (10.9 min/task); thinking loops; weak planner | duplicate tool call within N steps; tokens per accepted diff |
| Gemini 4 Hydrogen | preliminary Arena data; tool use (1,051) lags its coding index | first-week canary drift; tool-call parse error rate |
| Kimi K3.1 Pro | 40.1 min/task; token heavy; FrontierCode only 25.4% | patch rejected by tests; output tokens per task |
| Muse Ember 1.1 | "benchmaxxed", inconsistent multi-step | variance across 3 repeats of one task |
| Gemini 3.8 Flash | weak on hard reasoning; FC not published | escalation rate to a stronger model |
| Grok 4.6 / 4.7 | no API route; Grok Build leaked confidential data in Nov 2026; 4.7 "forgets it is in agent mode" | block for private repos; agent-mode tool-call rate |
| Step 5 Preview | burns tokens, unresolved loops (one report: 40M tokens, bug unfixed) | tokens per step; loop detector |
| GLM 5.3 Flash | over-engineers; worst tool use of the tier (965); 37.8 min/task | tool-call retry rate; diff size vs task size |
| Inkling 2 Small | 13.6% Terminal-Bench: poor at shell work | shell command failure rate |
| Qwen4 35B A3B | overthinking; needs a plan | reasoning tokens per step |
| Qwen3.8 Flash-Next | over-thinks; tool use 866 | retry rate; time per step |
| MiMo V2.6 Flash | slowest model measured (60.9 min/task); "really dumb in practice" | wall time; test pass rate |
| MiniMax M3.1 Flash | ~5x slower than peers; low adoption | wall time |
| Mistral Large 4 | hallucinated APIs; weaker coding | compile and lint failure rate |
| Hy4 Flash | Tencent admits a long-horizon gap; below floor | task length before failure |
| MAI Code 2.1 | vendor claims only, no independent data | canary only |
| Nemotron 3.5 Super VL | 0% Terminal-Bench, tool use 965 | any multi-step task |
| Nemotron 3 Ultra | 19.1% KiloBench, tool use 853 | any agentic task |
| gpt-oss-120b / 20b | 131K context, "atrocious with a coding agent" | context exhaustion; malformed edits |
| Big Pickle, Tidepool, Iceman | identity rotates; "lobotomized" days | canary score drop, latency shift |
| Claude Sonnet 5.5 | cannot be pinned on Copilot Free; burns quota fast | model-ID mismatch in the response |

Two systemic notes:

- **Provider quantization breaks tool calls more often than the model does.** The same GLM 5.3 Flash scores
  0.7 on one host and 0.3 on another. Measure `E` per provider, not per model. This is why the Router should
  key on `(model, provider)`.
- **The free DeepSeek context is 200K, not 1M.** The paid model and the free Zen variant differ. Any
  context-planning logic must read the free variant's limit, or long sessions fail at compaction.

---

## 10. What would change the ranking

Small, concrete, and worth watching weekly:

1. **If NVIDIA NIM's free catalog changes.** Kimi K3.1 Pro, GLM 5.3 Flash, MiniMax M3.1 Flash and Mistral
   Large 4 all ride on it. It is the single most leveraged free endpoint in this file. Losing it drops four
   of the top seventeen.
2. **If Gemini 4 Hydrogen gets a published quota.** It is the top deterministic model and its free tier is
   documented but not quantified. The moment a 429 arrives, `G` should drop.
3. **If Copilot Free exposes model pinning.** Sonnet 5.5 would jump from a 66.9 routable score to 83.7 and
   become the default planner.
4. **If GLM 5.3 Flash moves to a better host.** Its 965 tool-use index is measured on Arena sessions, not on
   NIM. A cleaner provider could move it 5-8 points.
5. **If SWE-bench or Aider restart.** Both are dead today. A 2026-H2 refresh would add a fourth independent
   capability source and lift confidence on eight models from med to high.

---

## Leads not chased

- **SWE-bench Pro per model.** `labs.scale.com` returned 403; no public table reachable today.
- **LiveCodeBench per model.** The leaderboard fetches its data file client-side and the path is built in
  JavaScript I could not resolve. Only six models had LCB values through AA.
- **AA Coding Agent Index for all 49 agents.** Only 9 highlighted runs are exposed in the page DOM; the
  other 40 live in a chart canvas. I substituted the 2-of-3 component mean and labelled it.
- **Arena's Bash Reliability and Task Completion tabs.** They render as a heat map and the tab click did
  not expose per-model values, same as lane 10 found. Tool Use Index used instead.
- **Exact NIM per-model free quota.** NVIDIA publishes 40 RPM and "free to prototype" but no per-model daily
  token cap. Whether Kimi K3.1 Pro is rate-limited harder than GLM 5.3 Flash is `UNVERIFIED`.
- **Qwen Code and Alibaba free-tier quotas.** Both routes exist; neither publishes a number. `UNVERIFIED`.
- **Grok Build's free request count.** "Limited agent requests" on the $0 plan, no number published.
- **Copilot Free's AI-credit allowance.** Not published; lane 03 could not find it either.
- **Whether SubQ Savant 1.4 is a rebrand of a known model.** No fingerprint data. Treated as unknown.
- **MAI Code 2.1 independent evaluation.** Microsoft claims 98% of GPT-6.1 Sol at 40% of the price. No
  third-party benchmark has it; AA lists the model with null scores.
- **Llama 4 free hosting.** NIM no longer lists it, Groq does not carry it, OpenRouter's free list does not
  include it. If a free host reappears, it belongs in this table at roughly the 30-35 band.
- **DeepSeek V4.1 Pro.** Lane 10 lists it as delayed with no release. Not in AA's board today.
