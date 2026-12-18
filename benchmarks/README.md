# freecode benchmarks

Measured and calibrated on 2026-12-17.

Open the human-readable dashboard: [`index.html`](index.html) (open directly in a browser; data is embedded and the raw data is in [`results.json`](results.json)).

## What is here

- [`results.json`](results.json): structured model calibration, live route speed medians, free token quotas, measured model token caps, cache probes, and observed limits.
- [`index.html`](index.html): self-contained interactive dashboard styled after Slopalytics: black background, warm neutral typography, thin borders, compact tabular numerals, sortable model table, speed bars, cache and limit cards.
- [`speed-results.json`](speed-results.json): raw trial results from the live speed run.
- [`measure_speed.py`](measure_speed.py): reproducible speed probe. Reads OpenCode credentials at runtime and never writes secrets.
- [`../benchmarks/README.md`](README.md): this method and summary.

## Calibration

Artificial Analysis metrics from the freecode model catalog are the calibrator for model quality. The dashboard shows the AA Intelligence Index, Terminal-Bench, FrontierCode, and developer sentiment alongside the freecode effective score. Raw AA metrics are shown honestly, including missing values. User override: GLM 5.3 ranks above Gemini 4 Hydrogen for freecode routing; the catalog places GLM 5.3 in A tier and Hydrogen in low tier.

## Live speed measurements

Three live trials per route with the prompt `Reply with exactly: OK`. APIs use streaming HTTP to measure time to first token (TTFT) and total latency. Antigravity uses the `agy --print` CLI and reports total wall time only.

| Route           | Model                       | TTFT median | Latency median | tok/s median | Notes                                               |
| --------------- | --------------------------- | ----------: | -------------: | -----------: | --------------------------------------------------- |
| NVIDIA NIM      | `qwen/qwen4-35b-a3b`        |    1,438 ms |       1,529 ms |        150.5 | 3/3 successful                                      |
| OpenRouter      | `z-ai/glm-5.3:free`         |    1,783 ms |       2,198 ms |         38.5 | 3/3 successful                                      |
| OpenRouter      | `recursive/flint-v1.1:free` |      916 ms |       1,467 ms |         29.0 | fastest TTFT                                        |
| Kilo Gateway    | `z-ai/glm-5.3:free`         |    2,048 ms |       2,393 ms |         43.7 | 3/3 successful in this run; can return upstream 429 |
| Kilo Gateway    | `kilo-auto/free`            |   18,560 ms |      22,495 ms |          4.1 | highly variable; one trial 3.5 s, one 28.1 s        |
| Antigravity CLI | `gemini-4-hydrogen-low`     | not exposed |      10,581 ms |  not exposed | CLI wall time only; 3/3 successful                  |

## Free token budgets

Request caps are not token caps. This table records the actual free token allowances, or the closest measurable proxy, for every route. Published provider caps are marked separately from observed probes and from linear estimates.

| Route                    | Models                                                          | Free token budget                                                                                                                                                                                                                                                                                                                                                                                                                       | Request and rate terms                                                | Evidence / confidence                                                                                   |
| ------------------------ | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| NVIDIA NIM               | Kimi K3.1 Pro, Qwen4 35B A3B, GLM 5.3 Flash, MiniMax M3.1 Flash | No fixed token cap or token bill; rate limited instead                                                                                                                                                                                                                                                                                                                                                                                  | Up to 40 RPM per account; no published daily cap                      | Live probes, 6 Qwen4 calls at 1 s spacing all 200; high for no token bill, low for hidden fairness caps |
| OpenRouter               | GLM 5.3 free, Flint 1.1 free, Nemotron free, Gemma 4 free       | No separate token cap. Requires at least USD 10 lifetime spend; below USD 10 free access is effectively unavailable or hard ratelimited, so treat it as 0 free tokens                                                                                                                                                                                                                                                                   | 1,000 free requests/day observed on this account; 20 RPM free models  | Model list fetched 2026-12-17; high for USD 10 gate and observed limits                                 |
| Kilo Gateway             | GLM 5.3 free, Flint 1.1 free, Nemotron free, kilo-auto/free     | No published token cap; request limited                                                                                                                                                                                                                                                                                                                                                                                                 | 200 requests/hour per IP; keyless                                     | Live models endpoint; GLM 5.3 can return upstream 429; medium                                           |
| OpenCode Zen             | DeepSeek V4.1 Flash free, Muse Ember 1.1 free, other free IDs   | DeepSeek V4.1 Flash free has no published fixed token/day cap. It is request-metered at 219 requests/day measured, shared with other free Zen models. With OpenCode system context, probes used about 11.6K to 18.2K prompt tokens per request, so the full 219 requests is roughly 2.5M to 4.0M input tokens/day at that observed profile. That is an observation, not a guaranteed token quota; larger prompts scale the token count. | 219 requests/day measured; reset 00:50 UTC                            | Live probes; medium for request cap, low for token/day extrapolation                                    |
| Antigravity CLI          | Gemini 4 Hydrogen low                                           | Weekly quota percentage, not tokens. One tiny turn used 0.77 points and reported 12,647 input + 22 output tokens; rough linear estimate about 1.6M input tokens/week, not a guarantee                                                                                                                                                                                                                                                   | Weekly refresh; 93.60% remaining at probe; reset 2026-12-22 14:48 UTC | Lane E usage probe; low for linear token estimate                                                       |
| Google Gemini API        | Gemini 3.8 Flash, 3.6 Flash, 3.5 Flash-Lite, Gemma 4            | Free tier per project in AI Studio; token/day caps vary and are not published as one table                                                                                                                                                                                                                                                                                                                                              | Free tier per project; reset midnight Pacific                         | Lane 27 research; not connected                                                                         |
| Groq                     | Qwen3.8 27B, GPT-OSS 120B, GPT-OSS 20B                          | 200,000 tokens/day per model                                                                                                                                                                                                                                                                                                                                                                                                            | 100 requests/day, 10 RPM, 8,000 tokens/min                            | Lane 27 research; high published cap; not connected                                                     |
| Cloudflare Workers AI    | Qwen3.8 27B, Qwen2.5 Coder 32B, GLM 4.7 Flash, Gemma 4 26B      | 10,000 Neurons/day. About 34,000 output tokens/day on Qwen3.8 27B; about 367,000 output tokens/day on Gemma 4 26B; about 110,000 on Qwen2.5 Coder 32B                                                                                                                                                                                                                                                                                   | 300 RPM free text models; reset 00:00 UTC                             | Lane 27 research; high published quota; medium token conversion                                         |
| Z.ai Global              | GLM 4.7 Flash, GLM 4.6V Flash                                   | USD 0 input, cached input, output; no published token cap or reset                                                                                                                                                                                                                                                                                                                                                                      | Account-specific limits in console                                    | Lane 24 research; no key present                                                                        |
| GitHub Copilot Free      | Auto-selected model                                             | No published token cap or token counter                                                                                                                                                                                                                                                                                                                                                                                                 | 50 chat requests/month bucket; 2,000 completions/month                | Live CLI OK; low confidence due hidden quotas                                                           |
| Kiro Free                | Claude Sonnet 4.5, Sonnet 4.0, GLM-5, others                    | 50 credits/month, no rollover. One short Sonnet 4.5 turn cost about 0.1005 credits; token counts are not exposed                                                                                                                                                                                                                                                                                                                        | Grey opt-in lane                                                      | Live headless probe; medium for credits, low for token conversion                                       |
| AIHubMix Kimi            | Kimi K3 free, Kimi for coding free                              | 1,000,000 tokens/day per account per model                                                                                                                                                                                                                                                                                                                                                                                              | 5 RPM; 100 RPD on K3, 500 RPD on coding route                         | Lane 22 research; no key present                                                                        |
| BigModel China           | GLM 4.7 Flash, GLM 4.6V Flash, Flash vision                     | CNY 0 pricing; no published token/day cap                                                                                                                                                                                                                                                                                                                                                                                               | Concurrency limits by account tier; non-commercial clause             | Lane 24 research; no key present                                                                        |
| ModelScope API Inference | Qwen4 35B A3B, Qwen3.8 27B, Kimi K3.1 Pro                       | 200 Magic Credits/day plus 50/day with Alibaba Cloud binding; roughly 100 to 500 calls/day depending model cost                                                                                                                                                                                                                                                                                                                         | Account cap about 2,000 calls/day; dynamic concurrency                | Lane 23/25 research; China real-name required; medium                                                   |
| SambaNova Cloud          | GPT-OSS 120B, Gemma 4 31B                                       | 200,000 tokens/day per model                                                                                                                                                                                                                                                                                                                                                                                                            | 20 RPM, 20 RPD per model                                              | Lane 27 research; evaluation only; medium                                                               |

### Measured model token limits

Live model metadata fetched 2026-12-17:

| Provider     | Model                               | Context tokens | Max output tokens |
| ------------ | ----------------------------------- | -------------: | ----------------: |
| OpenRouter   | `z-ai/glm-5.3:free`                 |      1,048,576 |           943,718 |
| OpenRouter   | `recursive/flint-v1.1:free`         |        262,144 |           235,929 |
| OpenRouter   | `nvidia/nemotron-3.5-super-vl:free` |      1,000,000 |           131,072 |
| Kilo Gateway | `z-ai/glm-5.3:free`                 |      1,048,576 |           943,718 |
| Kilo Gateway | `recursive/flint-v1.1:free`         |        262,144 |           235,929 |
| Kilo Gateway | `kilo-auto/free`                    |        256,000 |            32,768 |
| Kilo Gateway | `scaledown/toolcall:free`           |      1,000,000 |           900,000 |
| Kilo Gateway | `stealth/glyph-cluster`             |        256,000 |           256,000 |
| NVIDIA NIM   | `qwen/qwen4-35b-a3b`                |        983,000 |       not exposed |

## Prompt cache findings

| Route                                     | Result                                                    | Source                   |
| ----------------------------------------- | --------------------------------------------------------- | ------------------------ |
| NVIDIA NIM `qwen/qwen4-35b-a3b`           | 0% first call, 83.23% second call on repeated long prefix | lane A probe             |
| NVIDIA NIM `z-ai/glm-5.3-flash`           | 0% first call, 95.31% second call                         | lane A probe             |
| NVIDIA NIM `minimaxai/minimax-m3.1-flash` | 2.63% to 15.77% first, 15.77% to 99.86% second            | lane A probe             |
| OpenRouter `z-ai/glm-5.3:free`            | 99.28% and 99.81% cached input on repeated calls          | lane A and lane E probes |
| OpenRouter `recursive/flint-v1.1:free`    | 98.15% second call                                        | lane A probe             |
| OpenCode Zen DeepSeek                     | 2.81% to 99.40% across trials; unstable                   | lane A probe             |
| OpenCode Zen Muse Ember                   | 20.85% to 99.37% across trials; unstable                  | lane A probe             |
| Kilo Gateway GLM 5.3                      | repeated long probe hit upstream 429; cache not measured  | lane E probe             |

## Observed limits and quota notes

- NVIDIA NIM: no rate-limit or Retry-After headers. A 6 call Qwen4 burst at 1 s spacing returned 200 each time. Published cap is 40 RPM. Kimi returned 503 overload and 429 during probes.
- OpenRouter: free models require at least USD 10 lifetime spend. Below that threshold free access is effectively unavailable or hard ratelimited, so treat it as 0 free quota. Eligible accounts have a free-model daily request cap (1,000 observed on this account). Free models cost 0 even when paid dollar budget is exhausted.
- OpenCode Zen: free models work with cost 0. CLI does not expose HTTP rate headers. DeepSeek V4.1 Flash free has no published fixed token/day cap; freecode buckets it as 219 requests/day shared across free Zen lanes, reset 00:50 UTC. OpenCode probes used about 11.6K to 18.2K input tokens per request including system context, so the full request quota is roughly 2.5M to 4.0M input tokens/day at that observed profile. This is an observation, not a guaranteed token allowance.
- Kilo Gateway: keyless; published 200 requests/hour per IP. GLM 5.3 free can return upstream shared-pool 429 with Retry-After 5.
- Antigravity CLI: `gemini-4-hydrogen-low` works. `agy usage --json` showed about 94% weekly quota remaining with reset at 2026-12-22 14:48 UTC. The catalog bucket still shows a Monday 00:00 reset and 100/100; this is a known discrepancy.
- OpenCode Zen cache counters and CLI headers are not exposed reliably; treat cache values as host-dependent.

## Reproduce

```bash
python3 benchmarks/measure_speed.py
```

The script writes `benchmarks/speed-results.json`. Secrets are read from `opencode auth export` in memory and never printed or saved.
